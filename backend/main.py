"""EmoGo backend: FastAPI + MongoDB.

Collects the three data types sent by the EmoGo app and lets TAs browse / download them:
  sentiments  (valence/mood 1-5, enjoyment, life satisfaction, worthwhile 1-5, + note)
  gps         (latitude / longitude / accuracy)
  vlogs       (short video clips, stored as binary in MongoDB)

Run locally:  uvicorn main:app --reload
Render start: uvicorn main:app --host 0.0.0.0 --port $PORT
"""
import csv
import hmac
import html
import io
import json
import os
from datetime import datetime, timedelta, timezone
from typing import Optional

from bson import Binary
from fastapi import Depends, FastAPI, File, Form, Header, HTTPException, Query, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import HTMLResponse, JSONResponse, Response
from pydantic import BaseModel, Field
from pymongo import ASCENDING, MongoClient

MAX_VIDEO_BYTES = 12 * 1024 * 1024  # a 10 s low-quality clip is ~1-4 MB; BSON hard limit is 16 MB
TAIPEI = timezone(timedelta(hours=8))
TYPES = ("sentiments", "gps", "vlogs")

app = FastAPI(title="EmoGo API", version="1.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# ---------------------------------------------------------------- database
_client = None
_db = None


def get_db():
    """Lazy connection (so importing the module never needs a database)."""
    global _client, _db
    if _db is None:
        uri = os.environ.get("MONGODB_URI")
        if not uri:
            raise HTTPException(500, "MONGODB_URI is not set on the server")
        _client = MongoClient(uri, tz_aware=True, tzinfo=timezone.utc, serverSelectionTimeoutMS=8000)
        _db = _client[os.environ.get("MONGODB_DB", "emogo")]
        for name in TYPES:
            _db[name].create_index([("client_id", ASCENDING)], unique=True)
            _db[name].create_index([("captured_at", ASCENDING)])
    return _db


# ---------------------------------------------------------------- auth (both optional)
def _same(a: str, b: str) -> bool:
    return hmac.compare_digest(a.encode(), b.encode())


def require_ingest(x_api_key: Optional[str] = Header(default=None)):
    key = os.environ.get("INGEST_KEY")
    if key and not (x_api_key and _same(x_api_key, key)):
        raise HTTPException(401, "Missing or wrong x-api-key")


def require_export(key: Optional[str] = Query(default=None)):
    want = os.environ.get("EXPORT_KEY")
    if want and not (key and _same(key, want)):
        raise HTTPException(401, "Add ?key=<EXPORT_KEY> to the URL")


# ---------------------------------------------------------------- models
class SentimentIn(BaseModel):
    client_id: str = Field(min_length=8, max_length=64)  # uuid made on the phone -> retries never duplicate
    participant: str = Field(default="anon", max_length=64)
    score: int = Field(ge=1, le=5)  # overall mood = valence (kept as "score" so older records stay valid)
    valence: int | None = Field(default=None, ge=1, le=5)
    enjoyment: int | None = Field(default=None, ge=1, le=5)
    life_satisfaction: int | None = Field(default=None, ge=1, le=5)
    worthwhile: int | None = Field(default=None, ge=1, le=5)
    label: str = Field(default="", max_length=40)
    note: str = Field(default="", max_length=1000)
    captured_at: datetime


class GpsIn(BaseModel):
    client_id: str = Field(min_length=8, max_length=64)
    participant: str = Field(default="anon", max_length=64)
    latitude: float = Field(ge=-90, le=90)
    longitude: float = Field(ge=-180, le=180)
    accuracy: Optional[float] = None
    altitude: Optional[float] = None
    captured_at: datetime


def _utc(dt: datetime) -> datetime:
    return dt.replace(tzinfo=timezone.utc) if dt.tzinfo is None else dt.astimezone(timezone.utc)


def _clean(doc: dict) -> dict:
    doc = dict(doc)
    doc.pop("_id", None)
    for k, v in list(doc.items()):
        if isinstance(v, datetime):
            doc[k] = _utc(v).isoformat()
    return doc


# ---------------------------------------------------------------- ingest
@app.post("/api/sentiments", dependencies=[Depends(require_ingest)])
def add_sentiment(s: SentimentIn):
    doc = s.model_dump()
    doc["captured_at"] = _utc(s.captured_at)
    doc["received_at"] = datetime.now(timezone.utc)
    r = get_db().sentiments.update_one({"client_id": s.client_id}, {"$setOnInsert": doc}, upsert=True)
    return {"ok": True, "duplicate": r.upserted_id is None}


@app.post("/api/gps", dependencies=[Depends(require_ingest)])
def add_gps(g: GpsIn):
    doc = g.model_dump()
    doc["captured_at"] = _utc(g.captured_at)
    doc["received_at"] = datetime.now(timezone.utc)
    r = get_db().gps.update_one({"client_id": g.client_id}, {"$setOnInsert": doc}, upsert=True)
    return {"ok": True, "duplicate": r.upserted_id is None}


@app.post("/api/vlogs", dependencies=[Depends(require_ingest)])
def add_vlog(
    client_id: str = Form(..., min_length=8, max_length=64),
    captured_at: datetime = Form(...),
    participant: str = Form("anon", max_length=64),
    duration_s: Optional[float] = Form(None),
    file: UploadFile = File(...),
):
    db = get_db()
    if db.vlogs.find_one({"client_id": client_id}, {"_id": 1}):
        return {"ok": True, "duplicate": True}
    data = file.file.read(MAX_VIDEO_BYTES + 1)
    if len(data) > MAX_VIDEO_BYTES:
        raise HTTPException(413, f"Video larger than {MAX_VIDEO_BYTES // 1024 // 1024} MB")
    if not data:
        raise HTTPException(400, "Empty file")
    db.vlog_blobs.update_one({"client_id": client_id}, {"$set": {"data": Binary(data)}}, upsert=True)
    doc = {
        "client_id": client_id, "participant": participant, "duration_s": duration_s,
        "mime": file.content_type or "video/mp4", "filename": file.filename, "size_bytes": len(data),
        "captured_at": _utc(captured_at), "received_at": datetime.now(timezone.utc),
    }
    db.vlogs.update_one({"client_id": client_id}, {"$setOnInsert": doc}, upsert=True)
    return {"ok": True, "duplicate": False, "size_bytes": len(data)}


# ---------------------------------------------------------------- read / export
def _rows(kind: str, limit: int = 0):
    cur = get_db()[kind].find({}).sort("captured_at", ASCENDING)
    if limit:
        cur = cur.limit(limit)
    return [_clean(d) for d in cur]


@app.get("/api/{kind}.csv", dependencies=[Depends(require_export)])
def list_csv(kind: str):
    if kind not in TYPES:
        raise HTTPException(404, "kind must be one of " + ", ".join(TYPES))
    rows = _rows(kind)
    cols = sorted({k for r in rows for k in r}) or ["client_id"]
    buf = io.StringIO()
    w = csv.DictWriter(buf, fieldnames=cols, extrasaction="ignore")
    w.writeheader()
    w.writerows(rows)
    return Response(buf.getvalue(), media_type="text/csv; charset=utf-8",
                    headers={"Content-Disposition": f'attachment; filename="emogo_{kind}.csv"'})


@app.get("/api/{kind}", dependencies=[Depends(require_export)])
def list_json(kind: str):
    if kind not in TYPES:
        raise HTTPException(404, "kind must be one of " + ", ".join(TYPES))
    rows = _rows(kind)
    return {"kind": kind, "count": len(rows), "results": rows}


@app.get("/api/vlogs/{client_id}/file", dependencies=[Depends(require_export)])
def vlog_file(client_id: str, download: bool = False):
    db = get_db()
    meta = db.vlogs.find_one({"client_id": client_id})
    blob = db.vlog_blobs.find_one({"client_id": client_id})
    if not meta or not blob:
        raise HTTPException(404, "No such vlog")
    ext = "mov" if "quicktime" in (meta.get("mime") or "") else "mp4"
    disp = "attachment" if download else "inline"
    return Response(bytes(blob["data"]), media_type=meta.get("mime") or "video/mp4",
                    headers={"Content-Disposition": f'{disp}; filename="vlog_{client_id}.{ext}"'})


def _summary(kind: str):
    db = get_db()
    n = db[kind].count_documents({})
    first = db[kind].find_one(sort=[("captured_at", 1)])
    last = db[kind].find_one(sort=[("captured_at", -1)])
    span_h = None
    if first and last:
        span_h = (_utc(last["captured_at"]) - _utc(first["captured_at"])).total_seconds() / 3600
    return n, first, last, span_h


def _tpe(dt) -> str:
    return _utc(dt).astimezone(TAIPEI).strftime("%Y-%m-%d %H:%M:%S") if dt else "-"


@app.get("/export", response_class=HTMLResponse, dependencies=[Depends(require_export)])
def export_page(key: Optional[str] = Query(default=None)):
    q = f"?key={html.escape(key)}" if key else ""
    qa = f"&key={html.escape(key)}" if key else ""
    sections = []
    for kind in TYPES:
        n, first, last, span = _summary(kind)
        ok = n >= 3 and span is not None and span > 12
        badge = ('<span class="ok">OK: 3+ records and span &gt; 12 h</span>' if ok
                 else '<span class="warn">needs 3+ records spanning &gt; 12 h</span>')
        rows = _rows(kind)
        if kind == "sentiments":
            head = "<th>time (UTC+8)</th><th>valence</th><th>enjoyment</th><th>life satisf.</th><th>worthwhile</th><th>label</th><th>note</th><th>participant</th><th>client_id</th>"
            body = "".join(
                f"<tr><td>{_tpe(r['captured_at'])}</td><td>{r['score']}</td><td>{r.get('enjoyment') or ''}</td><td>{r.get('life_satisfaction') or ''}</td><td>{r.get('worthwhile') or ''}</td><td>{html.escape(r.get('label',''))}</td>"
                f"<td>{html.escape(r.get('note',''))}</td><td>{html.escape(r.get('participant',''))}</td>"
                f"<td class=mono>{html.escape(r['client_id'])}</td></tr>" for r in map(_back, rows))
        elif kind == "gps":
            head = "<th>time (UTC+8)</th><th>latitude</th><th>longitude</th><th>accuracy (m)</th><th>participant</th><th>client_id</th>"
            body = "".join(
                f"<tr><td>{_tpe(r['captured_at'])}</td><td>{r['latitude']:.6f}</td><td>{r['longitude']:.6f}</td>"
                f"<td>{'' if r.get('accuracy') is None else round(r['accuracy'], 1)}</td>"
                f"<td>{html.escape(r.get('participant',''))}</td><td class=mono>{html.escape(r['client_id'])}</td></tr>"
                for r in map(_back, rows))
        else:
            head = "<th>time (UTC+8)</th><th>duration (s)</th><th>size</th><th>video</th><th>participant</th><th>client_id</th>"
            body = "".join(
                f"<tr><td>{_tpe(r['captured_at'])}</td><td>{'' if r.get('duration_s') is None else round(r['duration_s'],1)}</td>"
                f"<td>{round(r['size_bytes']/1024)} KB</td>"
                f"<td><video controls preload=none width=200 src='/api/vlogs/{html.escape(r['client_id'])}/file{q}'></video><br>"
                f"<a href='/api/vlogs/{html.escape(r['client_id'])}/file?download=true{qa}'>download</a></td>"
                f"<td>{html.escape(r.get('participant',''))}</td><td class=mono>{html.escape(r['client_id'])}</td></tr>"
                for r in map(_back, rows))
        sections.append(f"""
<section><h2>{kind} <small>{n} records</small></h2>
<p>{badge}<br>first: {_tpe(first['captured_at']) if first else '-'} &nbsp; last: {_tpe(last['captured_at']) if last else '-'}
&nbsp; span: {'-' if span is None else f'{span:.1f} h'}</p>
<p><a class=btn href="/api/{kind}{q}">JSON</a> <a class=btn href="/api/{kind}.csv{q}">CSV</a></p>
<div class=wrap><table><tr>{head}</tr>{body or '<tr><td colspan=6>no data yet</td></tr>'}</table></div></section>""")
    page = f"""<!doctype html><html lang=en><head><meta charset=utf-8>
<meta name=viewport content="width=device-width,initial-scale=1"><title>EmoGo data export</title>
<style>body{{font:14px system-ui,sans-serif;margin:16px;max-width:1100px}}h1{{margin:0 0 4px}}
h2 small{{font-weight:400;color:#666}}table{{border-collapse:collapse;width:100%}}
td,th{{border:1px solid #ddd;padding:5px 8px;text-align:left;vertical-align:top}}th{{background:#f3f3f3}}
.mono{{font-family:ui-monospace,monospace;font-size:11px;word-break:break-all}}.wrap{{overflow-x:auto}}
.ok{{color:#0a7d2c;font-weight:600}}.warn{{color:#b45309;font-weight:600}}
.btn{{display:inline-block;padding:4px 10px;border:1px solid #888;border-radius:6px;text-decoration:none;color:#111}}
section{{margin:24px 0}}</style></head><body>
<h1>EmoGo data export</h1><p>All three data types collected by the EmoGo app. Times are shown in Taiwan time (UTC+8); the JSON/CSV use UTC ISO-8601.</p>
{''.join(sections)}</body></html>"""
    return HTMLResponse(page)


def _back(r: dict) -> dict:
    """_clean() turned datetimes into strings; the export page wants datetimes again."""
    r = dict(r)
    for k in ("captured_at", "received_at"):
        if isinstance(r.get(k), str):
            r[k] = datetime.fromisoformat(r[k])
    return r


@app.get("/")
def root():
    return {"app": "EmoGo API", "export_page": "/export", "docs": "/docs", "health": "/healthz"}


@app.get("/healthz")
def healthz():
    get_db().command("ping")
    return {"ok": True}

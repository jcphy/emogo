"""Run: python test_api.py   (uses an in-memory fake MongoDB, no network needed)"""
import os, uuid
from datetime import datetime, timedelta, timezone
import mongomock
from fastapi.testclient import TestClient
import main

main._db = mongomock.MongoClient(tz_aware=True)["emogo"]
for n in main.TYPES:
    main._db[n].create_index("client_id", unique=True)
c = TestClient(main.app)
t0 = datetime(2026, 12, 1, 14, 0, tzinfo=timezone.utc)
ids = []
for i in range(4):
    when = (t0 + timedelta(hours=5 * i)).isoformat().replace("+00:00", "Z")
    sid, gid, vid = (str(uuid.uuid4()) for _ in range(3)); ids.append(vid)
    assert c.post("/api/sentiments", json={"client_id": sid, "score": 1 + i, "enjoyment": 2, "life_satisfaction": 4, "worthwhile": 5, "label": "ok", "note": "<b>x</b>", "captured_at": when}).json()["ok"]
    assert c.post("/api/gps", json={"client_id": gid, "latitude": 25.017 + i / 1e4, "longitude": 121.54, "accuracy": 8.5, "captured_at": when}).json()["ok"]
    r = c.post("/api/vlogs", data={"client_id": vid, "captured_at": when, "duration_s": "9.5"}, files={"file": ("a.mp4", b"\x00\x01video" * 100, "video/mp4")})
    assert r.status_code == 200 and not r.json()["duplicate"], r.text
# idempotent retry
assert c.post("/api/sentiments", json={"client_id": sid, "score": 1, "captured_at": when}).json()["duplicate"] is True
# validation
assert c.post("/api/sentiments", json={"client_id": "y" * 10, "score": 3, "enjoyment": 7, "captured_at": when}).status_code == 422
assert c.post("/api/sentiments", json={"client_id": "x" * 10, "score": 9, "captured_at": when}).status_code == 422
assert c.post("/api/gps", json={"client_id": "y" * 10, "latitude": 999, "longitude": 0, "captured_at": when}).status_code == 422
for k in main.TYPES:
    j = c.get(f"/api/{k}").json(); assert j["count"] == 4, (k, j["count"])
    assert c.get(f"/api/{k}.csv").text.count("\n") >= 5
v = c.get(f"/api/vlogs/{ids[0]}/file"); assert v.status_code == 200 and v.content.startswith(b"\x00\x01video")
assert c.get(f"/api/vlogs/{ids[0]}/file?download=true").headers["content-disposition"].startswith("attachment")
page = c.get("/export").text
assert page.count("OK: 3+ records") == 3, "all three types should pass (4 records, 15 h span)"
assert "&lt;b&gt;x&lt;/b&gt;" in page and "<b>x</b>" not in page, "notes must be HTML-escaped"
assert "15.0 h" in page
# keys
os.environ["EXPORT_KEY"] = "secret"; os.environ["INGEST_KEY"] = "ing"
assert c.get("/export").status_code == 401 and c.get("/export?key=secret").status_code == 200
assert "key=secret" in c.get("/export?key=secret").text
assert c.get("/api/gps?key=secret").status_code == 200 and c.get("/api/gps").status_code == 401
assert c.post("/api/gps", json={"client_id": "z" * 10, "latitude": 1, "longitude": 1, "captured_at": when}).status_code == 401
assert c.post("/api/gps", headers={"x-api-key": "ing"}, json={"client_id": "z" * 10, "latitude": 1, "longitude": 1, "captured_at": when}).status_code == 200
big = c.post("/api/vlogs", headers={"x-api-key": "ing"}, data={"client_id": "b" * 10, "captured_at": when}, files={"file": ("a.mp4", b"0" * (13 * 1024 * 1024), "video/mp4")})
assert big.status_code == 413
print("ALL BACKEND TESTS PASSED")

# EmoGo backend (FastAPI + MongoDB)

Endpoints

| method | path | purpose |
|---|---|---|
| POST | /api/sentiments | mood (score 1-5, label, note, captured_at) |
| POST | /api/gps | latitude, longitude, accuracy, captured_at |
| POST | /api/vlogs | multipart: file + client_id + captured_at (+ duration_s) |
| GET | /export | HTML page: counts, first/last time, span in hours, tables, downloads, video player |
| GET | /api/{sentiments,gps,vlogs} | JSON (vlogs = metadata) |
| GET | /api/{sentiments,gps,vlogs}.csv | CSV |
| GET | /api/vlogs/{client_id}/file | the video (add ?download=true to download) |
| GET | /docs | interactive API docs |

Every record carries a `client_id` (uuid made on the phone). Re-sending the same record is harmless (the server answers `duplicate: true`).

Environment variables (see .env.example): MONGODB_URI (required), MONGODB_DB, EXPORT_KEY (recommended), INGEST_KEY (optional).

Run locally
    pip install -r requirements.txt
    export MONGODB_URI="mongodb+srv://..."
    uvicorn main:app --reload
Tests (no database needed, uses an in-memory fake): pip install mongomock httpx && python test_api.py

Render: New > Web Service > this repo, Root Directory `backend`, Build `pip install -r requirements.txt`,
Start `uvicorn main:app --host 0.0.0.0 --port $PORT`, then add the environment variables.

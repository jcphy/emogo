# EmoGo

- backend/  FastAPI + MongoDB: receives sentiments, GPS and vlogs, and serves the export page (/export)
- app/      Expo (React Native) app: check-in + GPS, vlog, offline queue, reminders

See backend/README.md and app/README.md. Do not commit real secrets: MONGODB_URI, EXPORT_KEY and INGEST_KEY live only in the Render environment.

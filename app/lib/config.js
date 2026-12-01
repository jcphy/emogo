// Baked into the app at build time (Expo inlines EXPO_PUBLIC_* variables).
// Local dev: create .env with EXPO_PUBLIC_API_URL=https://your-service.onrender.com
// APK build: set it in eas.json -> build.preview.env
export const API_URL = (process.env.EXPO_PUBLIC_API_URL || '').replace(/\/+$/, '')
export const API_KEY = process.env.EXPO_PUBLIC_API_KEY || '' // only needed if the server sets INGEST_KEY
export const EXPORT_KEY = process.env.EXPO_PUBLIC_EXPORT_KEY || '' // only used to build the link to the export page

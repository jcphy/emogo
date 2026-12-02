# EmoGo

Experience sampling 手機 App：隨時記錄心情、位置與短影片，資料自動上傳到公開伺服器，並提供可下載的資料匯出頁。

課程：Psycho/Neuro-informatics　作業：Making a shareable EmoGo App on a public server using FastAPI + MongoDB

## 繳交項目

| # | 項目 | 連結 |
|---|---|---|
| 1 | Android Preview App（.apk）的 expo.dev 網址 | `<待填：https://expo.dev/accounts/<帳號>/projects/emogo/builds/<id>>` |
| 2 | 後端資料匯出頁（可檢視、下載 vlogs / sentiments / GPS 三種資料） | https://emogo-nkbo.onrender.com/export?key=`<EXPORT_KEY>` |
| 3 | 前端與後端原始碼 | 本專案（`app/`、`backend/`），另附 zip |

 
- 後端部署在 Render 免費方案，閒置後會休眠，第一次開啟匯出頁需等待約 30 至 60 秒。
- API 文件：https://emogo-nkbo.onrender.com/docs

## 資料蒐集結果

三種資料各有 3 筆以上，最早與最晚一筆相隔超過 12 小時。匯出頁頂端會對每種資料顯示筆數、最早時間、最晚時間、跨度（小時），並標示是否達標。

| 資料 | 筆數 | 最早（UTC+8） | 最晚（UTC+8） | 跨度 |
|---|---|---|---|---|
| Vlogs | `<待填>` | `<待填>` | `<待填>` | `<待填>` h |
| Sentiments | `<待填>` | `<待填>` | `<待填>` | `<待填>` h |
| GPS | `<待填>` | `<待填>` | `<待填>` | `<待填>` h |

## 系統架構

```
 手機（Expo / React Native）                      公開伺服器
 ┌────────────────────────────┐   HTTPS    ┌─────────────────────────┐
 │ Check-in  問卷 + GPS        │            │ Render Web Service       │
 │ Vlog      ≤10 秒影片        │ ─────────▶ │ FastAPI (backend/main.py)│ ──▶ MongoDB Atlas
 │ Sync      離線佇列 / 提醒   │  POST JSON │  /api/sentiments         │      sentiments
 │ AsyncStorage（先存本機）     │  + 影片檔   │  /api/gps                │      gps
 └────────────────────────────┘            │  /api/vlogs              │      vlogs + vlog_blobs
                                            │  /export  /docs          │
                                            └─────────────────────────┘
```

## 功能

App（`app/`）
- Check-in：四題 1 至 5 分問卷，並同時記錄目前 GPS 位置；也可以只記錄位置。
  - Valence：現在感覺多正面或負面（同時存成 `score`）
  - Enjoyment：多享受現在做的事
  - Life satisfaction：最近對生活多滿意
  - Worthwhile：現在做的事多有意義
- Vlog：前後鏡頭，最長 10 秒，480p。
- Sync：上傳進度、立即同步、參與者代號、每日提醒（10:00、14:00、18:00、21:00）、匯出頁連結。

後端（`backend/`）
- 接收三種資料並存入 MongoDB，`client_id` 唯一，重複送出不會產生重複紀錄。
- `/export`：每種資料的筆數、時間範圍與跨度、資料表、JSON 與 CSV 下載、影片播放與下載。

## 資料格式

所有紀錄都有手機端產生的 `client_id`（uuid）、`participant`（代號，不使用本名）與 `captured_at`（拍攝或記錄當下的時間，不是上傳時間）。

| 集合 | 欄位 |
|---|---|
| sentiments | `score`（=valence）、`valence`、`enjoyment`、`life_satisfaction`、`worthwhile`（皆 1 至 5）、`label`、`note` |
| gps | `latitude`、`longitude`、`accuracy`、`altitude` |
| vlogs | `duration_s`、影片檔（存於 `vlog_blobs`，每支上限 12 MB）、`size_bytes` |

## API

| 方法 | 路徑 | 用途 |
|---|---|---|
| POST | `/api/sentiments` | 問卷 |
| POST | `/api/gps` | 位置 |
| POST | `/api/vlogs` | 影片（multipart） |
| GET | `/export` | 資料匯出頁（HTML） |
| GET | `/api/{sentiments,gps,vlogs}` | JSON |
| GET | `/api/{sentiments,gps,vlogs}.csv` | CSV |
| GET | `/api/vlogs/{client_id}/file` | 影片（加 `?download=true` 下載） |
| GET | `/healthz` | 健康檢查（含資料庫連線） |

## 設計重點

- 離線優先：每筆紀錄先寫進手機的 AsyncStorage 佇列，有網路時背景上傳，失敗會每分鐘重試；沒有網路也不會遺失。
- 冪等上傳：以 `client_id` 做 upsert（`$setOnInsert`），網路重試不會重複寫入。
- 影片直接存在 MongoDB（Binary，獨立集合 `vlog_blobs`），免去額外的檔案儲存服務，列表查詢不會載入影片內容。
- 時間：資料庫以 UTC 儲存，匯出頁顯示 UTC+8。
- 權限：相機、麥克風、定位與通知皆在使用時才詢問；定位失敗不會中斷心情記錄。

## 執行方式

後端
```
cd backend
pip install -r requirements.txt
export MONGODB_URI="mongodb+srv://..."       # 必填
export EXPORT_KEY="..."                      # 建議設定，匯出頁需加 ?key=
uvicorn main:app --reload
```
測試（不需資料庫，使用記憶體內的假資料庫）：`pip install mongomock httpx && python test_api.py`

App
```
cd app
npm install
cp .env.example .env        # 填入 EXPO_PUBLIC_API_URL
npx expo start              # 用 Expo Go 掃 QR code
```

Android APK
```
npm install -g eas-cli
eas login
cd app && eas init
# 將 eas.json 的 build.preview.env.EXPO_PUBLIC_API_URL 改成後端網址
eas build -p android --profile preview
```

## 部署

- 資料庫：MongoDB Atlas（M0），Network Access 開放 0.0.0.0/0（Render 免費方案沒有固定 IP）。
- 後端：Render Web Service，Root Directory 為 `backend`，Build 為 `pip install -r requirements.txt`，Start 為 `uvicorn main:app --host 0.0.0.0 --port $PORT`。環境變數：`MONGODB_URI`、`MONGODB_DB`、`EXPORT_KEY`（選填 `INGEST_KEY`）。
- App：EAS Build 的 preview profile（internal distribution，輸出 .apk）。


## 目錄結構

```
backend/   main.py（FastAPI）、requirements.txt、test_api.py、README.md
app/       app/（expo-router 頁面）、lib/（sync、capture、reminders、ui）、components/、app.json、eas.json
```

詳細說明見 `backend/README.md` 與 `app/README.md`。

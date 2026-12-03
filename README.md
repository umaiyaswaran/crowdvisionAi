# CrowdVision AI — Real-Time Crowd Detection & Public-Safety Analytics

CrowdVision AI is an enterprise crowd detection, density classification, spatial heatmap, and alert management platform built with React, Vite, Tailwind CSS, Express.js, Socket.IO, MongoDB Atlas (Mongoose), and a Python FastAPI + Ultralytics YOLOv8n + OpenCV microservice.

---

## Architecture

```
CrowdVisionAI/
├── src/                  # React + Vite + Tailwind CSS + Recharts + Socket.IO Client
├── backend/              # Modular Express.js + Mongoose + Socket.IO + Multer + JWT
│   ├── config/
│   ├── controllers/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── uploads/
│   └── utils/
├── ai-service/           # Python FastAPI + Ultralytics YOLOv8n + OpenCV + NumPy
│   ├── main.py
│   ├── detector.py
│   ├── video_processor.py
│   ├── heatmap.py
│   └── requirements.txt
└── server.ts             # Unified full-stack entry point (port 3000)
```

---

## Environment Configuration

The application loads configuration from the existing root `.env` file. Set a valid `MONGODB_URI` and private `JWT_SECRET` there; the server also reads `PORT`, `AI_SERVICE_URL`, and `FRONTEND_URL`.

> **Note:** Never commit `.env` or hardcode MongoDB credentials or JWT secrets in source code.
> MongoDB and the Python YOLOv8 service are required. The backend does not create demo data or fall back to local storage.

---

## Running Locally

### 1. Unified Web + Node.js Server
```bash
npm install
npm run dev
```
Access the dashboard at `http://localhost:3000`.

### 2. Python YOLOv8 + OpenCV Microservice (`ai-service/`)
```bash
cd ai-service
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
uvicorn main:app --host 0.0.0.0 --port 8000
```

### 3. Production Build
```bash
npm run build
npm start
```

---

## REST API & Socket.IO Reference

### Authentication (`/api/auth`)
- `GET /api/auth/bootstrap-status` — Checks whether initial admin setup is required
- `POST /api/auth/bootstrap-admin` — One-time creation of first Admin account
- `POST /api/auth/register` — Register an Operator account (`bcryptjs` hashed)
- `POST /api/auth/login` — Authenticate and receive JWT Bearer token
- `GET /api/auth/profile` — Fetch current user profile (requires `Bearer` token)
- `POST /api/auth/change-password` — Update current user password
- `GET /api/auth/users` — List users (Admin only)

### Cameras & Monitoring Zones (`/api/cameras`, `/api/zones`)
- `GET /api/cameras` — List cameras (stream credentials redacted)
- `POST /api/cameras` — Add camera (Admin only)
- `PUT /api/cameras/:id` — Update camera (Admin only)
- `DELETE /api/cameras/:id` — Delete camera (Admin only)
- `GET /api/zones` — List monitoring zones
- `POST /api/zones` — Create/update calibrated monitoring zone (Admin only)
- `DELETE /api/zones/:id` — Delete monitoring zone (Admin only)

### AI Detection (`/api/detection`)
- `POST /api/detection/image` — Multipart image person detection via YOLOv8
- `POST /api/detection/frame` — Base64 webcam or sampled video frame inference
- `POST /api/detection/video` — Multipart video processing via Python YOLOv8 (`MP4`, `AVI`, `MOV`)
- `POST /api/detection/start` — Mark camera status as `processing`
- `POST /api/detection/stop` — Stop active stream processing
- `GET /api/detection/history` — Paginated detection summaries

### Analytics, Alerts, Heatmap, Settings & Health
- `GET /api/analytics/overview`
- `GET /api/analytics/hourly|daily|weekly|monthly`
- `GET /api/alerts`, `POST /api/alerts`, `PUT /api/alerts/:id/acknowledge`, `PUT /api/alerts/:id/resolve`, `DELETE /api/alerts/:id`
- `GET /api/heatmap/:cameraId`, `DELETE /api/heatmap/:cameraId`
- `GET /api/settings`, `PUT /api/settings`
- `GET /api/health`, `GET /api/health/database`, `POST /api/health/database/retry`, `GET /api/health/ai`

### Socket.IO Real-Time Events
- `detection:update`
- `crowd:count`
- `crowd:density`
- `alert:new`
- `camera:status`
- `system:status`

import json
import os
from typing import Optional

from fastapi import FastAPI, File, Form, HTTPException, UploadFile, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware

from detector import PersonDetector
from heatmap import HeatmapAccumulator
from video_processor import process_video_file

MODEL_NAME = os.getenv("YOLO_MODEL", "yolov8n.pt")

app = FastAPI(title="CrowdVision AI - YOLOv8 Inference Service", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[os.getenv("BACKEND_ORIGIN", "http://localhost:5000")],
    allow_methods=["GET", "POST", "DELETE"],
    allow_headers=["*"],
)

detector: Optional[PersonDetector] = None
heatmap_acc = HeatmapAccumulator()


@app.on_event("startup")
def load_model() -> None:
    global detector
    detector = PersonDetector(MODEL_NAME)


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok" if detector is not None else "initializing",
        "model": MODEL_NAME,
        "engine": "ultralytics-yolov8",
    }


@app.post("/detect/image")
async def detect_image(
    file: UploadFile = File(...),
    camera_id: str = Form("default-cam"),
    confidence: float = Form(0.15),
) -> dict:
    if detector is None:
        raise HTTPException(status_code=503, detail="YOLOv8 model is not loaded")

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty image payload")

    try:
        frame = detector.decode_image_bytes(raw)
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc

    result = detector.detect_frame(frame, confidence_threshold=confidence, draw_boxes=True)
    heatmap_acc.update(camera_id, frame, result["centers"])
    result.pop("centers", None)
    result["cameraId"] = camera_id
    return result


@app.post("/detect/video")
async def detect_video(
    file: UploadFile = File(...),
    camera_id: str = Form("uploaded-video"),
    confidence: float = Form(0.15),
    frame_stride: int = Form(5),
) -> dict:
    if detector is None:
        raise HTTPException(status_code=503, detail="YOLOv8 model is not loaded")

    raw = await file.read()
    if not raw:
        raise HTTPException(status_code=400, detail="Empty video payload")

    try:
        return process_video_file(
            video_bytes=raw,
            filename=file.filename or "upload.mp4",
            detector=detector,
            heatmap_acc=heatmap_acc,
            camera_id=camera_id,
            confidence_threshold=confidence,
            frame_stride=max(1, frame_stride),
        )
    except ValueError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc


@app.get("/heatmap/{camera_id}")
def get_heatmap(camera_id: str, alpha: float = 0.55) -> dict:
    clamped_alpha = max(0.1, min(0.95, alpha))
    rendered = heatmap_acc.render_overlay(camera_id, alpha=clamped_alpha)
    if rendered is None:
        raise HTTPException(
            status_code=404,
            detail=f"No accumulated detection frames available for camera {camera_id}",
        )
    return rendered


@app.delete("/heatmap/{camera_id}")
def clear_heatmap(camera_id: str) -> dict:
    heatmap_acc.reset(camera_id)
    return {"reset": True, "cameraId": camera_id}


@app.websocket("/ws/stream/{camera_id}")
async def stream_frames(websocket: WebSocket, camera_id: str) -> None:
    """Low-latency continuous frame inference channel for webcam/stream frames."""
    await websocket.accept()
    if detector is None:
        await websocket.send_text(json.dumps({"error": "YOLOv8 model is not loaded"}))
        await websocket.close()
        return

    try:
        while True:
            raw_bytes = await websocket.receive_bytes()
            frame = detector.decode_image_bytes(raw_bytes)
            result = detector.detect_frame(frame, confidence_threshold=0.15, draw_boxes=True)
            heatmap_acc.update(camera_id, frame, result["centers"])
            result.pop("centers", None)
            result["cameraId"] = camera_id
            await websocket.send_text(json.dumps(result))
    except WebSocketDisconnect:
        return

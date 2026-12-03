import base64
import time
from typing import Any, Dict, List, Optional, Tuple

import cv2
import numpy as np
from ultralytics import YOLO


class PersonDetector:
    """Person detector using overlapping tiles to improve recall in dense scenes."""

    PERSON_CLASS_ID = 0
    TILE_SIZE = 320
    TILE_OVERLAP = 0.25
    INFERENCE_SIZE = 640
    MAX_DETECTIONS_PER_TILE = 1000
    TILE_NMS_THRESHOLD = 0.55

    def __init__(self, model_name: str = "yolov8n.pt") -> None:
        self.model_name = model_name
        self.model = YOLO(model_name)
        self._last_fps: float = 0.0

    @classmethod
    def _tile_starts(cls, length: int) -> List[int]:
        if length <= cls.TILE_SIZE:
            return [0]
        stride = max(1, int(cls.TILE_SIZE * (1 - cls.TILE_OVERLAP)))
        starts = list(range(0, length - cls.TILE_SIZE + 1, stride))
        final_start = length - cls.TILE_SIZE
        if starts[-1] != final_start:
            starts.append(final_start)
        return starts

    def detect_frame(
        self,
        frame_bgr: np.ndarray,
        confidence_threshold: float = 0.15,
        draw_boxes: bool = True,
    ) -> Dict[str, Any]:
        start_time = time.perf_counter()
        height, width = frame_bgr.shape[:2]

        tiles: List[np.ndarray] = []
        tile_origins: List[Tuple[int, int]] = []
        for y in self._tile_starts(height):
            for x in self._tile_starts(width):
                tiles.append(
                    frame_bgr[
                        y : min(y + self.TILE_SIZE, height),
                        x : min(x + self.TILE_SIZE, width),
                    ]
                )
                tile_origins.append((x, y))

        results = self.model.predict(
            source=tiles,
            classes=[self.PERSON_CLASS_ID],
            conf=confidence_threshold,
            imgsz=self.INFERENCE_SIZE,
            max_det=self.MAX_DETECTIONS_PER_TILE,
            batch=min(len(tiles), 8),
            verbose=False,
        )

        detections: List[Dict[str, Any]] = []
        confidences: List[float] = []
        centers: List[Tuple[int, int]] = []
        candidate_boxes: List[List[int]] = []
        candidate_confidences: List[float] = []

        annotated = frame_bgr.copy() if draw_boxes else frame_bgr

        for result, (tile_x, tile_y) in zip(results, tile_origins):
            boxes = result.boxes
            if boxes is not None:
                for box in boxes:
                    xyxy = box.xyxy[0].cpu().numpy().tolist()
                    conf = float(box.conf[0].cpu().item())
                    local_x1, local_y1, local_x2, local_y2 = [
                        int(round(v)) for v in xyxy
                    ]
                    x1 = local_x1 + tile_x
                    y1 = local_y1 + tile_y
                    x2 = local_x2 + tile_x
                    y2 = local_y2 + tile_y

                    x1 = max(0, min(width - 1, x1))
                    y1 = max(0, min(height - 1, y1))
                    x2 = max(0, min(width - 1, x2))
                    y2 = max(0, min(height - 1, y2))

                    candidate_boxes.append([x1, y1, x2, y2])
                    candidate_confidences.append(conf)

        if candidate_boxes:
            nms_boxes = [
                [x1, y1, max(1, x2 - x1), max(1, y2 - y1)]
                for x1, y1, x2, y2 in candidate_boxes
            ]
            kept = cv2.dnn.NMSBoxes(
                nms_boxes,
                candidate_confidences,
                confidence_threshold,
                self.TILE_NMS_THRESHOLD,
            )
            kept_indices = np.asarray(kept).reshape(-1).tolist()
        else:
            kept_indices = []

        for index in kept_indices:
            x1, y1, x2, y2 = candidate_boxes[index]
            conf = candidate_confidences[index]
            cx = int((x1 + x2) / 2)
            cy = int((y1 + y2) / 2)
            centers.append((cx, cy))
            confidences.append(conf)

            detections.append(
                {
                    "label": "person",
                    "confidence": round(conf, 4),
                    "bbox": [x1, y1, x2, y2],
                    "normalizedBbox": [
                        round(y1 / max(1, height), 4),
                        round(x1 / max(1, width), 4),
                        round(y2 / max(1, height), 4),
                        round(x2 / max(1, width), 4),
                    ],
                }
            )

            if draw_boxes:
                cv2.rectangle(annotated, (x1, y1), (x2, y2), (255, 212, 0), 2)
                label_text = f"person {int(conf * 100)}%"
                (tw, th), _ = cv2.getTextSize(
                    label_text, cv2.FONT_HERSHEY_SIMPLEX, 0.5, 1
                )
                cv2.rectangle(
                    annotated,
                    (x1, max(0, y1 - th - 8)),
                    (x1 + tw + 8, y1),
                    (255, 212, 0),
                    -1,
                )
                cv2.putText(
                    annotated,
                    label_text,
                    (x1 + 4, max(12, y1 - 4)),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.5,
                    (8, 15, 28),
                    1,
                    cv2.LINE_AA,
                )

        elapsed = max(1e-6, time.perf_counter() - start_time)
        fps = round(1.0 / elapsed, 2)
        self._last_fps = fps

        avg_conf = round(sum(confidences) / len(confidences), 4) if confidences else 0.0

        annotated_b64: Optional[str] = None
        if draw_boxes:
            ok, encoded = cv2.imencode(
                ".jpg", annotated, [int(cv2.IMWRITE_JPEG_QUALITY), 85]
            )
            if ok:
                annotated_b64 = base64.b64encode(encoded.tobytes()).decode("utf-8")

        return {
            "peopleCount": len(detections),
            "averageConfidence": avg_conf,
            "fps": fps,
            "width": width,
            "height": height,
            "detections": detections,
            "centers": centers,
            "annotatedImageBase64": annotated_b64,
        }

    @staticmethod
    def decode_image_bytes(image_bytes: bytes) -> np.ndarray:
        arr = np.frombuffer(image_bytes, dtype=np.uint8)
        frame = cv2.imdecode(arr, cv2.IMREAD_COLOR)
        if frame is None:
            raise ValueError("Unable to decode uploaded image bytes")
        return frame

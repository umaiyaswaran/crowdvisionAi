import math
import os
import tempfile
import time
from typing import Any, Dict, List

import cv2

from detector import PersonDetector
from heatmap import HeatmapAccumulator


def _effective_frame_stride(
    total_frames: int, frame_stride: int, max_frames_to_process: int
) -> int:
    stride = max(1, frame_stride)
    if total_frames > 0:
        stride = max(stride, math.ceil(total_frames / max(1, max_frames_to_process)))
    return stride


def process_video_file(
    video_bytes: bytes,
    filename: str,
    detector: PersonDetector,
    heatmap_acc: HeatmapAccumulator,
    camera_id: str = "uploaded-video",
    confidence_threshold: float = 0.15,
    frame_stride: int = 5,
    max_frames_to_process: int = 120,
) -> Dict[str, Any]:
    """Stream-process an uploaded video frame-by-frame without buffering all frames in RAM."""
    ext = os.path.splitext(filename)[1].lower()
    if ext not in {".mp4", ".avi", ".mov", ".mkv"}:
        ext = ".mp4"

    with tempfile.NamedTemporaryFile(suffix=ext, delete=False) as tmp:
        tmp.write(video_bytes)
        temp_path = tmp.name

    cap = cv2.VideoCapture(temp_path)
    if not cap.isOpened():
        os.unlink(temp_path)
        raise ValueError("Unable to open uploaded video file with OpenCV")

    try:
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        source_fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        effective_frame_stride = _effective_frame_stride(
            total_frames, frame_stride, max_frames_to_process
        )

        timeline: List[Dict[str, Any]] = []
        processed_count = 0
        frame_index = 0
        peak_count = 0
        count_sum = 0
        conf_sum = 0.0
        fps_samples: List[float] = []
        last_annotated_b64 = None
        start_wall = time.perf_counter()

        while processed_count < max_frames_to_process:
            ret, frame = cap.read()
            if not ret:
                break

            if frame_index % effective_frame_stride == 0:
                res = detector.detect_frame(
                    frame,
                    confidence_threshold=confidence_threshold,
                    draw_boxes=True,
                )
                heatmap_acc.update(camera_id, frame, res["centers"])

                people = res["peopleCount"]
                peak_count = max(peak_count, people)
                count_sum += people
                conf_sum += res["averageConfidence"]
                fps_samples.append(res["fps"])
                last_annotated_b64 = res["annotatedImageBase64"]

                timeline.append(
                    {
                        "frameIndex": frame_index,
                        "timestampSec": round(frame_index / max(1.0, source_fps), 2),
                        "peopleCount": people,
                        "averageConfidence": res["averageConfidence"],
                        "fps": res["fps"],
                        "detections": res["detections"],
                    }
                )
                processed_count += 1

            frame_index += 1

        elapsed_total = round(time.perf_counter() - start_wall, 2)
        avg_people = round(count_sum / max(1, processed_count), 2)
        avg_conf = round(conf_sum / max(1, processed_count), 4)
        avg_fps = round(sum(fps_samples) / max(1, len(fps_samples)), 2)

        heatmap_result = heatmap_acc.render_overlay(camera_id)

        return {
            "cameraId": camera_id,
            "totalSourceFrames": total_frames,
            "processedFrames": processed_count,
            "frameStride": effective_frame_stride,
            "sourceFps": round(source_fps, 2),
            "processingFps": avg_fps,
            "processingDurationSec": elapsed_total,
            "resolution": {"width": width, "height": height},
            "summary": {
                "latestPeopleCount": timeline[-1]["peopleCount"] if timeline else 0,
                "peakPeopleCount": peak_count,
                "averagePeopleCount": avg_people,
                "averageConfidence": avg_conf,
            },
            "latestAnnotatedFrameBase64": last_annotated_b64,
            "heatmapOverlayBase64": (
                heatmap_result["overlayImageBase64"] if heatmap_result else None
            ),
            "timeline": timeline,
        }
    finally:
        cap.release()
        if os.path.exists(temp_path):
            os.unlink(temp_path)

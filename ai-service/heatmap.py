import base64
from typing import Dict, List, Optional, Tuple

import cv2
import numpy as np


class HeatmapAccumulator:
    """Accumulates real person-center detections across frames and renders OpenCV heatmaps."""

    def __init__(self, decay: float = 0.94) -> None:
        self.decay = decay
        self._grids: Dict[str, np.ndarray] = {}
        self._last_frames: Dict[str, np.ndarray] = {}
        self._frame_counts: Dict[str, int] = {}

    def update(
        self,
        camera_id: str,
        frame_bgr: np.ndarray,
        centers: List[Tuple[int, int]],
        radius: int = 28,
    ) -> None:
        height, width = frame_bgr.shape[:2]
        existing = self._grids.get(camera_id)

        if existing is None or existing.shape != (height, width):
            grid = np.zeros((height, width), dtype=np.float32)
        else:
            grid = existing * self.decay

        for cx, cy in centers:
            if 0 <= cx < width and 0 <= cy < height:
                cv2.circle(grid, (cx, cy), radius, 1.0, -1)

        self._grids[camera_id] = grid
        self._last_frames[camera_id] = frame_bgr.copy()
        self._frame_counts[camera_id] = self._frame_counts.get(camera_id, 0) + 1

    def render_overlay(
        self, camera_id: str, alpha: float = 0.55
    ) -> Optional[Dict[str, object]]:
        grid = self._grids.get(camera_id)
        base_frame = self._last_frames.get(camera_id)

        if grid is None or base_frame is None:
            return None

        blurred = cv2.GaussianBlur(grid, (0, 0), sigmaX=19, sigmaY=19)
        max_val = float(np.max(blurred))

        if max_val > 0.0:
            normalized = np.clip((blurred / max_val) * 255.0, 0, 255).astype(np.uint8)
        else:
            normalized = np.zeros_like(blurred, dtype=np.uint8)

        colored_heatmap = cv2.applyColorMap(normalized, cv2.COLORMAP_JET)

        mask = normalized > 15
        blended = base_frame.copy()
        blended_area = cv2.addWeighted(base_frame, 1.0 - alpha, colored_heatmap, alpha, 0)
        blended[mask] = blended_area[mask]

        ok_overlay, enc_overlay = cv2.imencode(
            ".jpg", blended, [int(cv2.IMWRITE_JPEG_QUALITY), 88]
        )
        ok_raw, enc_raw = cv2.imencode(
            ".jpg", colored_heatmap, [int(cv2.IMWRITE_JPEG_QUALITY), 88]
        )
        if not ok_overlay or not ok_raw:
            return None

        return {
            "cameraId": camera_id,
            "framesAccumulated": self._frame_counts.get(camera_id, 0),
            "width": int(base_frame.shape[1]),
            "height": int(base_frame.shape[0]),
            "overlayImageBase64": base64.b64encode(enc_overlay.tobytes()).decode("utf-8"),
            "heatmapOnlyBase64": base64.b64encode(enc_raw.tobytes()).decode("utf-8"),
        }

    def reset(self, camera_id: str) -> None:
        self._grids.pop(camera_id, None)
        self._last_frames.pop(camera_id, None)
        self._frame_counts.pop(camera_id, None)

import unittest
from unittest.mock import patch

import cv2

from video_processor import _effective_frame_stride, process_video_file


class FakeVideoCapture:
    def __init__(self, total_frames: int) -> None:
        self.total_frames = total_frames
        self.frame_index = 0

    def isOpened(self) -> bool:
        return True

    def get(self, prop: int) -> float:
        return {
            cv2.CAP_PROP_FRAME_COUNT: self.total_frames,
            cv2.CAP_PROP_FPS: 25,
            cv2.CAP_PROP_FRAME_WIDTH: 640,
            cv2.CAP_PROP_FRAME_HEIGHT: 360,
        }.get(prop, 0)

    def read(self) -> tuple[bool, int | None]:
        if self.frame_index >= self.total_frames:
            return False, None
        frame = self.frame_index
        self.frame_index += 1
        return True, frame

    def release(self) -> None:
        pass


class FakeDetector:
    def detect_frame(
        self, frame: int, confidence_threshold: float, draw_boxes: bool
    ) -> dict:
        return {
            "centers": [],
            "peopleCount": frame,
            "averageConfidence": 0.5,
            "fps": 1.0,
            "annotatedImageBase64": None,
            "detections": [],
        }


class FakeHeatmap:
    def update(self, camera_id: str, frame: int, centers: list) -> None:
        pass

    def render_overlay(self, camera_id: str) -> None:
        return None


class EffectiveFrameStrideTests(unittest.TestCase):
    def test_long_video_is_sampled_across_its_duration(self) -> None:
        self.assertEqual(_effective_frame_stride(3000, 5, 120), 25)

    def test_short_video_keeps_requested_stride(self) -> None:
        self.assertEqual(_effective_frame_stride(600, 5, 120), 5)

    def test_larger_requested_stride_is_preserved(self) -> None:
        self.assertEqual(_effective_frame_stride(3000, 30, 120), 30)

    def test_long_video_detection_samples_through_the_end(self) -> None:
        capture = FakeVideoCapture(3000)
        with patch("video_processor.cv2.VideoCapture", return_value=capture):
            result = process_video_file(
                b"test video",
                "clip.mp4",
                FakeDetector(),
                FakeHeatmap(),
                frame_stride=5,
            )

        self.assertEqual(result["processedFrames"], 120)
        self.assertEqual(result["frameStride"], 25)
        self.assertEqual(result["timeline"][-1]["timestampSec"], 119.0)


if __name__ == "__main__":
    unittest.main()

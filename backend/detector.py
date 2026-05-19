import os
import time
import base64
import cv2
import numpy as np
from pathlib import Path
from PIL import Image
from ultralytics import YOLO


class HelmetDetector:
    """Wrapper around YOLOv8 helmet detection model."""

    def __init__(self, model_path: str):
        self.model = YOLO(model_path)
        self.class_names = self.model.names

    def detect_image(self, image_bytes: bytes, conf_thresh: float = 0.25, iou_thresh: float = 0.45):
        """Run detection on an image bytes, return annotated image (base64) + detection data."""
        # Decode image
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            raise ValueError("No se pudo decodificar la imagen")

        # Run inference
        start = time.time()
        results = self.model(img, conf=conf_thresh, iou=iou_thresh, verbose=False)
        elapsed = time.time() - start

        result = results[0]
        boxes = result.boxes

        detections = []
        class_counts = {}

        if boxes is not None and len(boxes) > 0:
            for i in range(len(boxes)):
                box = boxes[i]
                cls_id = int(box.cls[0])
                conf = float(box.conf[0])
                bbox = box.xyxy[0].tolist()
                cls_name = self.class_names.get(cls_id, str(cls_id))

                detections.append({
                    "class": cls_name,
                    "confidence": round(conf, 4),
                    "bbox": [round(x, 2) for x in bbox]
                })

                class_counts[cls_name] = class_counts.get(cls_name, 0) + 1

        # Draw annotated image
        annotated = result.plot()
        _, buffer = cv2.imencode(".jpg", annotated, [cv2.IMWRITE_JPEG_QUALITY, 90])
        annotated_b64 = base64.b64encode(buffer).decode("utf-8")

        return {
            "image": annotated_b64,
            "detections": detections,
            "total": len(detections),
            "class_counts": class_counts,
            "inference_time": round(elapsed, 4)
        }

    def detect_frame(self, image_bytes: bytes, conf_thresh: float = 0.25, iou_thresh: float = 0.45):
        """Run detection on a webcam frame, return only detection data (no image)."""
        nparr = np.frombuffer(image_bytes, np.uint8)
        img = cv2.imdecode(nparr, cv2.IMREAD_COLOR)
        if img is None:
            return {"detections": [], "total": 0, "class_counts": {}, "inference_time": 0}

        start = time.time()
        results = self.model(img, conf=conf_thresh, iou=iou_thresh, verbose=False)
        elapsed = time.time() - start

        result = results[0]
        boxes = result.boxes

        detections = []
        class_counts = {}

        if boxes is not None and len(boxes) > 0:
            for i in range(len(boxes)):
                box = boxes[i]
                cls_id = int(box.cls[0])
                conf = float(box.conf[0])
                bbox = box.xyxy[0].tolist()
                cls_name = self.class_names.get(cls_id, str(cls_id))

                detections.append({
                    "class": cls_name,
                    "confidence": round(conf, 4),
                    "bbox": [round(x, 2) for x in bbox]
                })

                class_counts[cls_name] = class_counts.get(cls_name, 0) + 1

        return {
            "detections": detections,
            "total": len(detections),
            "class_counts": class_counts,
            "inference_time": round(elapsed, 4)
        }

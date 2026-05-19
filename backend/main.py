import os
import base64
import asyncio
from pathlib import Path
from fastapi import FastAPI, File, UploadFile, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from detector import HelmetDetector

# Resolve model path — env var MODEL_PATH para producción, fallback local para desarrollo
BASE_DIR = Path(__file__).resolve().parent
_default_dev  = BASE_DIR.parent / "proyecto con dataset diferente" / "runs" / "detect" / "helmet_ppe_v1" / "weights" / "best.pt"
_default_prod = BASE_DIR / "best.pt"
MODEL_PATH = Path(os.environ.get("MODEL_PATH", str(_default_prod if _default_prod.exists() else _default_dev)))

if not MODEL_PATH.exists():
    raise FileNotFoundError(f"Modelo no encontrado en: {MODEL_PATH}")

# Initialize detector
detector = HelmetDetector(str(MODEL_PATH))

# FastAPI app
app = FastAPI(title="Helmet Detection API", version="1.0.0")

# CORS — acepta cualquier origen para permitir el frontend en Vercel
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


class FrameRequest(BaseModel):
    image: str  # base64 encoded image


@app.get("/api/health")
def health():
    return {"status": "ok", "model": str(MODEL_PATH)}


@app.post("/api/detect")
async def detect_image(file: UploadFile = File(...)):
    """Upload an image file and get detection results."""
    if not file.content_type or not file.content_type.startswith("image/"):
        raise HTTPException(status_code=400, detail="El archivo debe ser una imagen")

    try:
        image_bytes = await file.read()
        result = detector.detect_image(image_bytes)
        return JSONResponse(content=result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error en detección: {str(e)}")


@app.post("/api/detect/frame")
async def detect_frame(request: FrameRequest):
    """Receive a base64-encoded webcam frame and get detection results."""
    try:
        # Decode base64
        image_data = request.image
        if "," in image_data:
            image_data = image_data.split(",")[1]
        image_bytes = base64.b64decode(image_data)
        result = detector.detect_image(image_bytes)
        return JSONResponse(content=result)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Error en detección: {str(e)}")


def _ws_process(frame_bytes: bytes) -> bytes:
    """Devuelve [4B json_len][json stats][jpeg anotado] en un solo mensaje binario."""
    import json, struct
    jpeg, class_counts = detector.detect_frame_annotated(frame_bytes)
    stats = json.dumps({
        "class_counts": class_counts,
        "total": sum(class_counts.values()),
    }).encode()
    return struct.pack(">I", len(stats)) + stats + jpeg


@app.websocket("/ws/detect")
async def websocket_detect(websocket: WebSocket):
    """Recibe frames JPEG binarios, devuelve imagen anotada + stats en un mensaje."""
    await websocket.accept()
    loop = asyncio.get_event_loop()
    try:
        while True:
            frame_bytes = await websocket.receive_bytes()
            payload = await loop.run_in_executor(None, _ws_process, frame_bytes)
            await websocket.send_bytes(payload)
    except WebSocketDisconnect:
        pass
    except Exception:
        pass


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)

import base64
import io
import os
import tempfile

import cv2
import numpy as np
import torch
from fastapi import FastAPI, File, Header, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel
from torchvision import transforms

import solana_anchor
from clinician_llm import answer_medical_question, generate_clinician_note
from confidence import compute_confidence
from edges import rib_edge_detection
from gradcam import GradCAM
from model import DEVICE, LABELS, load_model
from segmentation import lung_segmentation
from triage import compute_triage

# Shared secret the Spring Boot backend sends for the blockchain endpoint.
# Leave empty only for local development.
INTERNAL_API_KEY = os.getenv("INTERNAL_API_KEY", "")

app = FastAPI(title="RAYZO AI Inference Service")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

model = load_model()
gradcam = GradCAM(model)

transform = transforms.Compose([
    transforms.Resize((224, 224)),
    transforms.ToTensor(),
    transforms.Normalize([0.485], [0.229])
])


def to_base64(img):
    _, buffer = cv2.imencode(".jpg", img)
    return base64.b64encode(buffer).decode()


def predict_image(image_bytes):
    try:
        image = Image.open(io.BytesIO(image_bytes))
        image.load()
        image = image.convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid JPEG/PNG image")

    # segmentation / edge detection read from a file path through OpenCV
    fd, temp_path = tempfile.mkstemp(suffix=".jpg")
    os.close(fd)
    try:
        image.save(temp_path)

        input_tensor = transform(image).unsqueeze(0).to(DEVICE)

        with torch.no_grad():
            outputs = model(input_tensor)
            probs = torch.sigmoid(outputs).cpu().numpy()[0]

        probabilities = {LABELS[i]: round(float(probs[i]), 4) for i in range(len(LABELS))}

        certainty_score, certainty_level, max_prob = compute_confidence(probabilities)
        triage_score, priority = compute_triage(probabilities)

        lung_mask = lung_segmentation(temp_path)
        rib_edges = rib_edge_detection(temp_path)
    finally:
        os.remove(temp_path)

    clinician_note = generate_clinician_note(probabilities, priority, certainty_level)

    top_class = int(np.argmax(probs))
    cam = gradcam.generate(input_tensor, top_class)
    heatmap = cv2.applyColorMap(np.uint8(255 * cam), cv2.COLORMAP_JET)

    return {
        "probabilities": probabilities,
        "max_probability": max_prob,
        "confidence_score": certainty_score,
        "confidence_level": certainty_level,
        "triage_score": triage_score,
        "priority": priority,
        "clinician_note": clinician_note,
        "visual_analysis": {
            "gradcam": to_base64(heatmap),
            "lung_segmentation": to_base64(lung_mask),
            "rib_edges": to_base64(rib_edges),
        },
    }


@app.get("/")
@app.get("/health")
def health():
    return {"status": "ok", "device": DEVICE, "labels": LABELS,
            "blockchain_enabled": solana_anchor.is_enabled()}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    contents = await file.read()
    return JSONResponse(content=predict_image(contents))


@app.post("/bulk_predict")
async def bulk_predict(files: list[UploadFile] = File(...)):
    results = []
    for file in files:
        prediction = predict_image(await file.read())
        prediction["filename"] = file.filename
        results.append(prediction)
    results.sort(key=lambda x: x["triage_score"], reverse=True)
    return JSONResponse(content={"results": results})


class Question(BaseModel):
    question: str


@app.post("/ask")
async def ask_medical_question(q: Question):
    return {"answer": answer_medical_question(q.question)}


# ---------------------------------------------------------------------------
# Blockchain audit layer (called only by the backend)
# ---------------------------------------------------------------------------

class AnchorRequest(BaseModel):
    report_hash: str
    max_probability: float
    confidence_score: float
    confidence_level: str
    priority: str
    triage_score: float  # raw -0.5..1.0 score; stored on chain as u8 (score*100, clamped)


def _check_key(key):
    if INTERNAL_API_KEY and key != INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal API key")


@app.post("/anchor")
def anchor(req: AnchorRequest, x_internal_key: str = Header(default="")):
    _check_key(x_internal_key)
    if not solana_anchor.is_enabled():
        raise HTTPException(status_code=503, detail="Blockchain anchoring is not configured")
    if len(req.report_hash) != 64:
        raise HTTPException(status_code=400, detail="report_hash must be a 64-char SHA-256 hex digest")
    try:
        return solana_anchor.anchor_report(
            report_hash=req.report_hash,
            max_probability=req.max_probability,
            confidence_score=req.confidence_score,
            confidence_level=req.confidence_level[:16],
            priority=req.priority[:10],
            triage_score=max(0, min(255, round(req.triage_score * 100))),
        )
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"Solana anchoring failed: {e}")


@app.get("/verify/{report_account}")
def verify(report_account: str):
    try:
        on_chain = solana_anchor.read_report(report_account)
    except Exception as e:  # noqa: BLE001
        raise HTTPException(status_code=502, detail=f"Could not read Solana account: {e}")
    if on_chain is None:
        raise HTTPException(status_code=404, detail="Report account not found on chain")
    return on_chain

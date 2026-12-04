import base64
import io
import os
import tempfile

import cv2
import numpy as np
import torch
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from PIL import Image, UnidentifiedImageError
from pydantic import BaseModel
from torchvision import transforms

from clinician_llm import answer_medical_question, generate_clinician_note
from confidence import compute_confidence
from edges import rib_edge_detection
from gradcam import GradCAM, heatmap_rgba, overlay_on
from model import DEVICE, LABELS, load_model
from segmentation import lung_segmentation
from triage import compute_triage
from xray_check import check_chest_xray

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


HEATMAP_MAX_SIDE = 1024


def to_base64(img, ext=".jpg"):
    _, buffer = cv2.imencode(ext, img)
    return base64.b64encode(buffer).decode()


def fit_size(width, height, max_side=HEATMAP_MAX_SIDE):
    scale = min(1.0, max_side / max(width, height))
    return max(1, round(width * scale)), max(1, round(height * scale))


def predict_image(image_bytes):
    try:
        image = Image.open(io.BytesIO(image_bytes))
        image.load()
        image = image.convert("RGB")
    except (UnidentifiedImageError, OSError):
        raise HTTPException(status_code=400, detail="Uploaded file is not a valid JPEG/PNG image")

    input_check = check_chest_xray(np.asarray(image))
    if not input_check["ok"]:
        raise HTTPException(
            status_code=422,
            detail="This does not look like a chest X-ray: " + "; ".join(input_check["reasons"])
                   + ". Please upload a frontal (PA/AP) chest X-ray.",
        )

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

    # Grad-CAM for the most likely finding (or the strongest disease when "No Finding" wins),
    # at the X-ray's own aspect ratio so the UI can lay it over the original image
    disease_idx = [i for i, l in enumerate(LABELS) if l != "No Finding"]
    top_class = int(max(disease_idx, key=lambda i: probs[i]))
    w, h = fit_size(*image.size)
    cam = gradcam.generate(input_tensor, top_class, size=(w, h))
    gray = cv2.cvtColor(np.asarray(image.convert("L").resize((w, h))), cv2.COLOR_GRAY2BGR)

    return {
        "probabilities": probabilities,
        "max_probability": max_prob,
        "confidence_score": certainty_score,
        "confidence_level": certainty_level,
        "triage_score": triage_score,
        "priority": priority,
        "clinician_note": clinician_note,
        "input_check": {k: input_check[k] for k in ("likely", "score", "reasons", "warning", "mode")},
        "visual_analysis": {
            "gradcam": to_base64(overlay_on(gray, cam)),
            "heatmap": to_base64(heatmap_rgba(cam), ".png"),
            "heatmap_width": w,
            "heatmap_height": h,
            "heatmap_label": LABELS[top_class],
            "lung_segmentation": to_base64(lung_mask),
            "rib_edges": to_base64(rib_edges),
        },
    }


@app.api_route("/", methods=["GET", "HEAD"])
@app.api_route("/health", methods=["GET", "HEAD"])
def health():
    return {"status": "ok", "device": DEVICE, "labels": LABELS}


@app.post("/predict")
async def predict(file: UploadFile = File(...)):
    contents = await file.read()
    return JSONResponse(content=predict_image(contents))


@app.post("/bulk_predict")
async def bulk_predict(files: list[UploadFile] = File(...)):
    results = []
    for file in files:
        try:
            prediction = predict_image(await file.read())
        except HTTPException as e:
            prediction = {"error": e.detail, "triage_score": -1}
        prediction["filename"] = file.filename
        results.append(prediction)
    results.sort(key=lambda x: x["triage_score"], reverse=True)
    return JSONResponse(content={"results": results})


class Question(BaseModel):
    question: str


@app.post("/ask")
async def ask_medical_question(q: Question):
    return {"answer": answer_medical_question(q.question)}

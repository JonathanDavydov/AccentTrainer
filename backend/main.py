"""AccentTrainer backend API.

Serves mock responses (contract/analyze.example.json) until the real model
pipeline is plugged in. Set ACCENT_MOCK=0 once analyze_audio() is implemented.
"""

import json
import os
from enum import Enum
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware

MOCK = os.getenv("ACCENT_MOCK", "1") != "0"
EXAMPLE = json.loads(
    (Path(__file__).resolve().parent.parent / "contract" / "analyze.example.json").read_text()
)


class L1(str, Enum):
    arabic = "arabic"
    mandarin = "mandarin"
    hindi = "hindi"
    korean = "korean"
    spanish = "spanish"
    vietnamese = "vietnamese"


app = FastAPI(title="AccentTrainer API")
app.add_middleware(
    CORSMiddleware,
    allow_origins=os.getenv("CORS_ORIGINS", "http://localhost:3000").split(","),
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/health")
def health():
    return {"status": "ok", "mock": MOCK}


@app.post("/analyze")
async def analyze(
    audio: UploadFile = File(...),
    target_text: str = Form(...),
    l1: L1 = Form(...),
):
    data = await audio.read()
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio file")

    if MOCK:
        return {**EXAMPLE, "target_text": target_text, "l1": l1.value}

    # TODO(ml): convert audio to 16 kHz mono, run the model, align, score.
    raise HTTPException(status_code=501, detail="Real pipeline not implemented yet")

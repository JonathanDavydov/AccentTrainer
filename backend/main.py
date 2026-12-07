import json
import os
from contextlib import asynccontextmanager
from enum import Enum
from pathlib import Path

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.concurrency import run_in_threadpool
from fastapi.middleware.cors import CORSMiddleware

MOCK = os.getenv("ACCENT_MOCK", "0") == "1"
EXAMPLE = json.loads(
    (Path(__file__).resolve().parent.parent / "contract" / "analyze.example.json").read_text()
)
MAX_AUDIO_BYTES = 5 * 1024 * 1024
MAX_TEXT_CHARS = 200


class L1(str, Enum):
    arabic = "arabic"
    mandarin = "mandarin"
    hindi = "hindi"
    korean = "korean"
    spanish = "spanish"
    vietnamese = "vietnamese"


analyzer = None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global analyzer
    if not MOCK:
        from analyzer import Analyzer

        analyzer = Analyzer()
    yield


app = FastAPI(title="AccentTrainer API", lifespan=lifespan)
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
    data = await audio.read(MAX_AUDIO_BYTES + 1)
    if not data:
        raise HTTPException(status_code=400, detail="Empty audio file")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(status_code=413, detail="Audio file is too large (max 5 MB)")
    if not target_text.strip() or len(target_text) > MAX_TEXT_CHARS:
        raise HTTPException(status_code=422, detail=f"target_text must be 1–{MAX_TEXT_CHARS} characters")

    if MOCK:
        return {**EXAMPLE, "target_text": target_text, "l1": l1.value}

    from analyzer import InputError

    try:
        return await run_in_threadpool(analyzer.analyze, data, target_text, l1.value)
    except InputError as e:
        raise HTTPException(status_code=422, detail=str(e))

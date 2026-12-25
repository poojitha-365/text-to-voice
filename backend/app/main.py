import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse

from app.schemas import GenerateRequest, Voice
from app.tts import EdgeTTSService, TTSProviderError


MAX_TEXT_LENGTH = int(os.getenv("MAX_TEXT_LENGTH", "5000"))
ALLOWED_ORIGINS = [
    origin.strip()
    for origin in os.getenv(
        "CORS_ORIGINS",
        "http://localhost:3000,http://localhost:3001,"
        "http://127.0.0.1:3000,http://127.0.0.1:3001",
    ).split(",")
    if origin.strip()
]


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield


app = FastAPI(
    title="Text-to-Voice API",
    version="1.0.0",
    lifespan=lifespan,
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

tts_service = EdgeTTSService(max_text_length=MAX_TEXT_LENGTH)


@app.get("/api/v1/health")
async def health():
    return {"status": "ok", "provider": "edge-tts"}


@app.get("/api/v1/tts/languages")
async def languages():
    try:
        voices = await tts_service.list_voices()
    except TTSProviderError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return {
        "languages": [
            {"code": code, "name": name}
            for code, name in [
                ("en-US", "English"),
                ("hi-IN", "Hindi"),
                ("te-IN", "Telugu"),
                ("ta-IN", "Tamil"),
            ]
            if any(voice.locale == code for voice in voices)
        ]
    }


@app.get("/api/v1/tts/voices", response_model=list[Voice])
async def voices(language: str | None = Query(default=None, min_length=2)):
    try:
        available = await tts_service.list_voices(language)
    except TTSProviderError as exc:
        raise HTTPException(status_code=503, detail=str(exc)) from exc
    return available


@app.post("/api/v1/tts/generate")
async def generate(request: GenerateRequest, http_request: Request):
    try:
        audio = await tts_service.synthesize(request)
    except TTSProviderError as exc:
        raise HTTPException(status_code=502, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    filename = f"speech-{request.language.replace('-', '_')}.mp3"
    return StreamingResponse(
        iter([audio]),
        media_type="audio/mpeg",
        headers={
            "Content-Disposition": f'attachment; filename="{filename}"',
            "X-Audio-Bytes": str(len(audio)),
            "X-Content-Type-Options": "nosniff",
        },
    )


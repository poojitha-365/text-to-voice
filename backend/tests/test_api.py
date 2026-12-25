from fastapi.testclient import TestClient

from app.main import app
from app.schemas import GenerateRequest


client = TestClient(app)


def test_health():
    response = client.get("/api/v1/health")
    assert response.status_code == 200
    assert response.json()["status"] == "ok"


def test_whitespace_text_is_rejected():
    response = client.post(
        "/api/v1/tts/generate",
        json={
            "text": "   ",
            "language": "en-US",
            "voice": "en-US-JennyNeural",
        },
    )
    assert response.status_code == 422


def test_unsupported_language_is_rejected():
    response = client.post(
        "/api/v1/tts/generate",
        json={
            "text": "Hello",
            "language": "fr-FR",
            "voice": "fr-FR-DeniseNeural",
        },
    )
    assert response.status_code == 422


def test_tamil_language_is_accepted():
    request = GenerateRequest(
        text="வணக்கம்",
        language="ta-IN",
        voice="ta-IN-PallaviNeural",
    )
    assert request.language == "ta-IN"


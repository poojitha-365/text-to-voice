from typing import Literal

from pydantic import BaseModel, Field, field_validator


SUPPORTED_LANGUAGES = {"en-US", "hi-IN", "te-IN", "ta-IN"}


class Voice(BaseModel):
    id: str
    name: str
    locale: str
    gender: str


class GenerateRequest(BaseModel):
    text: str = Field(min_length=1, max_length=5000)
    language: Literal["en-US", "hi-IN", "te-IN", "ta-IN"]
    voice: str = Field(min_length=1, max_length=100)
    speed: float = Field(default=1.0, ge=0.5, le=2.0)
    pitch: float = Field(default=0.0, ge=-10.0, le=10.0)
    volume: float = Field(default=1.0, ge=0.0, le=1.5)

    @field_validator("text")
    @classmethod
    def validate_text(cls, value: str) -> str:
        if not value.strip():
            raise ValueError("Text must not be empty or whitespace-only")
        return value

    @field_validator("voice")
    @classmethod
    def validate_voice(cls, value: str) -> str:
        if any(char in value for char in "\r\n\x00"):
            raise ValueError("Voice identifier is invalid")
        return value


import asyncio
from dataclasses import dataclass

import edge_tts

from app.schemas import GenerateRequest, Voice


SUPPORTED_LOCALES = {"en-US", "hi-IN", "te-IN", "ta-IN"}


class TTSProviderError(RuntimeError):
    pass


@dataclass
class EdgeTTSService:
    max_text_length: int

    async def list_voices(self, language: str | None = None) -> list[Voice]:
        if language is not None and language not in SUPPORTED_LOCALES:
            raise ValueError("Unsupported language")
        try:
            raw_voices = await asyncio.wait_for(edge_tts.list_voices(), timeout=15)
        except Exception as exc:
            raise TTSProviderError("Unable to load voices from the TTS provider") from exc

        voices = [
            Voice(
                id=voice["ShortName"],
                name=voice.get("FriendlyName", voice["ShortName"]),
                locale=voice["Locale"],
                gender=voice.get("Gender", "Unknown"),
            )
            for voice in raw_voices
            if voice.get("Locale") in SUPPORTED_LOCALES
            and (language is None or voice.get("Locale") == language)
        ]
        return sorted(voices, key=lambda item: (item.locale, item.name))

    async def synthesize(self, request: GenerateRequest) -> bytes:
        if len(request.text) > self.max_text_length:
            raise ValueError("Text exceeds the configured character limit")

        voices = await self.list_voices(request.language)
        if request.voice not in {voice.id for voice in voices}:
            raise ValueError("The selected voice is not available for this language")

        rate = self._percent(request.speed - 1)
        volume = self._percent(request.volume - 1)
        pitch = self._hz(request.pitch)

        try:
            communication = edge_tts.Communicate(
                request.text,
                request.voice,
                rate=rate,
                volume=volume,
                pitch=pitch,
            )
            chunks = [
                chunk["data"]
                for chunk in await asyncio.wait_for(
                    self._collect(communication), timeout=60
                )
            ]
        except Exception as exc:
            raise TTSProviderError("Speech generation failed") from exc

        audio = b"".join(chunks)
        if len(audio) < 128 or not self._is_valid_mp3(audio):
            raise TTSProviderError("The provider returned invalid audio")
        return audio

    async def _collect(self, communication):
        chunks = []
        async for chunk in communication.stream():
            if chunk["type"] == "audio":
                chunks.append(chunk)
        return chunks

    @staticmethod
    def _percent(value: float) -> str:
        percentage = round(value * 100)
        return f"{percentage:+d}%"

    @staticmethod
    def _hz(value: float) -> str:
        return f"{round(value):+d}Hz"

    @staticmethod
    def _is_valid_mp3(audio: bytes) -> bool:
        return audio.startswith((b"ID3", b"\xff\xfb", b"\xff\xf3", b"\xff\xf2"))


# Voicecraft Text-to-Voice

A multilingual text-to-speech web application built with Next.js, TypeScript,
FastAPI and Microsoft Edge neural voices.

## Open the local app

After starting the frontend and backend, open the application on your computer:

[Open Voicecraft on localhost](http://localhost:3001)

The link opens `http://localhost:3001` in your local browser. The frontend and
backend must be running on your machine for this link to work.

## Supported languages

- English (`en-US`)
- Hindi (`hi-IN`)
- Telugu (`te-IN`)
- Tamil (`ta-IN`)

Language and voice options are loaded from the live provider. The app does not
advertise a voice unless the provider returns it.

## Run locally

### Backend

```powershell
python -m pip install -r backend\requirements.txt
python -m uvicorn app.main:app --app-dir backend --host 127.0.0.1 --port 8000
```

Optional backend environment variables:

- `CORS_ORIGINS`: comma-separated frontend origins.
- `MAX_TEXT_LENGTH`: maximum request length, default `5000`.

### Frontend

```powershell
npm install
copy .env.example .env.local
npm run dev
```

Open `http://localhost:3000`.

## Validate

```powershell
python -m pytest backend\tests
npm run lint
npm run build
```

## Provider behavior

The backend uses `edge-tts`, which connects to Microsoft's neural voice service.
An API key is not required. Internet access is required for voice discovery and
speech generation. The backend validates the requested language and voice,
supports speed, pitch and volume controls, and rejects invalid or empty MP3
responses.

The service does not persist generation history or user accounts. Supabase
integration is intentionally not claimed because no Supabase credentials or
database instance were provided.

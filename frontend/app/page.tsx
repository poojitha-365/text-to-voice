"use client";

import { ChangeEvent, useEffect, useRef, useState } from "react";
import styles from "./page.module.css";

type Voice = {
  id: string;
  name: string;
  locale: string;
  gender: string;
};

type Language = {
  code: string;
  name: string;
};

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
const MAX_CHARACTERS = 5000;

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "0:00";
  const minutes = Math.floor(seconds / 60);
  return `${minutes}:${Math.floor(seconds % 60).toString().padStart(2, "0")}`;
}

export default function Home() {
  const [text, setText] = useState("");
  const [languages, setLanguages] = useState<Language[]>([]);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [language, setLanguage] = useState("en-US");
  const [voice, setVoice] = useState("");
  const [speed, setSpeed] = useState(1);
  const [pitch, setPitch] = useState(0);
  const [volume, setVolume] = useState(1);
  const [audioUrl, setAudioUrl] = useState("");
  const [duration, setDuration] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const audioRef = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    const controller = new AbortController();
    async function loadLanguages() {
      try {
        const response = await fetch(`${API_URL}/api/v1/tts/languages`, {
          signal: controller.signal,
        });
        if (!response.ok) throw new Error("Language service unavailable");
        const data = (await response.json()) as { languages: Language[] };
        setLanguages(data.languages);
        if (data.languages[0]) setLanguage(data.languages[0].code);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Could not reach the speech service. Start the backend and refresh.");
        }
      }
    }
    loadLanguages();
    return () => controller.abort();
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    async function loadVoices() {
      setVoice("");
      setVoices([]);
      try {
        const response = await fetch(
          `${API_URL}/api/v1/tts/voices?language=${encodeURIComponent(language)}`,
          { signal: controller.signal },
        );
        if (!response.ok) throw new Error("Voice service unavailable");
        const data = (await response.json()) as Voice[];
        setVoices(data);
        if (data[0]) setVoice(data[0].id);
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          setError("Could not load voices for this language.");
        }
      }
    }
    loadVoices();
    return () => controller.abort();
  }, [language]);

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  async function generateAudio() {
    setError("");
    setNotice("");
    if (!text.trim()) {
      setError("Enter some text before generating speech.");
      return;
    }
    if (!voice) {
      setError("Choose a voice before generating speech.");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch(`${API_URL}/api/v1/tts/generate`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text,
          language,
          voice,
          speed,
          pitch,
          volume,
        }),
      });
      if (!response.ok) {
        const data = (await response.json()) as { detail?: string };
        throw new Error(data.detail ?? "Speech generation failed");
      }
      const blob = await response.blob();
      if (!blob.size) throw new Error("The speech service returned an empty audio file");
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      setAudioUrl(URL.createObjectURL(blob));
      setCurrentTime(0);
      setDuration(0);
      setIsPlaying(false);
      setNotice("Your audio is ready.");
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  function handleSeek(event: ChangeEvent<HTMLInputElement>) {
    const next = Number(event.target.value);
    if (audioRef.current) audioRef.current.currentTime = next;
    setCurrentTime(next);
  }

  async function togglePlayback() {
    if (!audioRef.current) return;
    if (audioRef.current.paused) {
      await audioRef.current.play();
      setIsPlaying(true);
    } else {
      audioRef.current.pause();
      setIsPlaying(false);
    }
  }

  function stopPlayback() {
    if (!audioRef.current) return;
    audioRef.current.pause();
    audioRef.current.currentTime = 0;
    setCurrentTime(0);
    setIsPlaying(false);
  }

  return (
    <main className={styles.shell}>
      <header className={styles.header}>
        <div className={styles.brand}>
          <span className={styles.brandMark}>V</span>
          <span>Voicecraft</span>
        </div>
        <span className={styles.providerBadge}>Real neural speech</span>
      </header>

      <section className={styles.hero}>
        <p className={styles.kicker}>MULTILINGUAL TEXT TO SPEECH</p>
        <h1>Turn your words into<br /><em>natural speech.</em></h1>
        <p className={styles.heroText}>
          Create clear, downloadable voice audio in English, Hindi, Telugu and Tamil.
        </p>
      </section>

      <section className={styles.workspace} aria-label="Text to speech workspace">
        <div className={styles.editorCard}>
          <div className={styles.cardHeader}>
            <div>
              <span className={styles.step}>01</span>
              <h2>Your text</h2>
            </div>
            <button
              type="button"
              className={styles.textButton}
              onClick={() => setText("")}
              disabled={!text}
            >
              Clear
            </button>
          </div>
          <label className={styles.srOnly} htmlFor="text-input">Text to convert</label>
          <textarea
            id="text-input"
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, MAX_CHARACTERS))}
            placeholder="Type or paste your text here..."
            maxLength={MAX_CHARACTERS}
          />
          <div className={styles.counter}>
            <span>{text.length.toLocaleString()} / {MAX_CHARACTERS.toLocaleString()}</span>
            <span>Unicode supported</span>
          </div>
        </div>

        <aside className={styles.controlCard}>
          <div className={styles.cardHeader}>
            <div>
              <span className={styles.step}>02</span>
              <h2>Voice settings</h2>
            </div>
          </div>

          <label className={styles.field}>
            <span>Language</span>
            <select value={language} onChange={(event) => setLanguage(event.target.value)}>
              {languages.map((item) => (
                <option key={item.code} value={item.code}>{item.name}</option>
              ))}
            </select>
          </label>

          <label className={styles.field}>
            <span>Voice</span>
            <select value={voice} onChange={(event) => setVoice(event.target.value)} disabled={!voices.length}>
              {!voices.length && <option>Loading voices...</option>}
              {voices.map((item) => (
                <option key={item.id} value={item.id}>{item.name} · {item.gender}</option>
              ))}
            </select>
          </label>

          <div className={styles.sliderGroup}>
            <label>
              <span>Speed <b>{speed.toFixed(1)}×</b></span>
              <input type="range" min="0.5" max="2" step="0.1" value={speed} onChange={(e) => setSpeed(Number(e.target.value))} />
            </label>
            <label>
              <span>Pitch <b>{pitch > 0 ? "+" : ""}{pitch.toFixed(0)} Hz</b></span>
              <input type="range" min="-10" max="10" step="1" value={pitch} onChange={(e) => setPitch(Number(e.target.value))} />
            </label>
            <label>
              <span>Volume <b>{Math.round(volume * 100)}%</b></span>
              <input type="range" min="0" max="1.5" step="0.1" value={volume} onChange={(e) => setVolume(Number(e.target.value))} />
            </label>
          </div>

          <button className={styles.generateButton} type="button" onClick={generateAudio} disabled={loading}>
            {loading ? "Generating..." : "Generate speech"}
            <span aria-hidden="true">→</span>
          </button>
          {error && <p className={styles.error} role="alert">{error}</p>}
          {notice && <p className={styles.notice} role="status">{notice}</p>}
        </aside>
      </section>

      {audioUrl && (
        <section className={styles.player} aria-label="Generated audio player">
          <div className={styles.playerTitle}>
            <span className={styles.pulse}>●</span>
            <div><strong>Generated audio</strong><small>MP3 · Neural voice</small></div>
          </div>
          <audio
            ref={audioRef}
            src={audioUrl}
            onLoadedMetadata={(event) => setDuration(event.currentTarget.duration)}
            onTimeUpdate={(event) => setCurrentTime(event.currentTarget.currentTime)}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onEnded={() => {
              setCurrentTime(0);
              setIsPlaying(false);
            }}
          />
          <div className={styles.transport}>
            <button type="button" onClick={togglePlayback} aria-label="Play or pause">
              {isPlaying ? "Ⅱ" : "▶"}
            </button>
            <button type="button" onClick={stopPlayback} aria-label="Stop">■</button>
            <span>{formatTime(currentTime)}</span>
            <input
              type="range"
              aria-label="Audio progress"
              min="0"
              max={duration || 0}
              step="0.1"
              value={currentTime}
              onChange={handleSeek}
            />
            <span>{formatTime(duration)}</span>
          </div>
          <a className={styles.download} href={audioUrl} download="voicecraft-speech.mp3">Download MP3</a>
        </section>
      )}

      <footer>
        <span>Voicecraft · Built for clear communication</span>
        <span>English · Hindi · Telugu · Tamil</span>
      </footer>
    </main>
  );
}

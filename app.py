from __future__ import annotations

import ipaddress
import shutil
import socket
import subprocess
import tempfile
from pathlib import Path
from urllib.parse import urlparse

import requests
from fastapi import FastAPI, Form, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from starlette.background import BackgroundTask

app = FastAPI(title="MP3 Wolf", version="0.1.0")
ROOT = Path(__file__).parent
MAX_BYTES = 200 * 1024 * 1024
ALLOWED_BITRATES = {"128", "192", "320"}


def validate_public_url(raw: str) -> str:
    parsed = urlparse(raw.strip())
    if parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password:
        raise HTTPException(400, "Wklej bezpośredni link HTTPS do pliku.")
    try:
        addresses = socket.getaddrinfo(parsed.hostname, 443, type=socket.SOCK_STREAM)
        for item in addresses:
            if not ipaddress.ip_address(item[4][0]).is_global:
                raise HTTPException(400, "Adres prowadzi do niedozwolonej sieci.")
    except socket.gaierror as exc:
        raise HTTPException(400, "Nie można odnaleźć serwera pod tym adresem.") from exc
    return raw.strip()


@app.get("/", response_class=HTMLResponse)
def home():
    return (ROOT / "static" / "index.html").read_text(encoding="utf-8")


@app.get("/api/health")
def health():
    return {"status": "ok", "app": "MP3 Wolf", "version": "0.1.0"}


@app.post("/api/convert")
def convert(url: str = Form(...), bitrate: str = Form("192")):
    url = validate_public_url(url)
    if bitrate not in ALLOWED_BITRATES:
        raise HTTPException(400, "Nieprawidłowy bitrate.")

    tmp = Path(tempfile.mkdtemp(prefix="mp3wolf-"))
    source, output = tmp / "source.media", tmp / "mp3-wolf.mp3"
    try:
        with requests.get(url, stream=True, timeout=(10, 30), allow_redirects=False) as response:
            if 300 <= response.status_code < 400:
                raise HTTPException(400, "Link przekierowuje. Podaj bezpośredni adres pliku.")
            response.raise_for_status()
            content_type = response.headers.get("Content-Type", "").lower()
            if not (content_type.startswith(("audio/", "video/")) or "octet-stream" in content_type):
                raise HTTPException(415, "Ten adres nie wygląda na bezpośredni plik audio lub wideo.")
            length = int(response.headers.get("Content-Length", "0") or 0)
            if length > MAX_BYTES:
                raise HTTPException(413, "Plik przekracza limit 200 MB.")
            total = 0
            with source.open("wb") as target:
                for chunk in response.iter_content(256 * 1024):
                    if not chunk:
                        continue
                    total += len(chunk)
                    if total > MAX_BYTES:
                        raise HTTPException(413, "Plik przekracza limit 200 MB.")
                    target.write(chunk)

        result = subprocess.run(
            ["ffmpeg", "-nostdin", "-v", "error", "-i", str(source), "-vn",
             "-codec:a", "libmp3lame", "-b:a", f"{bitrate}k", "-y", str(output)],
            capture_output=True, text=True, timeout=180,
        )
        if result.returncode != 0 or not output.exists() or output.stat().st_size == 0:
            raise HTTPException(422, "Nie udało się przekonwertować pliku. Sprawdź, czy format jest obsługiwany.")

        return FileResponse(
            output, media_type="audio/mpeg", filename="mp3-wolf.mp3",
            background=BackgroundTask(shutil.rmtree, tmp, ignore_errors=True),
        )
    except Exception:
        shutil.rmtree(tmp, ignore_errors=True)
        raise


app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")

from __future__ import annotations

import ipaddress
import os
import socket
import tempfile
from pathlib import Path
from urllib.parse import urlparse

import requests
from fastapi import FastAPI, Form, HTTPException
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles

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
            ip = ipaddress.ip_address(item[4][0])
            if not ip.is_global:
                raise HTTPException(400, "Adres prowadzi do niedozwolonej sieci.")
    except socket.gaierror:
        raise HTTPException(400, "Nie można odnaleźć serwera pod tym adresem.")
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
    with tempfile.TemporaryDirectory(prefix="mp3wolf-") as tmp:
        source = Path(tmp) / "source.media"
        output = Path(tmp) / "mp3-wolf.mp3"
        try:
            with requests.get(url, stream=True, timeout=(10, 30), allow_redirects=False) as response:
                if 300 <= response.status_code < 400:
                    raise HTTPException(400, "Link przekierowuje. Podaj bezpośredni adres pliku.")
                response.raise_for_status()
                content_type = response.headers.get("Content-Type", "").lower()
                if not (content_type.startswith("audio/") or content_type.startswith("video/") or "octet-stream" in content_type):
                    raise HTTPException(415, "Ten adres nie wygląda na bezpośredni plik audio lub wideo.")
                length = int(response.headers.get("Content-Length", "0") or 0)
                if length > MAX_BYTES:
                    raise HTTPException(413, "Plik przekracza limit 200 MB.")
                total = 0
                with source.open("wb") as target:
                    for chunk in response.iter_content(1024 * 256):
                        if not chunk:
                            continue
                        total += len(chunk)
                        if total > MAX_BYTES:
                            raise HTTPException(413, "Plik przekracza limit 200 MB.")
                        target.write(chunk)
        except requests.RequestException as exc:
            raise HTTPException(400, "Nie udało się pobrać pliku z podanego adresu.") from exc

        import subprocess
        result = subprocess.run(
            ["ffmpeg", "-nostdin", "-v", "error", "-i", str(source), "-vn",
             "-codec:a", "libmp3lame", "-b:a", f"{bitrate}k", "-y", str(output)],
            capture_output=True, text=True, timeout=180,
        )
        if result.returncode != 0 or not output.exists() or output.stat().st_size == 0:
            raise HTTPException(422, "Nie udało się przekonwertować pliku. Sprawdź, czy format jest obsługiwany.")
        # FileResponse streams the file; background cleanup removes the temporary directory.
        from starlette.background import BackgroundTask
        return FileResponse(
            output, media_type="audio/mpeg", filename="mp3-wolf.mp3",
            background=BackgroundTask(lambda: __import__("shutil").rmtree(tmp, ignore_errors=True)),
        )


app.mount("/static", StaticFiles(directory=ROOT / "static"), name="static")

# MP3 Wolf 🐺

MP3 Wolf is a mobile-friendly web app for converting **direct audio/video file URLs** into MP3. It is designed as a Progressive Web App (PWA), so it can be added to an Android or iPhone home screen.

## MVP features
- Paste a direct link to a media file (not a webpage or streaming-platform page).
- Convert to MP3 with selectable bitrate (128, 192 or 320 kbps).
- Download the resulting MP3.
- Responsive dark interface with installable PWA shell.
- No accounts and no permanent storage: temporary files are removed after conversion.

## Requirements
- Python 3.11+
- FFmpeg installed and available as `ffmpeg`
- See `requirements.txt`

## Run locally
```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
uvicorn app:app --host 0.0.0.0 --port 8000
```
Open http://localhost:8000.

## Docker
```bash
docker compose up --build
```

## Important limitations
The first version accepts direct links to publicly reachable media files. It does not extract audio from YouTube or other streaming-platform pages, bypass DRM, paywalls, access controls or download restrictions. Only convert material you own or are authorized to use. The server limits downloads to 200 MB and rejects private/local network destinations.

## Deployment
Deploy the container to a host that permits FFmpeg and outbound HTTPS. Put it behind HTTPS before using it outside a trusted local network. The app itself does not store converted files after the response completes.

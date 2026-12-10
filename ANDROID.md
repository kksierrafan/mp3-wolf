# MP3 Wolf for Android

The Android project is generated in CI with Capacitor. This keeps the repository small while producing a real installable APK.

## Build
1. Open GitHub Actions.
2. Run **Build MP3 Wolf Android APK** (or push a change to the build branch).
3. Download the `mp3-wolf-android-debug` artifact from the completed workflow.
4. Install the APK on Android. For a debug APK, Android may ask you to allow installation from that source.

## Backend requirement
The Android package contains the interface. Conversion is performed by the FastAPI + FFmpeg backend in `app.py`. A publicly reachable HTTPS backend must be deployed before conversion can work from the phone. Do not put private credentials in the app.

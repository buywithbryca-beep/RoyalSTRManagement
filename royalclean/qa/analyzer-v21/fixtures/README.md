# Sandbox media fixtures

These files are deterministic re-encodings of the existing bundled public TenOuttaTen icon (`public/clean/assets/icons/icon-192.png`), not user cleaning photos or findings. Pillow/pillow-heif produce valid JPEG, PNG, WebP and HEIC encodings. FFmpeg produces a two-second H.264/AAC MP4 with repeated icon frames and a generated 440 Hz tone, plus a one-second AAC M4A tone. The tone tests file handling only; it is not recorded cleaner speech or successful AI transcription.

Actual browser file inputs receive these original bytes. Conversion tests compare original device bytes against the fixture and the separately uploaded JPEG signature/type. Oversize video tests use a test-only large File and must reject it before upload. No fixture constitutes a property diagnosis, management readiness or physical-phone capture result.

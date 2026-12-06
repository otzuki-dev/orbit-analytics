# ORBIT — motion sources

The two films are captured from the **real Next.js app**, not screen-recorded.
Playwright drives the app at 1920×1080 (desktop) and 390×844 @3x (mobile),
sets scroll and interactions, then captures every frame at exactly 1/60 s.
Title cards, lower thirds and the theme wipe are injected into the page, so
the entire frame — app + graphics — is deterministic. ffmpeg encodes H.264.

## Files

- `stage.html` — editorial stage for the responsive scene and the three reel chapters.
- `frame.html` — SVG phone frame with a transparent screen, rendered at 1920×1080 and 1080×1920.
- `assets/` — rendered stage and frame PNGs used by ffmpeg.
- `source/` — capture and stage-render scripts. They use absolute Windows paths,
  Playwright and ffmpeg, and expect the app on `http://localhost:3105`.

## Outputs

- `../video/preview.mp4` — 39.6 s, 1920×1080, 60 fps
- `../video/reel.mp4` — 22.8 s, 1080×1920, 60 fps

## Scenes

1. Title card → Executive Overview scroll.
2. Command palette: type `billing` → Billing & Invoices → invoice registry scroll.
3. Responsive stage: real mobile overview inside the device frame.
4. Settings: radial theme change from Executive Precision to Telemetry Cyan,
   then the Overview in telemetry.
5. Outro: seven modules · two themes · zero chart libraries, concept by OTZUKI.

The reel runs: title card → Overview scroll → search → Security & Access →
theme change → outro.

All copy is concept-only. Every figure in the UI is fictional demo data.

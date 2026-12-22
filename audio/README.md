# Audio Assets (`audio/`)

- `l1.mp3` – `l12.mp3`: Extracted from the original monolithic `index.html` (`~354 KB` total) so the app shell stays tiny and browsers cache audio permanently.
- To generate crisp Mandarin audio for **all 300 listening items** using Gemini 3.8 Flash-Lite TTS (zero API key exposure on GitHub Pages):
  ```bash
  pip install -U google-genai
  set GEMINI_API_KEY=your_key_here
  python scripts/generate_audio_gemini.py --limit 300
  ```
- The web app automatically reads `audio/manifest.json` on load and plays any matching local file before falling back to browser SpeechSynthesis or external TTS.

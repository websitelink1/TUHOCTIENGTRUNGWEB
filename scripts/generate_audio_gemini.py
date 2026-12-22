"""Batch-generate Mandarin audio for all 300 listening items using Gemini 3.8 Flash-Lite TTS.

Usage (local machine, zero API key exposure on GitHub Pages):
    pip install -U google-genai
    set GEMINI_API_KEY=your_key_here
    python scripts/generate_audio_gemini.py --limit 300

Outputs WAV files into audio/<id>.wav, updates data/listening.json (`audioPath`),
and refreshes audio/manifest.json so every matching sentence plays offline instantly.
"""
import argparse
import base64
import json
import os
import time
from pathlib import Path
from google import genai

ROOT = Path(__file__).resolve().parent.parent
LISTENING_PATH = ROOT / "data" / "listening.json"
AUDIO_DIR = ROOT / "audio"
MANIFEST_PATH = AUDIO_DIR / "manifest.json"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--limit", type=int, default=300, help="Max items to generate in this run")
    parser.add_argument("--voice", type=str, default="Kore", help="Gemini TTS voice name")
    parser.add_argument("--delay", type=float, default=0.4, help="Seconds between requests")
    args = parser.parse_args()

    if not os.environ.get("GEMINI_API_KEY"):
        raise SystemExit("Please set GEMINI_API_KEY environment variable first.")

    client = genai.Client(http_options={"api_version": "v1beta"})
    AUDIO_DIR.mkdir(parents=True, exist_ok=True)

    listening = json.loads(LISTENING_PATH.read_text(encoding="utf-8"))
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8")) if MANIFEST_PATH.exists() else {}

    generated = 0
    for item in listening:
        if generated >= args.limit:
            break
        if item.get("audioPath") and (ROOT / item["audioPath"]).exists():
            manifest[item["hanzi"].strip()] = item["audioPath"]
            continue

        out_rel = f"audio/{item['id']}.wav"
        out_path = ROOT / out_rel
        print(f"[{generated + 1}] Generating {item['id']}: {item['hanzi']}")
        interaction = client.interactions.create(
            model="gemini-3.8-flash-lite-tts",
            input=item["hanzi"],
            response_format={"type": "audio"},
            generation_config={"speech_config": [{"voice": args.voice}]},
        )
        if not interaction.output_audio or not interaction.output_audio.data:
            print(f"  WARN: no audio returned for {item['id']}")
            continue
        out_path.write_bytes(base64.b64decode(interaction.output_audio.data))
        item["audioPath"] = out_rel
        manifest[item["hanzi"].strip()] = out_rel
        generated += 1

        if generated % 10 == 0:
            LISTENING_PATH.write_text(json.dumps(listening, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
            MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
        time.sleep(args.delay)

    LISTENING_PATH.write_text(json.dumps(listening, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    MANIFEST_PATH.write_text(json.dumps(manifest, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Done! Generated {generated} audio files.")


if __name__ == "__main__":
    main()

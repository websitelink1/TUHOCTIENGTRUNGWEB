"""Upgrade remaining template example sentences in data/vocab.json using Gemini 4 Hydrogen.

Usage:
    pip install -U google-genai
    set GEMINI_API_KEY=your_key_here
    python scripts/enrich_vocab_gemini.py --batch-size 20 --max-batches 5
"""
import argparse
import json
import os
from pathlib import Path
from google import genai

ROOT = Path(__file__).resolve().parent.parent
VOCAB_PATH = ROOT / "data" / "vocab.json"


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--batch-size", type=int, default=20)
    parser.add_argument("--max-batches", type=int, default=5)
    args = parser.parse_args()

    if not os.environ.get("GEMINI_API_KEY"):
        raise SystemExit("Please set GEMINI_API_KEY environment variable first.")

    client = genai.Client()
    vocab = json.loads(VOCAB_PATH.read_text(encoding="utf-8"))
    pending = [v for v in vocab if v.get("exampleQuality") == "template"]
    print(f"Found {len(pending)} vocabulary entries with template examples.")

    updated = 0
    for b in range(args.max_batches):
        chunk = pending[b * args.batch_size : (b + 1) * args.batch_size]
        if not chunk:
            break
        prompt_items = [{"id": v["id"], "hsk": v["hsk"], "hanzi": v["hanzi"], "pinyin": v["pinyin"], "meaning": v["meaning"]} for v in chunk]
        prompt = (
            "Write ONE short, natural, everyday Mandarin example sentence for each HSK vocabulary item below "
            "(do NOT quote the word inside quotation marks). Return ONLY a JSON array of objects with keys: "
            "`id`, `exHanzi`, `exPinyin` (with tone marks), `exVi` (natural Vietnamese translation).\n\n"
            + json.dumps(prompt_items, ensure_ascii=False)
        )
        res = client.interactions.create(
            model="gemini-4-hydrogen",
            input=prompt,
        )
        text = res.output_text.strip()
        if text.startswith("```"):
            text = text.split("\n", 1)[1].rsplit("```", 1)[0].strip()
        rows = json.loads(text)
        by_id = {r["id"]: r for r in rows}
        for v in chunk:
            r = by_id.get(v["id"])
            if r and r.get("exHanzi") and r.get("exPinyin") and r.get("exVi"):
                v["exHanzi"] = r["exHanzi"]
                v["exPinyin"] = r["exPinyin"]
                v["exVi"] = r["exVi"]
                v["exampleQuality"] = "curated"
                updated += 1
        VOCAB_PATH.write_text(json.dumps(vocab, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
        print(f"Batch {b + 1} saved. Total updated so far: {updated}")

    print(f"Finished! Upgraded {updated} template examples to curated sentences.")


if __name__ == "__main__":
    main()

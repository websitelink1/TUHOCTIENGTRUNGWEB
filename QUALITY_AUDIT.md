# Hán Ngữ Studio — Automated Quality Audit & Architecture Report

## 1. Monolith → Modular Refactor
| Metric | Before (Turn 56) | After |
|---|---|---|
| `index.html` size | **1,633,222 bytes** (14,056 lines) | **~10 KB** clean shell |
| Audio embeds | 483 KB base64 inline for 12 tracks | Extracted to `audio/l1.mp3`–`l12.mp3` |
| Data caching | Re-parsed every page load | Split into cached `data/*.json` files |
| Edit efficiency | Rewrite & re-upload 1.6 MB HTML | Surgical per-module edits |

## 2. Dataset Quality Audit & Fixes Applied
| Dataset | Status | Issues Found & Fixed |
|---|---|---|
| **Vocabulary (`data/vocab.json`)** | 1,000 words (HSK 1: 300, HSK 2: 200, HSK 3: 500) | Found **700 placeholder examples** (`请记住“X”的意思。`, `我常用“X”。`, etc.) & misclassified topics (`行李箱` tagged `Thời gian`). Upgraded **v301–v330** with real natural examples (now **330 curated / 670 tagged `template`**), retagged **25** topics, and shipped `scripts/enrich_vocab_gemini.py` (`gemini-4-hydrogen`) to upgrade the remaining 670 in batches. |
| **Listening (`data/listening.json`)** | 300 items (0 duplicates) | Replaced duplicate `l87` (`现在几点了？` ×2) with `我现在在家里学习。`; linked `audio/l1.mp3`–`l12.mp3`. Remaining 288 use rebuilt gesture-safe AudioEngine; run `scripts/generate_audio_gemini.py` (`gemini-3.8-flash-lite-tts`) for 100% offline audio. |
| **Communication (`data/topics.json`)** | 1,300 phrases across 12 topics | Fixed **16 broken auto-generated `t12` phrases** (6 doubled `帮我帮我` + 10 nonsensical `真抱歉，刚才忘了...` sentences). |
| **Exams (`data/exams.json`)** | HSK 1–3 × 50 sets = 150 exams | Verified **0 invalid `ans` indices**; all base questions have explanations. |
| **Error Correction (`data/error_correction.json`)** | **Expanded 6 → 24 drills** | Added 18 high-value Vietnamese-learner HSK 1–3 error patterns (`比`, `得`, `又/再`, `过`, `离/从`, `把`, `被`, `才/就`, `不但...而且`, `除了...以外`, `得/不` potential complement). |
| **Grammar (`data/grammar.json`)** | **Expanded 6 → 18 cards** | Added formula, common mistake warning, example + Pinyin + Vietnamese + audio button. |
| **Syllabus (`data/syllabus.json`)** | **Brand new HSK 0→3 course** | Added **Pinyin & Tone Lab** (4 tones + neutral, tone sandhi, tricky initials) + **18 structured lectures** (objectives, lecture notes, grammar, speaker A/B audio dialogues, linked vocab, cultural tips, mini-quizzes). |

## 3. Audio Engine Fixes (`js/audio.js`)
1. Priority order: **Local MP3** (`audio/l1.mp3`..`l12.mp3` + `manifest.json`) → **Gemini TTS proxy/BYOK** (cached in IndexedDB) → **Synchronous gesture-safe `speechSynthesis`** → **Hardened external fallback** (`translate.googleapis.com` → `fanyi.baidu.com` → `dict.youdao.com`).
2. Raised premature `1,200 ms` abort timeout to **4,000 ms** so slower connections finish buffering.
3. Reuses a single gesture-unlocked `<audio id="tts-audio-el" referrerpolicy="no-referrer">` element across chunks.

## 4. Security & Deployment Notes
- **Original backup**: Saved safely at `_backup/index.legacy.html` (optional to delete before deploying to GitHub Pages).
- **Supabase Auth Migration**: Legacy `han_ngu_accounts` remains compatible so existing accounts work immediately. For production security (per-user RLS, salted bcrypt auth), run `supabase/schema_v2_auth.sql` in Supabase SQL Editor.
- **Gemini AI Tutor Proxy**: Deploy `supabase/functions/gemini-tutor/index.ts` with `supabase secrets set GEMINI_API_KEY=...` so no API key is ever exposed in GitHub Pages source.
- **Local testing**: Because `fetch('data/*.json')` requires HTTP (not `file://`), open via GitHub Pages or a local server (`python -m http.server 8000` or VS Code Live Server).

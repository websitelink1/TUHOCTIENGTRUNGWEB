# Hán Ngữ Studio — Tự Học Tiếng Trung HSK 0–3

Nền tảng tự học tiếng Trung hiện đại, **không cần bước build** (chạy trực tiếp trên GitHub Pages hoặc bất kỳ static server nào).

## Cấu trúc dự án

```
index.html                         # App shell gọn nhẹ (~10 KB)
css/styles.css                     # Design system sáng/tối + 7 chủ đề lễ hội + responsive mobile
js/
  app.js                           # Khởi tạo, tải JSON song song, định tuyến 8 màn hình
  store.js                         # Trạng thái, SM-2 SRS, chuỗi ngày, đồng hồ học, IndexedDB
  audio.js                         # Bộ phát âm đa tầng (MP3 → Gemini TTS → SpeechSynthesis → Fallback)
  cloud.js                         # Đồng bộ đám mây Supabase + hộp thoại đăng nhập/đăng ký
  themes.js                        # Tự động nhận diện ngày lễ & hiệu ứng nền nhẹ
  popover.js                       # Tách từ ví dụ, rê chuột/chạm tra nghĩa & lưu Từ lưu ngoài
  views/
    dashboard.js                   # Tổng quan, KPI, lịch điểm danh tháng & báo cáo chất lượng
    syllabus.js                    # Pinyin Lab + 18 bài giảng HSK 1–3 có hội thoại & mini-quiz
    vocab.js                       # Flashcard 3D SM-2 SRS, danh sách, trắc nghiệm, điền từ HSK
    listening.js                   # 300 bài nghe (MP3 Offline + TTS) & chép chính tả Pinyin
    speaking.js                    # 1.300 mẫu câu, Chat Pinyin & AI Gia sư Gemini
    exams.js                       # 150 đề thi HSK 1–3 bấm giờ & chấm điểm tự động
    errors.js                      # 24 bài sửa lỗi, sổ tay lỗi sai, 18 ngữ pháp & tài liệu
    settings.js                    # Tùy chọn giao diện, chẩn đoán âm thanh, Gemini & sao lưu JSON
data/                              # 13 tệp JSON được trình duyệt lưu cache riêng
audio/                             # l1.mp3–l12.mp3 (tách khỏi index.html)
scripts/
  audit_data.ps1                   # Kiểm tra tự động chất lượng dữ liệu & tham chiếu
  generate_audio_gemini.py         # Tạo file WAV/MP3 cho đủ 300 bài nghe bằng Gemini TTS
  enrich_vocab_gemini.py           # Nâng cấp 670 câu ví dụ mẫu thành câu tự nhiên bằng Gemini
supabase/
  schema_v2_auth.sql               # Lược đồ Supabase Auth + RLS bảo mật theo từng user
  functions/gemini-tutor/index.ts  # Edge Function bảo vệ GEMINI_API_KEY cho AI Tutor & TTS
```

## Chạy thử trên máy tính

Vì ứng dụng tải `data/*.json` bằng `fetch()`, hãy mở qua HTTP (không mở trực tiếp `file://`):

- **VS Code**: cài extension *Live Server* → chuột phải `index.html` → *Open with Live Server*.
- **Python**: `python -m http.server 8000` → mở `http://localhost:8000`.
- **Kiểm tra dữ liệu**:
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/audit_data.ps1
  ```

## Đưa lên GitHub Pages

Tải toàn bộ thư mục này (có thể bỏ `_backup/` nếu không cần) lên repository GitHub (`TUHOCTIENGTRUNGWEB`), bật **Settings → Pages → Branch: `main` / `(root)`**.

## Nâng cấp tùy chọn bằng Gemini API (Không lộ khóa trên web công khai)

1. **Tạo đủ 300 file audio nghe Offline**:
   ```bash
   pip install -U google-genai
   set GEMINI_API_KEY=your_key_here
   python scripts/generate_audio_gemini.py --limit 300
   ```
2. **Nâng cấp 670 ví dụ từ vựng mẫu → câu tự nhiên**:
   ```bash
   python scripts/enrich_vocab_gemini.py --batch-size 20 --max-batches 5
   ```
3. **Bật AI Gia sư trong web**: Deploy `supabase/functions/gemini-tutor/index.ts` với `supabase secrets set GEMINI_API_KEY=...`, sau đó dán URL Edge Function vào **Cài đặt → Cấu hình Gemini AI**.
4. **Bảo mật tài khoản**: Chạy `supabase/schema_v2_auth.sql` trong Supabase SQL Editor khi bạn sẵn sàng chuyển từ bảng `han_ngu_accounts` cũ sang Supabase Auth.

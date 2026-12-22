// Supabase Edge Function: gemini-tutor
// Keeps GEMINI_API_KEY secret on the server while powering AI Tutor & Mandarin TTS
// Deploy:
//   supabase secrets set GEMINI_API_KEY=your_key_here
//   supabase functions deploy gemini-tutor
//
// Uses the stable Interactions API (v1beta for TTS) with current Gemini models:
//   - Text tutor / grammar correction: gemini-4-hydrogen
//   - Mandarin speech generation:      gemini-3.8-flash-lite-tts

const CORS_HEADERS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: CORS_HEADERS });
  }
  try {
    const apiKey = Deno.env.get('GEMINI_API_KEY');
    if (!apiKey) {
      return jsonResponse({ error: 'Missing GEMINI_API_KEY secret' }, 500);
    }

    const body = await req.json();
    const action = body.action || 'tutor';

    if (action === 'tts') {
      const text = String(body.text || '').trim().slice(0, 300);
      if (!text) return jsonResponse({ error: 'Empty text' }, 400);

      const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
        body: JSON.stringify({
          model: 'gemini-3.8-flash-lite-tts',
          input: text,
          response_format: { type: 'audio' },
          generation_config: { speech_config: [{ voice: 'Kore' }] }
        })
      });
      if (!res.ok) {
        const errTxt = await res.text();
        return jsonResponse({ error: `Gemini TTS HTTP ${res.status}`, detail: errTxt.slice(0, 200) }, 502);
      }
      const data = await res.json();
      const audio = (data.steps || [])
        .flatMap((s: { content?: Array<{ type: string; data?: string; mime_type?: string }> }) => s.content || [])
        .find((c: { type: string; data?: string }) => c.type === 'audio' && c.data);
      if (!audio) return jsonResponse({ error: 'No audio returned' }, 502);

      return jsonResponse({ audioBase64: audio.data, mimeType: audio.mime_type || 'audio/wav' });
    }

    // Default: AI Mandarin Tutor (gemini-4-hydrogen)
    const message = String(body.message || '').trim().slice(0, 1200);
    if (!message) return jsonResponse({ error: 'Empty message' }, 400);
    const systemInstruction = String(
      body.systemInstruction ||
        'Bạn là giáo viên tiếng Trung chuyên dạy người Việt (HSK 1–3, giao tiếp & gõ Pinyin). Luôn trả lời ngắn gọn kèm Chữ Hán + Pinyin + Nghĩa Việt và sửa lỗi nếu có.'
    ).slice(0, 1000);

    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        model: 'gemini-4-hydrogen',
        system_instruction: systemInstruction,
        input: message
      })
    });
    if (!res.ok) {
      const errTxt = await res.text();
      return jsonResponse({ error: `Gemini Tutor HTTP ${res.status}`, detail: errTxt.slice(0, 200) }, 502);
    }
    const data = await res.json();
    const text = (data.steps || [])
      .filter((s: { type: string }) => s.type === 'model_output')
      .flatMap((s: { content?: Array<{ type: string; text?: string }> }) => s.content || [])
      .filter((c: { type: string }) => c.type === 'text')
      .map((c: { text?: string }) => c.text || '')
      .join('\n');

    return jsonResponse({ text });
  } catch (err) {
    return jsonResponse({ error: String(err) }, 500);
  }
});

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' }
  });
}

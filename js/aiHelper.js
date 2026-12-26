import { getMeta } from './store.js';

const AI_TIMEOUT_MS = 45000;

export function hasAiKey() {
  const meta = getMeta();
  return Boolean(String(meta?.aiApiKey || '').trim());
}

function findBalancedJsonSlice(str) {
  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch !== '{' && ch !== '[') continue;
    const stack = [ch === '{' ? '}' : ']'];
    let inStr = false;
    let esc = false;
    for (let j = i + 1; j < str.length; j++) {
      const c = str[j];
      if (inStr) {
        if (esc) {
          esc = false;
        } else if (c === '\\') {
          esc = true;
        } else if (c === '"') {
          inStr = false;
        }
        continue;
      }
      if (c === '"') {
        inStr = true;
      } else if (c === '{') {
        stack.push('}');
      } else if (c === '[') {
        stack.push(']');
      } else if (c === '}' || c === ']') {
        if (stack[stack.length - 1] !== c) break;
        stack.pop();
        if (stack.length === 0) {
          const candidate = str.slice(i, j + 1);
          try {
            return JSON.parse(candidate);
          } catch {
            break;
          }
        }
      }
    }
  }
  return undefined;
}

export function extractJsonBlock(text) {
  const trimmed = String(text || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const raw = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(raw);
  } catch {
    const parsed = findBalancedJsonSlice(raw) ?? (fenced ? findBalancedJsonSlice(trimmed) : undefined);
    if (parsed !== undefined) return parsed;
    throw new Error('Respon AI tidak berformat JSON yang valid.');
  }
}

export async function generateWithAi({ prompt, systemInstruction = '', expectJson = false }) {
  const meta = getMeta();
  const apiKey = String(meta?.aiApiKey || '').trim();
  const provider = meta?.aiProvider || 'gemini';

  if (!apiKey) {
    throw new Error('API Key AI belum diisi. Isi di menu Pengaturan atau gunakan Mode Template Pintar gratis.');
  }

  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), AI_TIMEOUT_MS) : null;

  let text = '';

  try {
    if (provider === 'gemini') {
      const url = 'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent';
      const body = {
        ...(systemInstruction
          ? { systemInstruction: { parts: [{ text: systemInstruction }] } }
          : {}),
        contents: [
          {
            role: 'user',
            parts: [{ text: prompt }]
          }
        ],
        generationConfig: {
          temperature: 0.7,
          ...(expectJson ? { responseMimeType: 'application/json' } : {})
        }
      };
      const resp = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-goog-api-key': apiKey
        },
        body: JSON.stringify(body),
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `Gagal memanggil Gemini API (HTTP ${resp.status}).`);
      }
      const data = await resp.json();
      text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';
    } else {
      const endpoint =
        provider === 'groq'
          ? 'https://api.groq.com/openai/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';
      const model = provider === 'groq' ? 'llama-3.3-70b-versatile' : 'gpt-4o-mini';

      const messages = [];
      if (systemInstruction) messages.push({ role: 'system', content: systemInstruction });
      messages.push({ role: 'user', content: prompt });

      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`
        },
        body: JSON.stringify({ model, messages, temperature: 0.7 }),
        ...(controller ? { signal: controller.signal } : {})
      });
      if (!resp.ok) {
        const errData = await resp.json().catch(() => ({}));
        throw new Error(errData?.error?.message || `Gagal memanggil ${provider.toUpperCase()} API (HTTP ${resp.status}).`);
      }
      const data = await resp.json();
      text = data?.choices?.[0]?.message?.content || '';
    }
  } catch (err) {
    if (err && err.name === 'AbortError') {
      throw new Error('Permintaan AI melampaui batas waktu (timeout). Silakan coba lagi.');
    }
    throw err;
  } finally {
    if (timer) clearTimeout(timer);
  }

  if (!text) {
    throw new Error('AI mengembalikan respon kosong.');
  }

  return expectJson ? extractJsonBlock(text) : text.trim();
}

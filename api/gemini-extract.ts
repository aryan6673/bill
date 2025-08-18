import { GoogleGenAI } from '@google/genai';

interface FinanceEntry {
  id?: string;
  description: string;
  amount: number;
  category: string;
  date: string;
  type: 'income' | 'expense';
}

interface ExtractedData {
  success: boolean;
  message: string;
  categories: string[];
  entries: FinanceEntry[];
  suggestions?: string[];
  rawText?: string;
}

const apiKey = process.env.GEMINI_API_KEY;

export default async function handler(req: any, res: any) {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }
  if (!apiKey) {
    res.status(500).json({ error: 'GEMINI_API_KEY not configured on server.' });
    return;
  }
  try {
    const { imageBase64, categories = [] } = req.body || {};
    if (!imageBase64) {
      res.status(400).json({ error: 'imageBase64 is required' });
      return;
    }
    const cleaned = imageBase64.replace(/^data:image\/[^;]+;base64,/, '');
    const genAI = new GoogleGenAI({ apiKey });
    const prompt = `You are a finance receipt extraction assistant.\n` +
      `Existing categories: ${categories.join(', ') || 'None'}.\n` +
      `Extract ALL line items. Respond ONLY with JSON, no markdown fences. Shape: {"success":boolean,"message":string,"categories":string[],"entries":[{"description":string,"amount":number,"category":string,"date":string,"type":"income"|"expense"}],"suggestions":string[],"rawText":string}.`;
    const result = await genAI.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [ { role: 'user', parts: [ { text: prompt }, { inlineData: { data: cleaned, mimeType: 'image/png' } } ] } ]
    });
    const raw = collectText(result);
    const jsonCandidate = sanitizeModelJson(raw);
    let parsed: ExtractedData | null = null;
    if (jsonCandidate) {
      try { parsed = JSON.parse(jsonCandidate); } catch { /* fallthrough */ }
    }
    if (!parsed) {
      res.status(500).json({ error: 'Model returned unparseable output', raw });
      return;
    }
    parsed.entries = (parsed.entries || []).map((e: any): FinanceEntry => ({
      description: (e.description || '').trim(),
      category: ((e.category || 'Uncategorized').trim()) || 'Uncategorized',
      type: e.type === 'income' ? 'income' : 'expense',
      amount: typeof e.amount === 'number' ? e.amount : Number(e.amount) || 0,
      date: (e.date || new Date().toISOString().slice(0, 10)).slice(0, 10)
    })).filter((e: FinanceEntry) => e.description && !isNaN(e.amount));
    parsed.categories = Array.from(new Set([...(parsed.categories || []), ...parsed.entries.map(e => e.category)]));
    res.status(200).json(parsed);
  } catch (err: any) {
    console.error('gemini-extract error', err);
    res.status(500).json({ error: err.message || 'Unexpected error' });
  }
}

function collectText(result: any): string {
  if (!result) return '';
  // Attempt direct .text()
  if (typeof result.text === 'function') {
    try { const t = result.text(); if (t) return t; } catch {}
  }
  // Traverse candidates structure
  const parts: string[] = [];
  const cands = (result.response && result.response.candidates) || result.candidates || [];
  for (const c of cands) {
    const cps = c.content?.parts || c.parts || [];
    for (const p of cps) {
      if (typeof p.text === 'string') parts.push(p.text);
    }
  }
  return parts.join('\n');
}

function sanitizeModelJson(raw: string): string | null {
  if (!raw) return null;
  const cleaned = raw.replace(/```(?:json)?/gi, '```') // normalize fences
    .replace(/```/g, '') // drop code fences
    .trim();
  // Find first { ... } block
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  return cleaned.slice(start, end + 1);
}

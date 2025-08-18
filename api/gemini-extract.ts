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
      `User already has categories: ${categories.join(', ') || 'None'}.\n` +
      `Return ONLY a JSON object with shape: { success: boolean, message: string, categories: string[], entries: FinanceEntry[], suggestions: string[], rawText: string }\n` +
      `FinanceEntry: { description: string, amount: number, category: string, date: string (YYYY-MM-DD), type: 'income' | 'expense' }.\n` +
      `Infer category; if unknown create a reasonable one. Ensure date is ISO (YYYY-MM-DD).\n` +
      `If total text contains no monetary data, return success=false and a helpful message.`;
    const result = await genAI.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [
        { role: 'user', parts: [ { text: prompt }, { inlineData: { data: cleaned, mimeType: 'image/png' } } ] }
      ]
    });
  // Align with usage in client geminiService where response.text returns JSON string
  // @ts-ignore library typings variance
  const text: string = typeof result.text === 'function' ? result.text() : (result as any).response?.text?.() || '';
    const jsonText = extractFirstJson(text);
    let parsed: ExtractedData;
    try {
      parsed = JSON.parse(jsonText);
    } catch (e) {
      throw new Error('Failed to parse JSON from model response');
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

function extractFirstJson(text: string): string {
  const start = text.indexOf('{');
  const end = text.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) {
    throw new Error('No JSON object found in model response');
  }
  return text.slice(start, end + 1);
}

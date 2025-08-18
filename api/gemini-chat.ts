import { GoogleGenAI } from '@google/genai';

interface FinanceEntry {
  description: string;
  amount: number;
  category: string;
  date: string;
  type: 'income' | 'expense';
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
    const { question, data } = req.body || {} as { question: string; data: FinanceEntry[] };
    if (!question || !Array.isArray(data)) {
      res.status(400).json({ error: 'question and data[] required' });
      return;
    }
  const genAI = new GoogleGenAI({ apiKey });
    const summarized = summarizeEntries(data);
    const prompt = `You are a helpful finance assistant.\n` +
      `User question: "${question}"\n` +
      `Data summary (totals): ${JSON.stringify(summarized.totals)}\n` +
      `Entries (JSON): ${JSON.stringify(data.slice(0, 200))}\n` +
      `Answer clearly. If the question cannot be answered from the data, say so explicitly.`;
    const result = await genAI.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: [ { role: 'user', parts: [ { text: prompt } ] } ]
    });
    const answer = collectText(result).trim();
    res.status(200).json({ answer: answer || 'No answer generated.' });
  } catch (err: any) {
    console.error('gemini-chat error', err);
    res.status(500).json({ error: err.message || 'Unexpected error' });
  }
}

function summarizeEntries(entries: FinanceEntry[]) {
  const totals: Record<string, { income: number; expense: number }> = {};
  for (const e of entries) {
    if (!totals[e.category]) totals[e.category] = { income: 0, expense: 0 };
    totals[e.category][e.type] += e.amount;
  }
  return { totals };
}

function collectText(result: any): string {
  if (!result) return '';
  if (typeof result.text === 'function') {
    try { const t = result.text(); if (t) return t; } catch {}
  }
  const parts: string[] = [];
  const cands = (result.response && result.response.candidates) || result.candidates || [];
  for (const c of cands) {
    const cps = c.content?.parts || c.parts || [];
    for (const p of cps) if (typeof p.text === 'string') parts.push(p.text);
  }
  return parts.join('\n');
}

import { GoogleGenAI, Type } from '@google/genai';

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

// Source for API key: normal env var or vercel runtime config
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
    try {
      const cleaned = imageBase64.replace(/^data:image\/[^;]+;base64,/, '');
      const genAI = new GoogleGenAI({ apiKey });
      
      // Define schema to force consistent JSON output
      const schema = {
        type: Type.OBJECT,
        properties: {
          success: { type: Type.BOOLEAN },
          message: { type: Type.STRING },
          categories: {
            type: Type.ARRAY,
            items: { type: Type.STRING }
          },
          entries: {
            type: Type.ARRAY,
            description: "All line items from the receipt",
            items: {
              type: Type.OBJECT,
              properties: {
                description: { type: Type.STRING },
                amount: { type: Type.NUMBER },
                category: { type: Type.STRING },
                date: { type: Type.STRING },
                type: { type: Type.STRING }
              }
            }
          }
        }
      };
      
      const prompt = `You are a finance receipt extraction assistant. Analyze this receipt image.
User already has categories: ${categories.join(', ') || 'None'}.
Extract EVERY line item purchase. Generate JSON with this structure:
{
  "success": true,
  "message": "Successfully extracted N items",
  "categories": ["category1", "category2"], // All categories used or suggested 
  "entries": [
    {
      "description": "Item description",
      "amount": 123.45, // numeric value only
      "category": "Most appropriate category",
      "date": "YYYY-MM-DD", // Receipt date, same for all entries
      "type": "expense" // Always "expense" for purchases
    },
    // more entries...
  ]
}`;

      const result = await genAI.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: { 
          parts: [
            { text: prompt },
            { inlineData: { data: cleaned, mimeType: 'image/png' } }
          ]
        },
        config: {
          responseMimeType: "application/json",
          responseSchema: schema,
        }
      });
      
      // Attempt to get response as structured JSON
      let parsed: any = null;
      let raw = '';
      
      try {
        raw = collectText(result);
        if (raw) {
          parsed = JSON.parse(raw);
        }
      } catch (e) {
        console.error("Parse error:", e);
        try {
          const cleaned = sanitizeModelJson(raw);
          if (cleaned) parsed = JSON.parse(cleaned);
        } catch (e2) {
          console.error("Second parse error:", e2);
        }
      }
      
      if (!parsed || !Array.isArray(parsed.entries)) {
        const fallbackResult = {
          success: false,
          message: "Failed to extract structured data",
          categories: categories,
          entries: []
        };
        res.status(200).json(fallbackResult); // Send valid but empty structure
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
      // Always return valid but empty JSON structure
      res.status(200).json({
        success: false,
        message: err.message || "Unexpected error during extraction",
        categories: categories || [],
        entries: []
      });
    }
  } catch (err: any) {
    console.error('gemini-extract error', err);
    // Outer catch - only used for truly unexpected errors
    res.status(500).json({ 
      error: err.message || 'Unexpected error',
      success: false,
      categories: [],
      entries: []
    });
  }
}

function collectText(result: any): string {
  if (!result) return '';
  try {
    // Try multiple paths to get response text
    if (typeof result.text === 'function') {
      try { const t = result.text(); if (t) return t; } catch {}
    }
    if (typeof result.text === 'string') return result.text;
    
    // Text might be in candidates/parts structure
    const parts: string[] = [];
    const cands = (result.response && result.response.candidates) || result.candidates || [];
    for (const c of cands) {
      const cps = c.content?.parts || c.parts || [];
      for (const p of cps) if (typeof p.text === 'string') parts.push(p.text);
    }
    return parts.join('\n');
  } catch (e) {
    console.error("Error extracting text from result:", e);
    return JSON.stringify(result) || '';
  }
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

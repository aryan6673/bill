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
          vendor: { 
            type: Type.STRING,
            description: "The name of the store or business from the receipt"
          },
          date: {
            type: Type.STRING,
            description: "The date on the receipt in YYYY-MM-DD format"
          },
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
      
      const prompt = `EXTRACT RECEIPT DETAILS from this image.

Your job is to extract:
1. STORE/VENDOR NAME (very important!)
2. Receipt date
3. All individual purchase items with costs

This is for a financial tracking app, so accuracy is critical.
User already has categories: ${categories.join(', ') || 'None'}.

FORMAT YOUR RESPONSE AS JSON ONLY with this structure:
{
  "success": true,
  "message": "Extracted X items from receipt",
  "vendor": "STORE NAME", 
  "date": "YYYY-MM-DD",
  "entries": [
    {
      "description": "Brief item description",
      "amount": 99.99, 
      "category": "Best category match",
      "date": "YYYY-MM-DD",
      "type": "expense"
    },
    {
      "description": "Second item",
      "amount": 10.99,
      "category": "Category2",
      "date": "YYYY-MM-DD",
      "type": "expense"
    }
  ],
  "categories": ["All", "Used", "Categories"]
}`;

      // First try schema enforcement approach
      let result;
      try {
        result = await genAI.models.generateContent({
          model: 'gemini-2.5-flash', 
          contents: { 
            parts: [
              { text: prompt },
              { inlineData: { data: cleaned, mimeType: 'image/jpeg' } }
            ]
          },
          config: {
            responseMimeType: "application/json",
            responseSchema: schema,
          }
        });
      } catch (err) {
        console.log("Schema-based call failed, trying plain text mode", err);
        // If schema enforcement fails, try plain text mode as fallback
        result = await genAI.models.generateContent({
          model: 'gemini-2.5-flash',
          contents: { 
            parts: [
              { text: prompt + "\n\nIMPORTANT: RESPOND WITH JSON ONLY." },
              { inlineData: { data: cleaned, mimeType: 'image/jpeg' } }
            ]
          }
        });
      }
      
      // Attempt to get response as structured JSON
      let parsed: any = null;
      let raw = '';
      
    try {
      raw = collectText(result);
      console.log("Raw collected text:", raw.substring(0, 200) + "...");
      if (raw) {
        try {
          parsed = JSON.parse(raw);
        } catch (parseError) {
          console.error("Direct parse failed:", parseError);
          
          // Try to find and extract JSON
          const cleaned = sanitizeModelJson(raw);
          if (cleaned) {
            console.log("Cleaned JSON:", cleaned.substring(0, 200) + "...");
            parsed = JSON.parse(cleaned);
          } else {
            console.error("No valid JSON found in response");
            // Create simple response with diagnostic info
            parsed = { 
              success: false, 
              message: "Could not parse response as JSON", 
              entries: [],
              raw: raw.substring(0, 500) + "..."
            };
          }
        }
      }
    } catch (e) {
      console.error("Text extraction/parse error:", e);
      parsed = { 
        success: false, 
        message: "Error processing model response: " + e.message,
        entries: []
      };
    }      console.log("Raw response from model:", raw);
      
      if (!parsed) {
        console.error("JSON parse failed completely");
        const fallbackResult = {
          success: false,
          message: "Failed to parse model response as JSON",
          categories: categories,
          entries: []
        };
        res.status(200).json(fallbackResult);
        return;
      }
      
      console.log("Parsed response structure:", JSON.stringify(parsed));
      
      if (!Array.isArray(parsed.entries) || parsed.entries.length === 0) {
        console.error("No entries array or empty entries:", parsed);
        // Try to recover useful data from common alternate shapes
        let recoveredEntries = [];
        
        // Ensure vendor is captured
        const vendor = parsed.vendor || parsed.storeName || parsed.store || parsed.business || '';
        if (vendor && !parsed.vendor) {
          parsed.vendor = vendor;
        }
        
        // Try items array (older format)
        if (Array.isArray(parsed.items)) {
          recoveredEntries = parsed.items.map((item: any) => ({
            description: item.itemDescription || item.description || 'Unknown item',
            amount: typeof item.totalPrice === 'number' ? item.totalPrice : 0,
            category: item.categorySuggestion || item.category || 'Uncategorized',
            date: parsed.date || new Date().toISOString().slice(0,10),
            type: 'expense'
          }));
        }
        
        if (recoveredEntries.length > 0) {
          parsed.entries = recoveredEntries;
          parsed.success = true;
          parsed.message = `Recovered ${recoveredEntries.length} entries from alternate format`;
        } else {
          // No items found in any format
          res.status(200).json({
            success: false,
            message: "No entries found in model response. Try another receipt image.",
            categories: categories,
            entries: [],
            debug: { parsedKeys: Object.keys(parsed) }
          });
          return;
        }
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

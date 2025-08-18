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
      
      const prompt = `EXTRACT ALL FINANCIAL DETAILS from this receipt image.

Your job is to extract the following information with perfect accuracy:
1. STORE/VENDOR NAME: The name of the business (e.g., "Walmart", "Starbucks"). This is the top priority.
2. DATE: The date of the transaction in YYYY-MM-DD format.
3. LINE ITEMS: Every single item purchased. For each item, provide:
    - 'description': The name of the item.
    - 'amount': The total price for that item.
    - 'category': A suggested category. Use one from this list if possible: ${categories.join(', ') || 'None'}.
    - 'date': The transaction date, repeated for each item.
    - 'type': Should always be 'expense'.

This is for a financial tracking app. Respond ONLY with a JSON object that follows the schema. Ensure the 'vendor' field is present and not empty. The 'entries' array must contain all items from the receipt.`;

      // First try schema enforcement approach
      let result;
      try {
        result = await genAI.models.generateContent({
          model: 'gemini-1.5-flash', 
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
          model: 'gemini-1.5-flash',
          contents: { 
            parts: [
              { text: prompt + "\n\nIMPORTANT: RESPOND WITH JSON ONLY. INCLUDE VENDOR NAME AND ALL LINE ITEMS." },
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
          const cleanedJson = sanitizeModelJson(raw);
          if (cleanedJson) {
            console.log("Cleaned JSON:", cleanedJson.substring(0, 200) + "...");
            parsed = JSON.parse(cleanedJson);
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
    } catch (e: any) {
      console.error("Text extraction/parse error:", e);
      parsed = { 
        success: false, 
        message: "Error processing model response: " + e.message,
        entries: []
      };
    }
      
      if (!parsed) {
        console.error("JSON parse failed completely");
        const fallbackResult = {
          success: false,
          message: "Failed to parse model response as JSON",
          categories: categories,
          entries: [],
          vendor: "Unknown Vendor" // Add explicit default vendor
        };
        res.status(200).json(fallbackResult);
        return;
      }
      
      console.log("Parsed response structure:", JSON.stringify(parsed, null, 2));
      
      // Log the raw response for debugging intermittent issues
      console.log("Full raw response from Gemini:", raw);

      // Explicitly ensure vendor is present
      if (!parsed.vendor || typeof parsed.vendor !== 'string' || parsed.vendor.trim() === '') {
        // Try to recover vendor from multiple possible fields
        parsed.vendor = parsed.storeName || parsed.merchantName || parsed.store || parsed.business || parsed.shop || "Unknown Vendor";
        console.log("Recovered vendor name:", parsed.vendor);
      }
      
      // If entries are missing, try to recover from 'items'
      if (!Array.isArray(parsed.entries) || parsed.entries.length === 0) {
        console.warn("Entries array is missing or empty. Attempting to recover from 'items' array.");
        if (Array.isArray(parsed.items) && parsed.items.length > 0) {
            parsed.entries = parsed.items.map((item: any) => ({
                description: item.itemDescription || item.description || 'Unknown item',
                amount: typeof item.totalPrice === 'number' ? item.totalPrice : (typeof item.amount === 'number' ? item.amount : 0),
                category: item.categorySuggestion || item.category || 'Uncategorized',
                date: parsed.date || new Date().toISOString().slice(0,10),
                type: 'expense'
            }));
            parsed.message = `Recovered ${parsed.entries.length} entries from 'items' array.`;
            console.log(`Successfully recovered ${parsed.entries.length} items.`);
        }
      }

      if (!Array.isArray(parsed.entries) || parsed.entries.length === 0) {
        console.error("No line items found after all recovery attempts.");
        res.status(200).json({
          success: false,
          message: "No line items found in the extracted result. The image might be unclear or the receipt format is not supported. Please try a different image.",
          vendor: parsed.vendor || "Unknown Vendor",
          entries: [],
          categories: categories,
          debug: { parsedKeys: Object.keys(parsed), rawResponse: raw.substring(0, 500) }
        });
        return;
      }

    parsed.entries = (parsed.entries || []).map((e: any): FinanceEntry => ({
      description: (e.description || '').trim(),
      category: ((e.category || 'Uncategorized').trim()) || 'Uncategorized',
      type: e.type === 'income' ? 'income' : 'expense',
      amount: typeof e.amount === 'number' ? e.amount : Number(e.amount) || 0,
      date: (e.date || parsed.date || new Date().toISOString().slice(0, 10)).slice(0, 10)
    })).filter((e: FinanceEntry) => e.description && !isNaN(e.amount) && e.amount > 0);
    
    parsed.categories = Array.from(new Set([...(parsed.categories || []), ...parsed.entries.map(e => e.category)]));
    
    // Final check to ensure vendor is set
    if (!parsed.vendor) {
      parsed.vendor = "Unknown Vendor";
    }
    
    res.status(200).json(parsed);
    } catch (err: any) {
      console.error('gemini-extract error', err);
      // Always return valid but empty JSON structure
      res.status(200).json({
        success: false,
        message: err.message || "Unexpected error during extraction",
        categories: categories || [],
        entries: [],
        vendor: "Error Processing Receipt" // Add default vendor on error
      });
    }
  } catch (err: any) {
    console.error('gemini-extract error', err);
    // Outer catch - only used for truly unexpected errors
    res.status(500).json({ 
      error: err.message || 'Unexpected error',
      success: false,
      categories: [],
      entries: [],
      vendor: "Server Error" // Add default vendor on server error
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
  const cleaned = raw.replace(/```(?:json)?/gi, '') // normalize and remove fences
    .trim();
  // Find first { ... } block
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  return cleaned.slice(start, end + 1);
}

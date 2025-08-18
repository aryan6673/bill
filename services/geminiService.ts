import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { ExtractedData, FinanceEntry } from "../types";

// Try multiple locations for the key (supports Vercel env + Vite prefix)
// Only allow a client key when explicitly provided with VITE_ prefix (development convenience).
// Non‑prefixed GEMINI_API_KEY should remain server-only and is NOT read here to avoid leaking it.
const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

// Lazily create client only if key exists (i.e. in local dev where you deliberately expose it)
// In production you should omit VITE_GEMINI_API_KEY and instead rely on the serverless proxy endpoints.
const ai = API_KEY ? new GoogleGenAI({ apiKey: API_KEY }) : null;

const usingServerProxy = !API_KEY; // when no client key, we'll call our backend endpoints

export const extractFinanceDataFromImage = async (base64Image: string, existingCategories: string[]): Promise<ExtractedData> => {
    if (usingServerProxy) {
        try {
            const res = await fetch('/api/gemini-extract', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ imageBase64: base64Image, categories: existingCategories })
            });
            if (!res.ok) {
                const text = await res.text();
                if (res.status === 404) {
                    throw new Error("/api/gemini-extract not found. In local dev Vite does not serve serverless functions. Either run `vercel dev` OR add VITE_GEMINI_API_KEY in .env.local and restart.");
                }
                throw new Error(`Gemini extract failed (${res.status}): ${text}`);
            }
            const data = await res.json();
            return data as ExtractedData;
        } catch (e:any) {
            console.warn('[Gemini extract] proxy fallback error', e);
            throw e;
        }
    }
    if (!ai) {
        throw new Error("Gemini client not initialized.");
    }
    
    const schema = {
        type: Type.OBJECT,
        properties: {
            vendor: {
                type: Type.STRING,
                description: "The name of the store, vendor, or seller."
            },
            date: {
                type: Type.STRING,
                description: "The date of the transaction in YYYY-MM-DD format. Infer if necessary."
            },
            items: {
                type: Type.ARRAY,
                description: "An array of all items purchased.",
                items: {
                    type: Type.OBJECT,
                    properties: {
                        itemDescription: {
                            type: Type.STRING,
                            description: "The name or description of the item."
                        },
                        quantity: {
                            type: Type.NUMBER,
                            description: "The quantity of the item purchased."
                        },
                        unitPrice: {
                            type: Type.NUMBER,
                            description: "The price of a single unit of the item."
                        },
                        totalPrice: {
                            type: Type.NUMBER,
                            description: "The total price for the item (quantity * unit price)."
                        },
                        categorySuggestion: {
                            type: Type.STRING,
                            description: `Suggest a category for this item. Choose from this list if one fits: [${existingCategories.join(', ')}]. If not, create a new, concise category.`
                        }
                    },
                    required: ["itemDescription", "quantity", "unitPrice", "totalPrice", "categorySuggestion"]
                }
            },
        },
        required: ["vendor", "date", "items"]
    };

    const imagePart = {
        inlineData: {
            mimeType: 'image/jpeg',
            data: base64Image,
        },
    };

    const textPart = {
        text: `Analyze the provided image of a receipt or bill. Extract the vendor's name, the transaction date, and ALL line items (not just the first). For each item, identify its description, quantity, unit price, total price, and a suitable category. There may be multiple items per bill—extract every item as a separate entry in the items array. Use an existing category from the provided list in the schema description if possible, otherwise suggest a new one. Format the output as a JSON object that strictly follows the provided schema. Do not omit any items. If you are unsure about a value, make your best guess based on the receipt.`,
    };

    try {
    const response: GenerateContentResponse = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: { parts: [textPart, imagePart] },
            config: {
                responseMimeType: "application/json",
                responseSchema: schema,
            },
        });
        
        const jsonText = response.text.trim();
        const parsedData = JSON.parse(jsonText);

        if (!parsedData.vendor || !parsedData.date || !Array.isArray(parsedData.items)) {
            throw new Error("Extracted data is missing required fields.");
        }
        
        return parsedData as ExtractedData;

    } catch (error) {
        console.error("Error extracting data from Gemini API:", error);
        let errorMessage = "Failed to extract data from image. The API returned an error.";
        if (error instanceof Error) {
            errorMessage = error.message;
        }
        throw new Error(errorMessage);
    }
};

export const answerFromData = async (question: string, data: FinanceEntry[]): Promise<string> => {
    
    if (data.length === 0) {
        return "There is no data to analyze. Please upload some bills first.";
    }

    if (usingServerProxy) {
        try {
            const res = await fetch('/api/gemini-chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question, data })
            });
            if (!res.ok) {
                const text = await res.text();
                if (res.status === 404) {
                    return "AI chat endpoint /api/gemini-chat not found. For local dev either run `vercel dev` for serverless routes or temporarily add VITE_GEMINI_API_KEY in .env.local and restart.";
                }
                return `AI service error (${res.status}): ${text}`;
            }
            const out = await res.json();
            return out.answer ?? 'No answer returned.';
        } catch (e:any) {
            return `AI chat network error: ${e.message || e}`;
        }
    }
    if (!ai) {
        return "AI not configured.";
    }

    const systemInstruction = `You are a helpful financial assistant for KVS Chhawla. Your task is to answer questions based *only* on the financial data provided in JSON format. Be concise and accurate. If you need to perform calculations like sums or averages, do so and present the result clearly. Do not make up information or answer questions outside the scope of the provided data. The data represents financial transactions.`;

    const contents = `Here is the financial data in JSON format: \n ${JSON.stringify(data, null, 2)} \n\n Based on this data, please answer the following question: "${question}"`;

    try {
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: contents,
            config: {
                systemInstruction: systemInstruction,
            }
        });

        return response.text;
    } catch(error) {
        console.error("Error with chat API:", error);
        throw new Error("The AI assistant could not be reached.");
    }
}

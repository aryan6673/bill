import { GoogleGenAI, Type, GenerateContentResponse } from "@google/genai";
import { ExtractedData, FinanceEntry } from "../types";

const API_KEY = import.meta.env.VITE_GEMINI_API_KEY;

if (!API_KEY) {
    throw new Error("VITE_GEMINI_API_KEY environment variable not set.");
}

const ai = new GoogleGenAI({ apiKey: API_KEY });

export const extractFinanceDataFromImage = async (base64Image: string, existingCategories: string[]): Promise<ExtractedData> => {
    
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

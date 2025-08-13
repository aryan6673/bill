export interface FinanceEntry {
  id: string;
  date: string;
  vendor: string;
  item: string;
  quantity: number;
  unitPrice: number;
  totalPrice: number;
  category: string;
}

export interface ExtractedData {
    vendor: string;
    date: string;
    items: {
        itemDescription: string;
        quantity: number;
        unitPrice: number;
        totalPrice: number;
        categorySuggestion: string;
    }[];
}

export interface ChatMessage {
  role: 'user' | 'model';
  text: string;
}


import { FinanceEntry } from '../types';

declare var XLSX: any;

interface ParsedExcelData {
    financeData: FinanceEntry[];
    categories: string[];
}

export const parseExcelFile = (file: File): Promise<ParsedExcelData> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            try {
                const data = e.target?.result;
                const workbook = XLSX.read(data, { type: 'array', cellDates: true });

                let financeData: FinanceEntry[] = [];
                if (workbook.SheetNames.includes('FinanceData')) {
                    const dataWorksheet = workbook.Sheets['FinanceData'];
                    const financeDataJSON = XLSX.utils.sheet_to_json(dataWorksheet);
                    financeData = financeDataJSON.map((row: any, index: number) => ({
                        id: `${Date.now()}-${index}`,
                        date: row['Date'] instanceof Date ? row['Date'].toISOString().split('T')[0] : (row['Date'] || 'N/A'),
                        vendor: row['Vendor'] || 'N/A',
                        item: row['Item'] || 'N/A',
                        quantity: Number(row['Quantity']) || 0,
                        unitPrice: Number(row['Unit Price']) || 0,
                        totalPrice: Number(row['Total Price']) || 0,
                        category: row['Category'] || 'Uncategorized',
                    }));
                }

                let categories = ['Uncategorized'];
                if (workbook.SheetNames.includes('Categories')) {
                    const categoriesWorksheet = workbook.Sheets['Categories'];
                    const categoriesJSON = XLSX.utils.sheet_to_json(categoriesWorksheet);
                    const loadedCategories = categoriesJSON.map((row: any) => row.Category).filter(Boolean);
                    if (loadedCategories.length > 0) {
                        categories = [...new Set(['Uncategorized', ...loadedCategories])];
                    }
                }

                resolve({ financeData, categories });

            } catch (error) {
                console.error("Error parsing Excel file:", error);
                reject(new Error("Could not parse the Excel file. Please ensure it's a valid format with 'FinanceData' and 'Categories' sheets."));
            }
        };
        reader.onerror = (error) => reject(error);
        reader.readAsArrayBuffer(file);
    });
};

const sanitizeSheetName = (name: string): string => {
    // Replace invalid characters and truncate to Excel's 31-character limit
    const sanitized = name.replace(/[\\/*?[\]:]/g, '');
    return sanitized.substring(0, 31);
};


export const downloadAsExcel = (data: FinanceEntry[], categories: string[]) => {
    if (data.length === 0) return;

    const workbook = XLSX.utils.book_new();
    const usedSheetNames = new Map<string, string>(); // Maps original category to a unique, sanitized sheet name

    // 1. Group data by category
    const groupedData = data.reduce((acc, entry) => {
        const cat = entry.category || 'Uncategorized';
        if (!acc[cat]) {
            acc[cat] = [];
        }
        acc[cat].push(entry);
        return acc;
    }, {} as Record<string, FinanceEntry[]>);

    // 2. Create the Index/Summary Sheet with hyperlinks
    const indexSheetData: any[][] = [['S.No.', 'Category', 'Total Items', 'Total Spend']];
    const sortedCategories = Object.keys(groupedData).sort();

    sortedCategories.forEach((category, index) => {
        const entries = groupedData[category];
        const totalSpend = entries.reduce((sum, item) => sum + item.totalPrice, 0);
        indexSheetData.push([
            index + 1,
            category,
            entries.length,
            { v: totalSpend, t: 'n', z: '#,##0.00' } // Value, Type: Number, Format
        ]);
    });
    
    const indexWorksheet = XLSX.utils.aoa_to_sheet(indexSheetData);

    // Add hyperlinks from the index sheet to individual category sheets
    sortedCategories.forEach((category, i) => {
        let baseName = sanitizeSheetName(category);
        let uniqueName = baseName;
        let counter = 1;
        // Ensure the sanitized sheet name is unique
        while (Array.from(usedSheetNames.values()).includes(uniqueName)) {
            const suffix = ` (${counter})`;
            uniqueName = baseName.substring(0, 31 - suffix.length) + suffix;
            counter++;
        }
        usedSheetNames.set(category, uniqueName);

        const cellAddress = `B${i + 2}`; // Link from the Category name in Column B
        if (indexWorksheet[cellAddress]) {
            // The '#' creates an internal workbook link. This was the fix.
            indexWorksheet[cellAddress].l = { Target: `#\'${uniqueName}\'!A1`, Tooltip: `Go to the "${category}" sheet` };
        }
    });

    indexWorksheet['!cols'] = [{ wch: 5 }, { wch: 30 }, { wch: 15 }, { wch: 20 }]; // Set column widths
    XLSX.utils.book_append_sheet(workbook, indexWorksheet, 'Index');


    // 3. Create a separate sheet for each category
    sortedCategories.forEach(category => {
        const sheetName = usedSheetNames.get(category)!;
        const sheetData = groupedData[category].map(entry => ({
            'Date': entry.date,
            'Vendor': entry.vendor,
            'Item': entry.item,
            'Quantity': entry.quantity,
            'Unit Price': entry.unitPrice,
            'Total Price': entry.totalPrice,
        }));
        const categoryWorksheet = XLSX.utils.json_to_sheet(sheetData);
        categoryWorksheet['!cols'] = [{ wch: 12 }, { wch: 25 }, { wch: 35 }, { wch: 10 }, { wch: 15 }, { wch: 15 }];
        XLSX.utils.book_append_sheet(workbook, categoryWorksheet, sheetName);
    });

    // 4. Add the original 'FinanceData' sheet for full data view and re-import compatibility
    const allTransactionsData = data.map(entry => ({
        'Date': entry.date,
        'Vendor': entry.vendor,
        'Item': entry.item,
        'Quantity': entry.quantity,
        'Unit Price': entry.unitPrice,
        'Total Price': entry.totalPrice,
        'Category': entry.category,
    }));
    const allTransactionsWorksheet = XLSX.utils.json_to_sheet(allTransactionsData);
    XLSX.utils.book_append_sheet(workbook, allTransactionsWorksheet, 'FinanceData');

    // 5. Add the 'Categories' sheet for re-import compatibility
    const categoriesData = categories.map(cat => ({ 'Category': cat }));
    const categoriesWorksheet = XLSX.utils.json_to_sheet(categoriesData);
    XLSX.utils.book_append_sheet(workbook, categoriesWorksheet, 'Categories');

    // 6. Trigger the download
    XLSX.writeFile(workbook, 'KVS_Finance_Report.xlsx');
};

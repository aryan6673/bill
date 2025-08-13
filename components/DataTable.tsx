import React from 'react';
import { FinanceEntry } from '../types';
import { DownloadIcon } from './icons';
import { downloadAsExcel } from '../utils/excelUtils';

interface DataTableProps {
    data: FinanceEntry[];
    categories: string[];
}

const DataTable: React.FC<DataTableProps> = ({ data, categories }) => {

    const handleDownload = () => {
        downloadAsExcel(data, categories);
    };

    return (
        <div className="bg-white p-6 rounded-xl shadow-lg w-full mt-8 lg:mt-0 h-full flex flex-col">
            <div className="flex justify-between items-center mb-4 flex-shrink-0">
                <h2 className="text-xl font-semibold text-brand-blue select-none">Extracted Data</h2>
                <button
                    onClick={handleDownload}
                    disabled={data.length === 0}
                    className="flex items-center bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg shadow-md transition-all disabled:bg-slate-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                >
                    <DownloadIcon />
                    <span>Download Excel</span>
                </button>
            </div>
            <div className="overflow-auto flex-grow">
                <table className="w-full text-sm text-left text-gray-500">
                    <thead className="text-xs text-gray-700 uppercase bg-gray-100 sticky top-0 z-10">
                        <tr>
                            <th scope="col" className="px-6 py-3 select-none">Date</th>
                            <th scope="col" className="px-6 py-3 select-none">Vendor</th>
                            <th scope="col" className="px-6 py-3 select-none">Item</th>
                            <th scope="col" className="px-6 py-3 select-none">Category</th>
                            <th scope="col" className="px-6 py-3 text-right select-none">Qty</th>
                            <th scope="col" className="px-6 py-3 text-right select-none">Unit Price</th>
                            <th scope="col" className="px-6 py-3 text-right select-none">Total Price</th>
                        </tr>
                    </thead>
                    <tbody>
                        {data.length > 0 ? (
                            data.map((entry) => (
                                <tr key={entry.id} className="bg-white border-b hover:bg-gray-50">
                                    <td className="px-6 py-4 whitespace-nowrap">{entry.date}</td>
                                    <td className="px-6 py-4 font-medium text-gray-900 truncate max-w-xs">{entry.vendor}</td>
                                    <td className="px-6 py-4 truncate max-w-xs">{entry.item}</td>
                                    <td className="px-6 py-4">
                                        <span className="px-2 py-1 bg-sky-100 text-sky-800 rounded-full text-xs font-medium whitespace-nowrap">{entry.category}</span>
                                    </td>
                                    <td className="px-6 py-4 text-right">{entry.quantity}</td>
                                    <td className="px-6 py-4 text-right">{entry.unitPrice.toFixed(2)}</td>
                                    <td className="px-6 py-4 text-right font-semibold">{entry.totalPrice.toFixed(2)}</td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={7} className="text-center py-10 text-gray-400">
                                    <p className="font-semibold select-none">Your data table is empty.</p>
                                    <p className="text-sm mt-1 select-none">Upload an image or load an Excel file to begin.</p>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default DataTable;
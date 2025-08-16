import React, { useState, useMemo } from 'react';
import { FinanceEntry } from '../types';
import { DownloadIcon, DotsVerticalIcon } from './icons';
import { downloadAsExcel } from '../utils/excelUtils';

interface DataTableProps {
    data: FinanceEntry[];
    categories: string[];
    onUpdate: (entry: FinanceEntry) => void;
    onDelete: (id: string) => void;
    onEdit: (entry: FinanceEntry) => void;
}

const DataTable: React.FC<DataTableProps> = ({ data, categories, onUpdate, onDelete, onEdit }) => {
    const [search, setSearch] = useState('');

    const handleDownload = () => {
        downloadAsExcel(data, categories);
    };

    const filtered = useMemo(() => {
        if (!search.trim()) return data;
        const q = search.toLowerCase();
        return data.filter(d => [d.date, d.vendor, d.item, d.category].some(f => f.toLowerCase().includes(q)));
    }, [data, search]);

    return (
        <div className="panel w-full flex flex-col h-full min-h-0 p-0 overflow-hidden">
            <div className="flex flex-col gap-3 mb-4 flex-shrink-0">
                <div className="flex justify-between items-center gap-4 px-6 pt-6">
                    <h2 className="text-xl font-semibold text-brand-blue select-none">Extracted Data</h2>
                    <button
                        onClick={handleDownload}
                        disabled={data.length === 0}
                        className="flex items-center bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2 px-4 rounded-lg shadow-md transition-all disabled:bg-slate-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500"
                    >
                        <DownloadIcon />
                        <span>Download</span>
                    </button>
                </div>
                <div className="flex items-center px-6">
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search date, vendor, item, category..."
                        className="w-full border border-slate-300 rounded-lg py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent bg-white text-slate-800 placeholder:text-slate-400"
                    />
                </div>
            </div>
            <div className="overflow-auto flex-grow min-h-0 px-6 pb-6 custom-scroll">
                <table className="w-full text-sm text-left text-slate-600">
                    <thead className="text-xs uppercase bg-gray-100 backdrop-blur sticky top-0 z-10 text-slate-700">
                        <tr>
                            <th scope="col" className="px-4 py-3 select-none font-medium">Date</th>
                            <th scope="col" className="px-4 py-3 select-none font-medium">Vendor</th>
                            <th scope="col" className="px-4 py-3 select-none font-medium">Item</th>
                            <th scope="col" className="px-4 py-3 select-none font-medium">Category</th>
                            <th scope="col" className="px-4 py-3 text-right select-none font-medium">Qty</th>
                            <th scope="col" className="px-4 py-3 text-right select-none font-medium">Unit Price</th>
                            <th scope="col" className="px-4 py-3 text-right select-none font-medium">Total Price</th>
                            <th scope="col" className="px-2 py-3 text-right select-none font-medium">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length > 0 ? (
                            filtered.map((entry) => (
                                <tr key={entry.id} className="bg-white border-b border-slate-100 hover:bg-slate-50">
                                    <td className="px-4 py-2 whitespace-nowrap text-slate-700">{entry.date}</td>
                                    <td className="px-4 py-2 font-medium text-slate-900 max-w-xs"><span className="truncate block">{entry.vendor}</span></td>
                                    <td className="px-4 py-2 max-w-xs text-slate-700"><span className="truncate block">{entry.item}</span></td>
                                    <td className="px-4 py-2"><span className="px-2 py-1 bg-sky-100 text-sky-800 rounded-full text-[11px] font-medium whitespace-nowrap">{entry.category}</span></td>
                                    <td className="px-4 py-2 text-right tabular-nums">{entry.quantity}</td>
                                    <td className="px-4 py-2 text-right tabular-nums">{entry.unitPrice.toFixed(2)}</td>
                                    <td className="px-4 py-2 text-right font-semibold tabular-nums">{entry.totalPrice.toFixed(2)}</td>
                                    <td className="px-2 py-2 text-right">
                                        <button onClick={() => onEdit(entry)} className="p-1 rounded hover:bg-slate-200 inline-flex items-center focus:outline-none focus:ring-2 focus:ring-brand-accent">
                                            <DotsVerticalIcon />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={8} className="text-center py-10 text-slate-400">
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

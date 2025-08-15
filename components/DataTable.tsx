import React, { useState, useMemo } from 'react';
import { FinanceEntry } from '../types';
import { DownloadIcon, DotsVerticalIcon } from './icons';
import { downloadAsExcel } from '../utils/excelUtils';

interface DataTableProps {
    data: FinanceEntry[];
    categories: string[];
    onUpdate: (entry: FinanceEntry) => void;
    onDelete: (id: string) => void;
}

const DataTable: React.FC<DataTableProps> = ({ data, categories, onUpdate, onDelete }) => {
    const [search, setSearch] = useState('');
    const [editingId, setEditingId] = useState<string | null>(null); // id being edited (modal)
    const [draft, setDraft] = useState<Partial<FinanceEntry>>({});
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const handleDownload = () => {
        downloadAsExcel(data, categories);
    };

    const filtered = useMemo(() => {
        if (!search.trim()) return data;
        const q = search.toLowerCase();
        return data.filter(d => [d.date, d.vendor, d.item, d.category].some(f => f.toLowerCase().includes(q)));
    }, [data, search]);

    const openEditModal = (row: FinanceEntry) => {
    setEditingId(row.id);
    setDraft({ ...row });
    };
    const closeEditModal = () => { setEditingId(null); setDraft({}); };
    const saveEdit = () => {
        if (!editingId) return;
        const updated: FinanceEntry = {
            id: editingId,
            date: draft.date || '',
            vendor: draft.vendor || '',
            item: draft.item || '',
            category: draft.category || 'Uncategorized',
            quantity: Number(draft.quantity) || 0,
            unitPrice: Number(draft.unitPrice) || 0,
            totalPrice: Number(draft.quantity) * Number(draft.unitPrice) || 0,
        };
        onUpdate(updated);
        closeEditModal();
    };

    return (
        <div className="bg-white p-6 rounded-xl shadow-lg w-full mt-8 lg:mt-0 flex flex-col flex-1 min-h-0">
            <div className="flex flex-col gap-3 mb-4 flex-shrink-0">
                <div className="flex justify-between items-center gap-4">
                    <h2 className="text-xl font-semibold text-brand-blue select-none">Extracted Data</h2>
                    <button
                        onClick={handleDownload}
                        disabled={data.length === 0}
                        className="flex items-center bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-lg shadow-md transition-all disabled:bg-slate-400 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500"
                    >
                        <DownloadIcon />
                        <span>Download</span>
                    </button>
                </div>
                <div className="flex items-center">
                    <input
                        value={search}
                        onChange={(e) => setSearch(e.target.value)}
                        placeholder="Search date, vendor, item, category..."
                        className="w-full border border-slate-300 rounded-lg py-2 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-brand-accent"
                    />
                </div>
            </div>
            <div className="overflow-auto flex-grow min-h-0">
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
                            <th scope="col" className="px-4 py-3 text-right select-none">Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {filtered.length > 0 ? (
                            filtered.map((entry) => (
                                <tr key={entry.id} className="bg-white border-b hover:bg-gray-50 align-top">
                                    <td className="px-6 py-2 whitespace-nowrap">{entry.date}</td>
                                    <td className="px-6 py-2 font-medium text-gray-900 max-w-xs"><span className="truncate block">{entry.vendor}</span></td>
                                    <td className="px-6 py-2 max-w-xs"><span className="truncate block">{entry.item}</span></td>
                                    <td className="px-6 py-2"><span className="px-2 py-1 bg-sky-100 text-sky-800 rounded-full text-xs font-medium whitespace-nowrap">{entry.category}</span></td>
                                    <td className="px-6 py-2 text-right">{entry.quantity}</td>
                                    <td className="px-6 py-2 text-right">{entry.unitPrice.toFixed(2)}</td>
                                    <td className="px-6 py-2 text-right font-semibold">{entry.totalPrice.toFixed(2)}</td>
                                    <td className="px-4 py-2 text-right">
                                        <button onClick={()=> openEditModal(entry)} className="p-1 rounded hover:bg-slate-200 inline-flex items-center focus:outline-none focus:ring-2 focus:ring-brand-accent">
                                            <DotsVerticalIcon />
                                        </button>
                                    </td>
                                </tr>
                            ))
                        ) : (
                            <tr>
                                <td colSpan={8} className="text-center py-10 text-gray-400">
                                    <p className="font-semibold select-none">Your data table is empty.</p>
                                    <p className="text-sm mt-1 select-none">Upload an image or load an Excel file to begin.</p>
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
            {editingId && (
                <div className="fixed inset-0 z-30 flex items-center justify-center p-4">
                    <div className="absolute inset-0 bg-black/40 animate-fadeIn" onClick={closeEditModal}></div>
                    <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-xs sm:max-w-sm h-[85vh] flex flex-col animate-scaleIn overflow-hidden border border-slate-200">
                        <div className="p-4 border-b bg-gradient-to-r from-slate-50 to-slate-100">
                            <h3 className="text-base font-semibold text-brand-blue tracking-wide">Edit Entry</h3>
                            <p className="text-[10px] text-slate-500 mt-1">Update fields and save. Total auto-calculates.</p>
                        </div>
                        <div className="p-4 flex-1 overflow-y-auto text-xs space-y-4">
                            <label className="flex flex-col gap-1">
                                <span className="font-medium">Date</span>
                                <input value={draft.date as string || ''} onChange={e=>setDraft(d=>({...d,date:e.target.value}))} className="border rounded p-2 text-xs" />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="font-medium">Vendor</span>
                                <input value={draft.vendor as string || ''} onChange={e=>setDraft(d=>({...d,vendor:e.target.value}))} className="border rounded p-2 text-xs" />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="font-medium">Item</span>
                                <input value={draft.item as string || ''} onChange={e=>setDraft(d=>({...d,item:e.target.value}))} className="border rounded p-2 text-xs" />
                            </label>
                            <label className="flex flex-col gap-1">
                                <span className="font-medium">Category</span>
                                <input value={draft.category as string || ''} onChange={e=>setDraft(d=>({...d,category:e.target.value}))} className="border rounded p-2 text-xs" />
                            </label>
                            <div className="grid grid-cols-3 gap-3">
                                <label className="flex flex-col gap-1 col-span-1"><span className="font-medium">Qty</span><input type="number" value={draft.quantity as number || 0} onChange={e=>setDraft(d=>{
                                    const quantity = Number(e.target.value);
                                    const unitPrice = Number(d.unitPrice) || 0;
                                    return { ...d, quantity, totalPrice: quantity * unitPrice };
                                })} className="border rounded p-2 text-xs" /></label>
                                <label className="flex flex-col gap-1 col-span-1"><span className="font-medium">Unit</span><input type="number" value={draft.unitPrice as number || 0} onChange={e=>setDraft(d=>{
                                    const unitPrice = Number(e.target.value);
                                    const quantity = Number(d.quantity) || 0;
                                    return { ...d, unitPrice, totalPrice: quantity * unitPrice };
                                })} className="border rounded p-2 text-xs" /></label>
                                <label className="flex flex-col gap-1 col-span-1"><span className="font-medium">Total</span><input type="number" value={Number(draft.quantity) * Number(draft.unitPrice) || 0} readOnly className="border rounded p-2 text-xs bg-gray-100 cursor-not-allowed" tabIndex={-1} /></label>
                            </div>
                            <div className="pt-2 border-t">
                                <button onClick={()=> setShowDeleteConfirm(true)} className="w-full text-center text-xs py-2 rounded bg-red-50 text-red-600 hover:bg-red-100 font-medium transition-colors">Delete Entry</button>
                            </div>
                        </div>
                        <div className="p-3 border-t flex justify-end gap-2 bg-slate-50">
                            <button onClick={closeEditModal} className="px-3 py-2 text-xs rounded bg-slate-200 hover:bg-slate-300 shadow-sm">Close</button>
                            <button onClick={saveEdit} className="px-3 py-2 text-xs rounded bg-green-600 text-white hover:bg-green-700 shadow-sm">Save</button>
                        </div>
                        <button onClick={closeEditModal} className="absolute top-2 right-2 text-slate-500 hover:text-slate-700" aria-label="Close">×</button>
                    </div>
                </div>
            )}
            {showDeleteConfirm && editingId && (
                <div className="fixed inset-0 z-40 flex items-center justify-center">
                    <div className="absolute inset-0" onClick={()=> setShowDeleteConfirm(false)}></div>
                    <div className="relative bg-white rounded-lg shadow-xl w-[280px] p-5 animate-popIn border border-red-200">
                        <h4 className="text-sm font-semibold text-red-600 mb-2">Confirm Delete</h4>
                        <p className="text-[11px] text-slate-600 mb-4 leading-snug">This action can't be undone. Remove this entry permanently?</p>
                        <div className="flex gap-2">
                            <button onClick={()=> { onDelete(editingId); setShowDeleteConfirm(false); closeEditModal(); }} className="flex-1 bg-red-600 text-white text-xs py-2 rounded hover:bg-red-700">Delete</button>
                            <button onClick={()=> setShowDeleteConfirm(false)} className="flex-1 bg-slate-200 text-xs py-2 rounded hover:bg-slate-300">Cancel</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default DataTable;
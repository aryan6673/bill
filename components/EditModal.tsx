import React, { useState } from 'react';
import { FinanceEntry } from '../types';

interface EditModalProps {
    entry: FinanceEntry;
    onClose: () => void;
    onUpdate: (updated: FinanceEntry) => void;
    onDelete: (id: string) => void;
}

const EditModal: React.FC<EditModalProps> = ({ entry, onClose, onUpdate, onDelete }) => {
    const [draft, setDraft] = useState<FinanceEntry>(entry);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

    const saveEdit = () => {
        onUpdate(draft);
        onClose();
    };

    return (
        <div className="fixed inset-0" style={{ position: 'fixed', isolation: 'isolate', zIndex: 999999999 }}>
            <div className="fixed inset-0 bg-black/40 animate-fadeIn" onClick={onClose}></div>
            <div className="fixed inset-0 flex items-center justify-center p-4">
                <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-xs sm:max-w-sm h-[85vh] flex flex-col animate-scaleIn overflow-hidden border border-slate-200">
                    <div className="p-4 border-b bg-gradient-to-r from-slate-50 to-slate-100">
                        <h3 className="text-base font-semibold text-brand-blue tracking-wide">Edit Entry</h3>
                        <p className="text-[10px] text-slate-500 mt-1">Update fields and save. Total auto-calculates.</p>
                    </div>
                    <div className="p-4 flex-1 overflow-y-auto text-xs space-y-4">
                        <label className="flex flex-col gap-1">
                            <span className="font-medium">Date</span>
                            <input value={draft.date} onChange={e=>setDraft(d=>({...d,date:e.target.value}))} className="border rounded p-2 text-xs" />
                        </label>
                        <label className="flex flex-col gap-1">
                            <span className="font-medium">Vendor</span>
                            <input value={draft.vendor} onChange={e=>setDraft(d=>({...d,vendor:e.target.value}))} className="border rounded p-2 text-xs" />
                        </label>
                        <label className="flex flex-col gap-1">
                            <span className="font-medium">Item</span>
                            <input value={draft.item} onChange={e=>setDraft(d=>({...d,item:e.target.value}))} className="border rounded p-2 text-xs" />
                        </label>
                        <label className="flex flex-col gap-1">
                            <span className="font-medium">Category</span>
                            <input value={draft.category} onChange={e=>setDraft(d=>({...d,category:e.target.value}))} className="border rounded p-2 text-xs" />
                        </label>
                        <div className="grid grid-cols-3 gap-3">
                            <label className="flex flex-col gap-1 col-span-1">
                                <span className="font-medium">Qty</span>
                                <input 
                                    type="number" 
                                    value={draft.quantity} 
                                    onChange={e=>setDraft(d=>{
                                        const quantity = Number(e.target.value);
                                        return { ...d, quantity, totalPrice: quantity * d.unitPrice };
                                    })} 
                                    className="border rounded p-2 text-xs" 
                                />
                            </label>
                            <label className="flex flex-col gap-1 col-span-1">
                                <span className="font-medium">Unit</span>
                                <input 
                                    type="number" 
                                    value={draft.unitPrice} 
                                    onChange={e=>setDraft(d=>{
                                        const unitPrice = Number(e.target.value);
                                        return { ...d, unitPrice, totalPrice: d.quantity * unitPrice };
                                    })} 
                                    className="border rounded p-2 text-xs" 
                                />
                            </label>
                            <label className="flex flex-col gap-1 col-span-1">
                                <span className="font-medium">Total</span>
                                <input type="number" value={draft.totalPrice} readOnly className="border rounded p-2 text-xs bg-gray-100 cursor-not-allowed" tabIndex={-1} />
                            </label>
                        </div>
                        <div className="pt-2 border-t">
                            <button onClick={()=> setShowDeleteConfirm(true)} className="w-full text-center text-xs py-2 rounded bg-red-50 text-red-600 hover:bg-red-100 font-medium transition-colors">Delete Entry</button>
                        </div>
                    </div>
                    <div className="p-3 border-t flex justify-end gap-2 bg-slate-50">
                        <button onClick={onClose} className="px-3 py-2 text-xs rounded bg-slate-200 hover:bg-slate-300 shadow-sm">Close</button>
                        <button onClick={saveEdit} className="px-3 py-2 text-xs rounded bg-green-600 text-white hover:bg-green-700 shadow-sm">Save</button>
                    </div>
                    <button onClick={onClose} className="absolute top-2 right-2 text-slate-500 hover:text-slate-700" aria-label="Close">×</button>
                </div>
            </div>

            {showDeleteConfirm && (
                <div className="fixed inset-0" style={{ zIndex: 9999999999 }}>
                    <div className="fixed inset-0" onClick={()=> setShowDeleteConfirm(false)}></div>
                    <div className="fixed inset-0 flex items-center justify-center">
                        <div className="relative bg-white rounded-lg shadow-xl w-[280px] p-5 animate-popIn border border-red-200">
                            <h4 className="text-sm font-semibold text-red-600 mb-2">Confirm Delete</h4>
                            <p className="text-[11px] text-slate-600 mb-4 leading-snug">This action can't be undone. Remove this entry permanently?</p>
                            <div className="flex gap-2">
                                <button onClick={()=> { onDelete(entry.id); setShowDeleteConfirm(false); onClose(); }} className="flex-1 bg-red-600 text-white text-xs py-2 rounded hover:bg-red-700">Delete</button>
                                <button onClick={()=> setShowDeleteConfirm(false)} className="flex-1 bg-slate-200 text-xs py-2 rounded hover:bg-slate-300">Cancel</button>
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default EditModal;

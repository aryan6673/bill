import React from 'react';

interface CategoryModalProps {
  suggestedCategory: string;
  onApprove: () => void;
  onReject: () => void;
}

const CategoryModal: React.FC<CategoryModalProps> = ({ suggestedCategory, onApprove, onReject }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-60 flex justify-center items-center z-50 p-4" aria-modal="true" role="dialog">
      <div className="bg-white rounded-lg shadow-xl p-6 w-full max-w-md transform transition-all animate-fade-in-up">
        <h2 className="text-xl font-bold text-brand-blue select-none">New Category Suggestion</h2>
        <p className="mt-2 text-slate-600 select-none">Gemini suggests a new category for one of the items:</p>
        <div className="my-4 p-3 bg-brand-secondary rounded-md text-center">
            <p className="font-semibold text-lg text-brand-blue select-none">{suggestedCategory}</p>
        </div>
        <p className="text-slate-600 select-none">Would you like to approve and create this new category?</p>
        <p className="text-xs text-slate-500 mt-1 select-none">If you reject, the item will be placed under "Uncategorized".</p>
        <div className="mt-6 flex justify-end space-x-4">
          <button onClick={onReject} className="px-6 py-2 rounded-lg bg-slate-200 hover:bg-slate-300 text-slate-700 font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-400">
            Reject
          </button>
          <button onClick={onApprove} className="px-6 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white font-bold transition-colors shadow-sm hover:shadow-md focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-500">
            Approve
          </button>
        </div>
      </div>
    </div>
  );
};

export default CategoryModal;
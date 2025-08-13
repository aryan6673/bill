import React, { useRef } from 'react';
import { FileExcelIcon, PlusCircleIcon } from './icons';
import Spinner from './Spinner';

interface WelcomeScreenProps {
  onStartFresh: () => void;
  onUpload: (event: React.ChangeEvent<HTMLInputElement>) => void;
  isLoading: boolean;
}

const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onStartFresh, onUpload, isLoading }) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex items-center justify-center h-screen bg-brand-secondary p-4">
      <div className="text-center bg-white p-8 md:p-10 rounded-2xl shadow-2xl max-w-md w-full">
        <img src="https://cdnbbsr.s3waas.gov.in/s32d2ca7eedf739ef4c3800713ec482e1a/uploads/2023/04/2023042118.svg" alt="KVS Logo" className="h-20 mx-auto mb-4"/>
        <h1 className="text-3xl font-bold text-brand-blue select-none">Finance Data Handler</h1>
        <p className="text-slate-500 mt-2 mb-8 select-none">Start a new project or continue from an existing Excel file.</p>
        
        {isLoading ? (
            <div className="text-center">
                <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-brand-blue mx-auto"></div>
                <p className="mt-4 text-brand-blue font-semibold select-none">Loading your data...</p>
            </div>
        ) : (
            <div className="space-y-4">
              <input type="file" ref={fileInputRef} onChange={onUpload} className="hidden" accept=".xlsx, .xls" />
              <button
                onClick={() => fileInputRef.current?.click()}
                className="w-full flex items-center justify-center gap-3 text-lg bg-green-600 hover:bg-green-700 text-white font-bold py-4 px-6 rounded-lg shadow-md transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-green-700"
              >
                <FileExcelIcon />
                Load from Excel
              </button>
              <button
                onClick={onStartFresh}
                className="w-full flex items-center justify-center gap-3 text-lg bg-brand-blue hover:bg-sky-900 text-white font-bold py-4 px-6 rounded-lg shadow-md transition-all focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-900"
              >
                <PlusCircleIcon />
                Start Fresh Project
              </button>
            </div>
        )}
      </div>
    </div>
  );
};

export default WelcomeScreen;
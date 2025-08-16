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
    <div className="flex items-center justify-center h-full p-4 bg-gradient-to-b from-slate-50 to-slate-100">
      <div className="w-full max-w-2xl px-4">
        <div className="text-center mb-8">
          <div className="relative">
            <img 
              src="https://cdnbbsr.s3waas.gov.in/s32d2ca7eedf739ef4c3800713ec482e1a/uploads/2023/04/2023042118.svg" 
              alt="KVS Logo" 
              className="h-24 mx-auto mb-6 transform transition-transform hover:scale-105 duration-300"
            />
            <div className="absolute inset-0 bg-gradient-to-b from-transparent to-slate-50 opacity-50"></div>
          </div>
          <h1 className="text-4xl font-bold tracking-tight text-gray-900 mb-3 font-display">
            Finance Data Handler
          </h1>
          <p className="text-lg text-slate-600 max-w-lg mx-auto">
            Import your Excel data or start a fresh project
          </p>
        </div>
        
        {isLoading ? (
          <div className="bg-white rounded-lg p-8 shadow-lg border border-slate-200 max-w-xl mx-auto">
            <div className="flex flex-col items-center gap-4">
              <div className="h-10 w-10 rounded-full border-4 border-indigo-500/30 border-t-indigo-500 animate-spin"></div>
              <p className="text-slate-800 font-medium">Processing your data...</p>
            </div>
          </div>
        ) : (
          <div className="bg-white rounded-lg p-8 shadow-lg border border-slate-200 space-y-6 max-w-xl mx-auto">
            <input 
              type="file" 
              ref={fileInputRef} 
              onChange={onUpload} 
              className="hidden" 
              accept=".xlsx, .xls" 
            />
            
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-3 text-base bg-gradient-to-r from-emerald-500 to-emerald-600 hover:from-emerald-600 hover:to-emerald-700 text-white font-semibold p-4 rounded-lg shadow-md transition-all duration-200 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-emerald-500 group"
              >
                <FileExcelIcon className="w-6 h-6 transition-transform group-hover:scale-110" />
                <span className="flex-1 text-center">Import Excel File</span>
              </button>

              <button
                onClick={onStartFresh}
                className="flex items-center gap-3 text-base bg-white border-2 border-slate-200 hover:border-slate-300 text-slate-700 font-semibold p-4 rounded-lg shadow-sm transition-all duration-200 hover:shadow focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-slate-500 group"
              >
                <PlusCircleIcon className="w-6 h-6 transition-transform group-hover:scale-110" />
                <span className="flex-1 text-center">Start Fresh Project</span>
              </button>
            </div>

            <div className="hidden md:block relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-slate-200"></div>
              </div>
              <div className="relative flex justify-center">
                <span className="px-4 py-1 text-sm text-slate-500 bg-white">Choose an option to begin</span>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default WelcomeScreen;
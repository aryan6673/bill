import React, { useState, useRef } from 'react';
import { parseExcelFile } from '../utils/excelUtils';
import { FinanceEntry } from '../types';

interface ProfileModalProps {
  user: { displayName?: string | null; email?: string | null; photoURL?: string | null };
  onClose: () => void;
  onRecover: (data: { financeData: FinanceEntry[]; categories: string[] }) => void;
}

const DANGER_PHRASE = 'DELETE MY PROJECT AND REWRITE';

const ProfileModal: React.FC<ProfileModalProps> = ({ user, onClose, onRecover }) => {
  const [selectedFileName, setSelectedFileName] = useState<string>('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [parsedFinanceCount, setParsedFinanceCount] = useState<number>(0);
  const [parsedCategoryCount, setParsedCategoryCount] = useState<number>(0);
  const parsedDataRef = useRef<{ financeData: FinanceEntry[]; categories: string[] } | null>(null);
  const [confirmStage, setConfirmStage] = useState<0 | 1 | 2 | 3>(0); // 0 none; 1 first; 2 phrase; 3 final
  const [phraseInput, setPhraseInput] = useState('');
  const [isParsing, setIsParsing] = useState(false);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFileName(file.name);
    setParseError(null);
    setIsParsing(true);
    try {
      const parsed = await parseExcelFile(file);
      parsedDataRef.current = parsed;
      setParsedFinanceCount(parsed.financeData.length);
      setParsedCategoryCount(parsed.categories.length);
    } catch (err) {
      parsedDataRef.current = null;
      if (err instanceof Error) setParseError(err.message); else setParseError('Failed to parse file.');
    } finally {
      setIsParsing(false);
    }
  };

  const startRecovery = () => {
    if (!parsedDataRef.current) return;
    setConfirmStage(1);
  };

  const proceedStage2 = () => setConfirmStage(2);
  const proceedStage3 = () => setConfirmStage(3);

  const executeRecovery = () => {
    if (!parsedDataRef.current) return;
    onRecover(parsedDataRef.current);
    onClose();
  };

  const closeAllConfirm = () => setConfirmStage(0);

  return (
    <div className="fixed inset-0 z-40 flex items-start justify-center bg-black/40 backdrop-blur-sm p-4 overflow-y-auto animate-fadeIn">
      <div className="relative bg-white rounded-xl shadow-2xl w-full max-w-2xl mt-10 mb-10 animate-scaleIn border border-slate-200">
        <div className="flex justify-between items-start p-6 pb-4 border-b">
          <div>
            <h2 className="text-xl font-semibold text-slate-800">Profile</h2>
            <p className="text-sm text-slate-500">Manage your account & recovery options</p>
          </div>
          <button onClick={onClose} className="text-slate-500 hover:text-slate-700 text-xl leading-none">×</button>
        </div>
        <div className="p-6 space-y-8">
          <section>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-slate-500 mb-3">Account</h3>
            <div className="flex items-center gap-4">
              {user.photoURL ? (
                <img src={user.photoURL} className="h-16 w-16 rounded-full object-cover ring-2 ring-brand-accent" />
              ) : (
                <div className="h-16 w-16 rounded-full bg-brand-blue text-white flex items-center justify-center font-semibold text-lg">
                  {(user.displayName || user.email || '?').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="font-medium text-slate-800 truncate max-w-[220px]">{user.displayName || user.email}</p>
                {user.email && <p className="text-sm text-slate-500 truncate max-w-[220px]">{user.email}</p>}
              </div>
            </div>
          </section>
          <section>
            <h3 className="text-sm font-semibold uppercase tracking-wide text-red-600 mb-3 flex items-center gap-2">Danger Zone <span className="px-2 py-0.5 bg-red-100 text-red-600 rounded-full text-xs">Critical</span></h3>
            <div className="border border-red-200 rounded-lg p-4 bg-red-50/40 space-y-4">
              <p className="text-sm text-red-700 leading-relaxed">Recover Backup will DELETE all existing finance data in your profile and REPLACE it entirely with the data contained in the Excel you upload. This action cannot be undone.</p>
              <div className="flex flex-col sm:flex-row gap-3 items-start sm:items-center">
                <label className="inline-flex items-center px-3 py-2 bg-white border border-slate-300 rounded-md shadow-sm text-sm font-medium text-slate-700 cursor-pointer hover:bg-slate-50">
                  <input type="file" accept=".xlsx,.xls" className="hidden" onChange={handleFileChange} />
                  Upload Excel
                </label>
                <div className="flex-1 min-w-0 text-xs text-slate-600">
                  {isParsing && <span className="text-brand-blue">Parsing file...</span>}
                  {!isParsing && selectedFileName && !parseError && parsedFinanceCount >= 0 && (
                    <span className="">Loaded: {selectedFileName} • {parsedFinanceCount} entries • {parsedCategoryCount} categories</span>
                  )}
                  {parseError && <span className="text-red-600">{parseError}</span>}
                </div>
              </div>
              <button
                disabled={!parsedDataRef.current || !!parseError || isParsing}
                onClick={startRecovery}
                className="px-4 py-2 rounded-md text-sm font-semibold bg-red-600 text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-red-700 transition"
              >
                Recover Backup (Replace All Data)
              </button>
            </div>
          </section>
        </div>
      </div>

      {confirmStage === 1 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 animate-fadeIn">
          <div className="bg-white rounded-lg w-full max-w-md p-6 shadow-xl animate-popIn border border-slate-200">
            <h4 className="text-lg font-semibold text-slate-800 mb-2">Confirm Recovery (1/3)</h4>
            <p className="text-sm text-slate-600 mb-6">This will erase ALL current finance data and replace it with the uploaded backup. Are you absolutely sure you want to continue?</p>
            <div className="flex justify-end gap-3">
              <button onClick={closeAllConfirm} className="px-4 py-2 text-sm rounded-md border border-slate-300 hover:bg-slate-100">Cancel</button>
              <button onClick={proceedStage2} className="px-4 py-2 text-sm rounded-md bg-red-600 text-white hover:bg-red-700 font-semibold">Yes, Continue</button>
            </div>
          </div>
        </div>
      )}
      {confirmStage === 2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 animate-fadeIn">
          <div className="bg-white rounded-lg w-full max-w-md p-6 shadow-xl animate-popIn border border-slate-200">
            <h4 className="text-lg font-semibold text-slate-800 mb-2">Type Confirmation (2/3)</h4>
            <p className="text-sm text-slate-600 mb-4">Please type <span className="font-semibold text-red-600">{DANGER_PHRASE}</span> exactly to confirm you understand this action is destructive.</p>
            <input
              value={phraseInput}
              onChange={e => setPhraseInput(e.target.value)}
              placeholder={DANGER_PHRASE}
              className="w-full border border-slate-300 rounded-md px-3 py-2 text-sm mb-6 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
            <div className="flex justify-between items-center">
              <button onClick={closeAllConfirm} className="px-4 py-2 text-sm rounded-md border border-slate-300 hover:bg-slate-100">Cancel</button>
              <button
                disabled={phraseInput.trim() !== DANGER_PHRASE}
                onClick={proceedStage3}
                className="px-4 py-2 text-sm rounded-md font-semibold bg-red-600 text-white disabled:opacity-40 disabled:cursor-not-allowed hover:bg-red-700"
              >Continue</button>
            </div>
          </div>
        </div>
      )}
      {confirmStage === 3 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 animate-fadeIn">
          <div className="bg-white rounded-lg w-full max-w-md p-6 shadow-xl animate-popIn border border-slate-200">
            <h4 className="text-lg font-semibold text-slate-800 mb-2">Final Confirmation (3/3)</h4>
            <p className="text-sm text-slate-600 mb-6">This is your last chance. Proceeding will permanently replace your current finance data with the uploaded backup. This cannot be undone.</p>
            <div className="flex justify-between items-center">
              <button onClick={closeAllConfirm} className="px-4 py-2 text-sm rounded-md border border-slate-300 hover:bg-slate-100">Cancel</button>
              <button onClick={executeRecovery} className="px-4 py-2 text-sm rounded-md font-semibold bg-red-600 text-white hover:bg-red-700">Replace Data Now</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ProfileModal;

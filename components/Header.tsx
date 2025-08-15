import React, { useState } from 'react';
import { signOutUser } from '../services/firebase';

interface HeaderProps {
    user?: { displayName?: string | null; photoURL?: string | null; email?: string | null } | null;
    onOpenProfile?: () => void;
}

const Header: React.FC<HeaderProps> = ({ user, onOpenProfile }) => {
    const [open, setOpen] = useState(false);
    const initials = (user?.displayName || user?.email || '?').split(' ').map(w => w[0]).join('').slice(0,2).toUpperCase();
    return (
        <header className="bg-white shadow-md relative z-30">
            <div className="container mx-auto px-4 py-4 flex items-center justify-between">
                 <div className="flex items-center">
                    <img src="https://cdnbbsr.s3waas.gov.in/s32d2ca7eedf739ef4c3800713ec482e1a/uploads/2023/04/2023042118.svg" alt="KVS Logo" className="h-16 mr-4"/>
                    <div>
                        <h1 className="text-2xl font-bold text-brand-blue select-none">KVS Chhawla</h1>
                        <p className="text-md text-slate-600 select-none">Finance Data Handler</p>
                    </div>
                 </div>
                 {user && (
                    <div className="relative">
                        <button onClick={() => setOpen(o=>!o)} className="flex items-center gap-3 focus:outline-none group">
                            {user.photoURL ? (
                                <img src={user.photoURL} className="h-12 w-12 rounded-full ring-2 ring-brand-accent object-cover" />
                            ) : (
                                <div className="h-12 w-12 rounded-full bg-brand-blue text-white flex items-center justify-center font-semibold ring-2 ring-brand-accent">{initials}</div>
                            )}
                            <div className="text-left hidden sm:block">
                                <p className="text-sm font-medium text-slate-700 max-w-[160px] truncate">{user.displayName || user.email}</p>
                                <p className="text-xs text-slate-500">Signed in</p>
                            </div>
                        </button>
                        {open && (
                            <div className="absolute right-0 mt-3 w-56 bg-white rounded-lg shadow-lg border border-slate-200 py-2 animate-fade-in">
                                <div className="px-4 py-2 border-b space-y-1">
                                    <p className="text-sm font-medium text-slate-800 truncate">{user.displayName || user.email}</p>
                                </div>
                                <button onClick={onOpenProfile} className="w-full text-left px-4 py-2 text-sm hover:bg-slate-100 text-slate-700">Go to Profile</button>
                                <button onClick={() => signOutUser()} className="w-full text-left px-4 py-2 text-sm hover:bg-slate-100 text-slate-700">Sign out</button>
                            </div>
                        )}
                    </div>
                 )}
            </div>
        </header>
    );
};

export default Header;
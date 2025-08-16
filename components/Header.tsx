import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { signOutUser } from '../services/firebase';

interface HeaderProps {
    user?: { displayName?: string | null; photoURL?: string | null; email?: string | null } | null;
    onOpenProfile?: () => void;
}

const Header: React.FC<HeaderProps> = ({ user, onOpenProfile }) => {
    const [open, setOpen] = useState(false);
    const getInitials = (name: string) => {
        // For email addresses, take first part before @
        if (name.includes('@')) {
            name = name.split('@')[0];
        }
        // Convert dots and underscores to spaces for better initials
        name = name.replace(/[._]/g, ' ');
        return name.split(' ')
            .map(word => word[0])
            .join('')
            .slice(0, 2)
            .toUpperCase();
    };

    const initials = getInitials(user?.displayName || user?.email || '?');
    const headerRef = useRef<HTMLElement | null>(null);
    
    useLayoutEffect(()=> {
        if(headerRef.current){
            const setVar = () => {
                document.documentElement.style.setProperty('--header-height', headerRef.current!.offsetHeight + 'px');
            };
            setVar();
            window.addEventListener('resize', setVar);
            return ()=> window.removeEventListener('resize', setVar);
        }
    },[]);

    return (
        <header ref={headerRef} className="backdrop-blur supports-[backdrop-filter]:bg-white/70 bg-white/90 shadow-sm border-b border-slate-200 relative z-30 transition-colors">
            <div className="max-w-7xl mx-auto px-4 lg:px-8 py-3 flex items-center justify-between gap-6">
                 <div className="flex items-center">
                    <img src="https://cdnbbsr.s3waas.gov.in/s32d2ca7eedf739ef4c3800713ec482e1a/uploads/2023/04/2023042118.svg" alt="KVS Logo" className="h-16 mr-4"/>
                    <div>
                        <h1 className="text-2xl font-semibold bg-gradient-to-r from-indigo-600 to-sky-600 text-transparent bg-clip-text select-none tracking-tight">KVS Chhawla</h1>
                        <p className="text-sm text-slate-600 select-none">Finance Data Handler</p>
                    </div>
                 </div>
                 <div className="flex items-center gap-4">
                 {user && (
                    <div className="relative">
                        <button onClick={() => setOpen(o=>!o)} className="flex items-center gap-3 focus:outline-none group">
                            {user.photoURL ? (
                                <div className="relative w-11 h-11 rounded-full ring-2 ring-brand-accent shadow overflow-hidden">
                                    <img 
                                        src={user.photoURL} 
                                        className="w-full h-full object-cover"
                                        onError={(e) => {
                                            e.currentTarget.style.display = 'none';
                                            e.currentTarget.parentElement?.setAttribute('data-show-initials', 'true');
                                        }}
                                    />
                                    <div 
                                        className="absolute inset-0 hidden data-[show-initials=true]:flex items-center justify-center bg-gradient-to-br from-indigo-600 to-sky-600 text-white font-semibold text-lg"
                                    >
                                        {initials}
                                    </div>
                                </div>
                            ) : (
                                <div className="w-11 h-11 rounded-full bg-gradient-to-br from-indigo-600 to-sky-600 text-white flex items-center justify-center font-semibold text-lg ring-2 ring-brand-accent shadow">
                                    {initials}
                                </div>
                            )}
                            <div className="text-left hidden sm:block">
                                <p className="text-sm font-medium text-slate-700 max-w-[160px] truncate">{user.displayName || user.email}</p>
                                <p className="text-xs text-slate-500">Signed in</p>
                            </div>
                        </button>
                        {open && (
                            <div className="absolute right-0 mt-3 w-60 bg-white rounded-xl shadow-lg border border-slate-200 py-2 animate-scale-in origin-top-right">
                                <div className="px-4 py-3 border-b border-slate-200 space-y-1">
                                    <p className="text-sm font-medium text-slate-800 truncate">{user.displayName || user.email}</p>
                                </div>
                                <button onClick={onOpenProfile} className="w-full text-left px-4 py-2 text-sm hover:bg-slate-100 text-slate-700 transition-colors">Go to Profile</button>
                                <button onClick={() => signOutUser()} className="w-full text-left px-4 py-2 text-sm hover:bg-slate-100 text-slate-700 transition-colors">Sign out</button>
                            </div>
                        )}
                    </div>
                 )}
                 </div>
            </div>
        </header>
    );
};

export default Header;
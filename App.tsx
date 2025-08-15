import React, { useState, useCallback, useEffect, useRef } from 'react';
import Header from './components/Header';
import ProfileModal from './components/ProfileModal';
import ImageUploader from './components/ImageUploader';
import DataTable from './components/DataTable';
import { FinanceEntry, ExtractedData, ChatMessage } from './types';
import { extractFinanceDataFromImage, answerFromData } from './services/geminiService';
import { parseExcelFile } from './utils/excelUtils';
import { ErrorIcon } from './components/icons';
import WelcomeScreen from './components/WelcomeScreen';
import ChatInterface from './components/ChatInterface';
import CategoryModal from './components/CategoryModal';
import LoginPage from './components/LoginPage';
import { subscribeToAuth, db } from './services/firebase';
import { doc, getDoc, setDoc } from 'firebase/firestore';

type AppState = 'welcome' | 'running';

interface PendingItem {
    entry: Omit<FinanceEntry, 'id' | 'category'>;
    suggestedCategory: string;
}

const App = () => {
    const [appState, setAppState] = useState<AppState>('welcome');
    const [authChecking, setAuthChecking] = useState(true);
    const [authLoading, setAuthLoading] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [initialized, setInitialized] = useState(false); // has user completed first-time setup
    const [financeData, setFinanceData] = useState<FinanceEntry[]>([]);
    const [categories, setCategories] = useState<string[]>(['Uncategorized']);
    const [userDataLoading, setUserDataLoading] = useState(false); // loading persisted user data
    
    const [isLoading, setIsLoading] = useState(false);
    const [isChatLoading, setIsChatLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [pendingItem, setPendingItem] = useState<PendingItem | null>(null);
    const [showProfile, setShowProfile] = useState(false);

    const prevUidRef = useRef<string | null>(null);

    useEffect(() => {
        const unsub = subscribeToAuth(u => {
            const newUid = u?.uid || null;
            // If switching accounts (or signing out), clear in-memory data to avoid leakage
            if (prevUidRef.current && prevUidRef.current !== newUid) {
                setFinanceData([]);
                setCategories(['Uncategorized']);
                setChatMessages([]);
                setPendingItem(null);
                setAppState('welcome');
                setInitialized(false);
            }
            if (!newUid) { // signed out
                setFinanceData([]);
                setCategories(['Uncategorized']);
                setChatMessages([]);
                setPendingItem(null);
                setAppState('welcome');
                setInitialized(false);
            }
            prevUidRef.current = newUid;
            setUser(u);
            setAuthChecking(false);
        });
        return () => unsub();
    }, []);

    const handleStartFresh = () => {
        setFinanceData([]);
        setCategories(['Uncategorized']);
        setAppState('running');
        setInitialized(true);
    };

    // Load user persisted data on auth
    useEffect(() => {
        const load = async () => {
            if (!user) { setUserDataLoading(false); return; }
            setUserDataLoading(true);
            try {
                const ref = doc(db, 'users', user.uid);
                const snap = await getDoc(ref);
                if (snap.exists()) {
                    const d = snap.data() as any;
                    if (Array.isArray(d.financeData)) setFinanceData(d.financeData as FinanceEntry[]);
                    if (Array.isArray(d.categories)) setCategories(d.categories as string[]);
                    if (d.initialized) {
                        setInitialized(true);
                        setAppState('running');
                    } else {
                        setInitialized(false); // show welcome later
                    }
                } else {
                    setInitialized(false); // new user
                }
            } finally {
                setTimeout(() => setUserDataLoading(false), 120); // small delay to avoid flicker
            }
        };
        load();
    }, [user]);

    // Persist whenever financeData or categories change (debounced via effect)
    useEffect(() => {
        if (!user || !initialized) return; // don't persist until first-time choice done
        const save = async () => {
            try {
                const ref = doc(db, 'users', user.uid);
                await setDoc(ref, { financeData, categories, initialized: true, updatedAt: Date.now() }, { merge: true });
            } catch (e) {
                console.warn('Failed to save user data', e);
            }
        };
        save();
    }, [financeData, categories, user, initialized]);

    const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Reset file input to allow uploading the same file again
        e.target.value = '';

        setIsLoading(true);
        setError(null);
        try {
            const { financeData: parsedData, categories: parsedCategories } = await parseExcelFile(file);
            setFinanceData(parsedData);
            setCategories(parsedCategories);
            setAppState('running');
        } catch (err) {
            if (err instanceof Error) setError(err.message);
            else setError("An unknown error occurred while parsing the file.");
        } finally {
            setIsLoading(false);
        }
    };
    
    const processExtractedData = (data: ExtractedData) => {
        const newItems = data.items.map(item => ({
             entry: {
                date: data.date || 'N/A',
                vendor: data.vendor || 'N/A',
                item: item.itemDescription || 'N/A',
                quantity: typeof item.quantity === 'number' ? item.quantity : 0,
                unitPrice: typeof item.unitPrice === 'number' ? item.unitPrice : 0,
                totalPrice: typeof item.totalPrice === 'number' ? item.totalPrice : 0,
            },
            suggestedCategory: item.categorySuggestion || 'Uncategorized'
        }));
        
        const itemsWithExistingCategory = newItems.filter(i => categories.includes(i.suggestedCategory));
        const itemsWithNewCategory = newItems.filter(i => !categories.includes(i.suggestedCategory));
        
        // Add all items that have a known category right away
        const newEntries: FinanceEntry[] = itemsWithExistingCategory.map((item, index) => ({
            id: `${Date.now()}-auto-${index}`,
            ...item.entry,
            category: item.suggestedCategory
        }));
        if(newEntries.length > 0) {
            setFinanceData(prev => [...prev, ...newEntries]);
        }

        // For items with new categories, show a modal for the first one.
        // A more robust solution might queue them, but this is simpler for now.
        if (itemsWithNewCategory.length > 0) {
            setPendingItem(itemsWithNewCategory[0]);
        }
    }

    const handleAnalyzeImage = useCallback(async (base64Image: string) => {
        setIsLoading(true);
        setError(null);
        try {
            const extractedData = await extractFinanceDataFromImage(base64Image, categories);
            processExtractedData(extractedData);
        } catch (err) {
            if (err instanceof Error) setError(err.message);
            else setError("An unknown error occurred during analysis.");
        } finally {
            setIsLoading(false);
        }
    }, [categories]);

    const handleCategoryApproval = () => {
        if (!pendingItem) return;
        const { entry, suggestedCategory } = pendingItem;
        
        setCategories(prev => [...new Set([...prev, suggestedCategory])]);
        setFinanceData(prev => [...prev, { id: `${Date.now()}-approved`, ...entry, category: suggestedCategory }]);
        
        setPendingItem(null);
    };
    
    const handleCategoryRejection = () => {
        if (!pendingItem) return;
        const { entry } = pendingItem;
        
        setFinanceData(prev => [...prev, { id: `${Date.now()}-rejected`, ...entry, category: 'Uncategorized' }]);
        
        setPendingItem(null);
    };

    const handleUpdateEntry = (updated: FinanceEntry) => {
        setFinanceData(prev => prev.map(e => e.id === updated.id ? { ...updated } : e));
    };

    const handleDeleteEntry = (id: string) => {
        setFinanceData(prev => prev.filter(e => e.id !== id));
    };

    const handleSendMessage = async (message: string) => {
        setIsChatLoading(true);
        const userMessage: ChatMessage = { role: 'user', text: message };
        setChatMessages(prev => [...prev, userMessage]);

        try {
            const aiResponse = await answerFromData(message, financeData);
            const modelMessage: ChatMessage = { role: 'model', text: aiResponse };
            setChatMessages(prev => [...prev, modelMessage]);
        } catch (err) {
             if (err instanceof Error) {
                const errorMessage: ChatMessage = { role: 'model', text: `Error: ${err.message}` };
                setChatMessages(prev => [...prev, errorMessage]);
            }
        } finally {
            setIsChatLoading(false);
        }
    };
    
    if (authChecking) {
        return <div className="h-screen flex items-center justify-center bg-slate-100"><div className="text-slate-600 animate-pulse">Checking session...</div></div>;
    }

    if (!user) {
        return <LoginPage onLoggedIn={() => { /* state updates happen via listener */ }} loading={authLoading} setLoading={setAuthLoading} />;
    }

    if (userDataLoading) {
        return <>
            <Header user={user} onOpenProfile={() => setShowProfile(true)} />
            <div className="flex-1 h-[calc(100vh-80px)] flex items-center justify-center bg-brand-secondary">
                <div className="bg-white px-8 py-10 rounded-xl shadow-lg border border-slate-200 text-center animate-scaleIn">
                    <div className="relative mx-auto mb-6 h-16 w-16">
                        <div className="absolute inset-0 rounded-full border-4 border-brand-blue border-t-transparent animate-spin"></div>
                        <div className="absolute inset-2 rounded-full border-4 border-brand-accent border-b-transparent animate-spin-slow"></div>
                    </div>
                    <h2 className="text-xl font-semibold text-brand-blue mb-2 select-none">Loading your workspace...</h2>
                    <p className="text-sm text-slate-600 max-w-sm select-none">Retrieving your saved finance data securely. Please wait a moment.</p>
                </div>
            </div>
        </>;
    }

    if (!initialized && appState === 'welcome') {
        return <>
            <Header user={user} onOpenProfile={() => setShowProfile(true)} />
            <WelcomeScreen onStartFresh={handleStartFresh} onUpload={handleFileUpload} isLoading={isLoading} />
        </>;
    }

    return (
        <div className="h-full bg-brand-secondary flex flex-col overflow-hidden">
            {pendingItem && (
                <CategoryModal 
                    suggestedCategory={pendingItem.suggestedCategory}
                    onApprove={handleCategoryApproval}
                    onReject={handleCategoryRejection}
                />
            )}
                        {showProfile && (
                                <ProfileModal
                                    user={user}
                                    onClose={() => setShowProfile(false)}
                                    onRecover={({ financeData: newData, categories: newCats }) => {
                                        setFinanceData(newData);
                                        setCategories(newCats.length ? newCats : ['Uncategorized']);
                                    }}
                                />
                        )}
                        <Header user={user} onOpenProfile={() => setShowProfile(true)} />
            <main className="flex-grow p-4 md:p-6 flex flex-col gap-6 overflow-hidden">
                {error && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded-lg relative flex items-center flex-shrink-0" role="alert">
                         <ErrorIcon />
                        <span className="block sm:inline select-none">{error}</span>
                        <button onClick={() => setError(null)} className="absolute top-0 bottom-0 right-0 px-4 py-3 focus:outline-none focus:ring-2 focus:ring-red-400 rounded-md">
                            <span className="text-2xl text-red-500">×</span>
                        </button>
                    </div>
                )}
                <div className="flex-grow flex flex-col lg:flex-row gap-6 min-h-0 overflow-hidden">
                    {/* Left Column: Fixed width on large screens */}
                    <div className="flex flex-col gap-6 lg:w-[430px] lg:flex-shrink-0 min-h-0 overflow-hidden">
                         <ImageUploader onAnalyze={handleAnalyzeImage} isLoading={isLoading} />
                         <ChatInterface messages={chatMessages} onSendMessage={handleSendMessage} isLoading={isChatLoading} />
                    </div>
                    {/* Right Column: Takes remaining space and stretches vertically */}
                    <div className="flex-grow relative min-h-0 flex flex-col overflow-hidden">
                        {isLoading && !pendingItem && (
                            <div className="absolute inset-0 bg-white bg-opacity-75 flex justify-center items-center rounded-xl z-20">
                                <div className="text-center">
                                    <div className="animate-spin rounded-full h-12 w-12 border-b-4 border-brand-blue mx-auto"></div>
                                    <p className="mt-4 text-brand-blue font-semibold select-none">Gemini is thinking...</p>
                                    <p className="text-sm text-slate-600 select-none">Extracting data & categories...</p>
                                </div>
                            </div>
                        )}
                        <DataTable data={financeData} categories={categories} onUpdate={handleUpdateEntry} onDelete={handleDeleteEntry} />
                    </div>
                </div>
            </main>
        </div>
    );
};

export default App;
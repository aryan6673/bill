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
import EditModal from './components/EditModal';

type AppState = 'welcome' | 'running';

interface PendingItem {
    entry: Omit<FinanceEntry, 'id' | 'category'>;
    suggestedCategory: string;
}

const App: React.FC = () => {
    const [appState, setAppState] = useState<AppState>('welcome');
    const [authChecking, setAuthChecking] = useState(true);
    const [authLoading, setAuthLoading] = useState(false);
    const [user, setUser] = useState<any>(null);
    const [initialized, setInitialized] = useState(false); // has user completed first-time setup
    const [financeData, setFinanceData] = useState<FinanceEntry[]>([]);
    const [categories, setCategories] = useState<string[]>(['Uncategorized']);
    const [userDataLoading, setUserDataLoading] = useState(true); // loading persisted user data
    const [showingWelcome, setShowingWelcome] = useState(false);
    const [isLoading, setIsLoading] = useState(false);
    const [isChatLoading, setIsChatLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [editingEntry, setEditingEntry] = useState<FinanceEntry | null>(null);

    // Reset states when auth checking starts
    useEffect(() => {
        if (authChecking) {
            setShowingWelcome(false);
            setUserDataLoading(true);
        }
    }, [authChecking]);

    const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
    const [pendingItem, setPendingItem] = useState<PendingItem | null>(null);
    const [showProfile, setShowProfile] = useState(false);

    const prevUidRef = useRef<string | null>(null);

    useEffect(() => {
        const unsub = subscribeToAuth(u => {
            const newUid = u?.uid || null;

            const resetState = () => {
                // First reset all data
                setFinanceData([]);
                setCategories(['Uncategorized']);
                setChatMessages([]);
                setPendingItem(null);
                
                // Reset app state
                setAppState('welcome');
                setInitialized(false);
                
                // Reset loading states in correct order
                setShowingWelcome(false);
                setUserDataLoading(false);
                
                // Set a small timeout to set showing welcome to true
                setTimeout(() => {
                    setShowingWelcome(true);
                }, 50);
            };

            // If switching accounts (or signing out), clear in-memory data to avoid leakage
            if (prevUidRef.current && prevUidRef.current !== newUid) {
                resetState();
            }

            if (!newUid) { // signed out
                resetState();
            }

            // Update after state reset to ensure clean state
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
            if (!user) { 
                setUserDataLoading(false);
                setShowingWelcome(true);
                return;
            }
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
                // First set user data loading to false after a delay
                setTimeout(() => {
                    setUserDataLoading(false);
                    // Then show the welcome/dashboard after another small delay
                    setTimeout(() => {
                        setShowingWelcome(true);
                    }, 100);
                }, 1000);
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
    
    const processExtractedData = (data: ExtractedData | any) => {
        if (!data) {
            setError('No data returned from extraction.');
            return;
        }
        // Support both legacy shape (vendor/date/items[]) and new serverless shape (success/message/entries[])
        let vendor = (data as any).vendor || 'N/A';
        let date = (data as any).date || new Date().toISOString().slice(0,10);

        let rawItems: any[] = Array.isArray((data as any).items) ? (data as any).items : [];
        if (rawItems.length === 0 && Array.isArray((data as any).entries)) {
            // Transform entries -> items
            rawItems = (data as any).entries.map((e: any) => ({
                itemDescription: e.itemDescription || e.description || e.item || 'Item',
                quantity: typeof e.quantity === 'number' ? e.quantity : 1,
                unitPrice: typeof e.unitPrice === 'number' ? e.unitPrice : (typeof e.amount === 'number' ? e.amount : (typeof e.totalPrice === 'number' && e.quantity ? e.totalPrice / e.quantity : 0)),
                totalPrice: typeof e.totalPrice === 'number' ? e.totalPrice : (typeof e.amount === 'number' ? e.amount : 0),
                categorySuggestion: e.categorySuggestion || e.category || 'Uncategorized'
            }));
        }
        if (!Array.isArray(rawItems) || rawItems.length === 0) {
            setError('No line items found in the extracted result.');
            return;
        }
        const newItems = rawItems.map(item => ({
            entry: {
                date: date,
                vendor: vendor,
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

    // Create a single source of truth for loading and visibility states
    const isInitialLoading = authChecking || userDataLoading || !showingWelcome;
    const shouldShowLoginPage = !isInitialLoading && !user;
    const shouldShowWelcome = !isInitialLoading && user && !initialized && appState === 'welcome' && showingWelcome;

    return (
        <div className="relative">
            {/* Loading overlay - always present but conditionally visible */}
            <div 
                className={`fixed inset-0 flex flex-col items-center justify-center bg-gradient-to-b from-slate-50 to-slate-100 transition-opacity duration-150 ${!isInitialLoading ? 'opacity-0 pointer-events-none' : 'opacity-100'}`} 
                style={{ isolation: 'isolate', zIndex: 9999 }}
            >
                <div className="flex flex-col items-center max-w-md px-8 text-center">
                    <div className="w-20 h-20 mb-8">
                        <div className="h-20 w-20 rounded-full border-4 border-indigo-500/30 border-t-indigo-500 animate-spin-slow" />
                    </div>
                    <h2 className="text-2xl font-semibold text-slate-800 mb-3">
                        Loading your Finance Data
                    </h2>
                    <p className="text-slate-600">
                        Securely retrieving and processing your financial information. This may take a moment...
                    </p>
                </div>
            </div>

            {/* Main content */}
            <div className={isInitialLoading ? 'hidden' : ''}>
                {shouldShowLoginPage && (
                    <LoginPage 
                        onLoggedIn={() => {}} 
                        loading={authLoading} 
                        setLoading={setAuthLoading} 
                    />
                )}

                {/* Welcome state */}
                {shouldShowWelcome && (
                    <div className="h-[100dvh] flex flex-col">
                        <Header user={user} onOpenProfile={() => setShowProfile(true)} />
                        <div className="flex-1 flex items-center justify-center p-4 sm:p-6">
                            <WelcomeScreen onStartFresh={handleStartFresh} onUpload={handleFileUpload} isLoading={isLoading} />
                        </div>
                    </div>
                )}

                {/* Main app state */}
                {!shouldShowWelcome && !shouldShowLoginPage && !isInitialLoading && (
                    <div className="h-[100dvh] flex flex-col text-slate-800 overflow-hidden">
                        <Header user={user} onOpenProfile={() => setShowProfile(true)} />
                        <main className="flex-1 min-h-0 px-2 sm:px-4 py-3 sm:py-4">
                            {error && (
                                <div className="w-full pb-4">
                                    <div className="relative rounded-xl border border-red-300/50 bg-red-50 px-4 py-3 text-sm flex items-start gap-2 shadow-soft">
                                        <ErrorIcon />
                                        <div className="flex-1">{error}</div>
                                        <button onClick={() => setError(null)} className="ml-2 text-red-500 hover:text-red-600">×</button>
                                    </div>
                                </div>
                            )}
                            <div className="w-full max-w-[98%] mx-auto grid gap-4 sm:gap-6 lg:grid-cols-[minmax(300px,350px)_1fr] h-[calc(100%-1rem)] overflow-hidden">
                                <div className="flex flex-col gap-4 sm:gap-6 min-h-0 overflow-hidden">
                                    <div className="flex-none">
                                        <ImageUploader onAnalyze={handleAnalyzeImage} isLoading={isLoading} />
                                    </div>
                                    <div className="flex-1 min-h-0 overflow-hidden">
                                        <ChatInterface messages={chatMessages} onSendMessage={handleSendMessage} isLoading={isChatLoading} />
                                    </div>
                                </div>
                                <div className="min-h-0 flex flex-col relative overflow-hidden rounded-xl">
                                    {isLoading && (
                                        <div className="absolute inset-0 z-10 flex flex-col items-center justify-center backdrop-blur-sm bg-white/70 rounded-2xl animate-fade-in pointer-events-none">
                                            <div className="h-12 w-12 rounded-full border-4 border-indigo-500/30 border-t-indigo-500 animate-spin" />
                                            <p className="mt-4 text-sm font-medium text-slate-600">Extracting data…</p>
                                        </div>
                                    )}
                                    <div className="flex-1 min-h-0 overflow-hidden">
                                        <DataTable 
                                            data={financeData} 
                                            categories={categories} 
                                            onUpdate={handleUpdateEntry} 
                                            onDelete={handleDeleteEntry}
                                            onEdit={setEditingEntry}
                                        />
                                    </div>
                                </div>
                            </div>
                        </main>

                        {/* Modals */}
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
                    </div>
                )}
            </div>
            {editingEntry && (
                <EditModal
                    entry={editingEntry}
                    onClose={() => setEditingEntry(null)}
                    onUpdate={(updatedEntry) => {
                        handleUpdateEntry(updatedEntry);
                        setEditingEntry(null);
                    }}
                    onDelete={(id) => {
                        handleDeleteEntry(id);
                        setEditingEntry(null);
                    }}
                />
            )}
        </div>
    );
};

export default App;
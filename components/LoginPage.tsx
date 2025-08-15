import React from 'react';
import { signInWithGoogle } from '../services/firebase';
import Spinner from './Spinner';

interface LoginPageProps {
  onLoggedIn: () => void;
  loading: boolean;
  setLoading: (v: boolean) => void;
}

const LoginPage: React.FC<LoginPageProps> = ({ onLoggedIn, loading, setLoading }) => {
  const handleGoogle = async () => {
    try {
      setLoading(true);
      await signInWithGoogle();
      onLoggedIn();
    } catch (e: any) {
      console.error('Google sign-in error:', e);
      const code = e?.code || 'unknown';
      const msg = e?.message || 'No message';
      alert(`Login failed (code: ${code}). Check console for details.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-slate-100 to-slate-300 p-4">
      <div className="bg-white rounded-2xl shadow-xl p-10 w-full max-w-md text-center">
        <img src="https://cdnbbsr.s3waas.gov.in/s32d2ca7eedf739ef4c3800713ec482e1a/uploads/2023/04/2023042118.svg" className="h-24 mx-auto mb-6" />
        <h1 className="text-3xl font-bold text-brand-blue mb-2 select-none">KVS Chhawla</h1>
        <p className="text-slate-600 mb-8 select-none">Finance Data Handler - Sign In</p>
        <button onClick={handleGoogle} disabled={loading} className="w-full flex items-center justify-center gap-3 bg-brand-blue hover:bg-sky-900 text-white font-medium py-3 rounded-lg shadow disabled:opacity-60 disabled:cursor-not-allowed transition-colors focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-brand-accent">
          {loading ? <Spinner /> : (
            <>
              <svg className="w-5 h-5" viewBox="0 0 533.5 544.3"><path fill="#4285f4" d="M533.5 278.4c0-18.5-1.5-37.1-4.7-55.3H272.1v104.8h147c-6.2 33.9-25 63-53.3 82.1v68h86.1c50.4-46.4 81.6-114.8 81.6-199.6z"/><path fill="#34a853" d="M272.1 544.3c72.1 0 132.8-23.7 177-64.4l-86.1-68c-23.9 16.2-54.5 25.7-90.9 25.7-69.7 0-128.8-47-150-110.3h-89.2v69.4c44.8 88.9 137.5 147.6 239.2 147.6z"/><path fill="#fbbc04" d="M122.1 327.3c-10.5-31.5-10.5-65.5 0-97l.1-69.4H33c-37.9 75.4-37.9 160.5 0 236l89.1-69.6z"/><path fill="#ea4335" d="M272.1 214.5c38.9-.6 76.3 14 104.5 40.8l77.7-77.7C403.4 97.2 340.7 69.2 272.1 69.9 170.4 69.9 77.7 128.4 33 214.5l89.1 69.4c21.2-63.3 80.3-110.3 150-110.3z"/></svg>
              <span>Continue with Google</span>
            </>
          )}
        </button>
      </div>
      <p className="mt-8 text-xs text-slate-500 select-none">Use an authorized school account to proceed.</p>
    </div>
  );
};

export default LoginPage;

import { StrictMode, useState, useEffect } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import AuthPage from './pages/AuthPage.tsx';
import EmailVerifiedPage from './pages/EmailVerifiedPage.tsx';
import ResetPasswordPage from './pages/ResetPasswordPage.tsx';
import { AuthProvider, useAuth } from './lib/auth.tsx';
import { supabase } from './lib/supabase.ts';
import './index.css';

// Parse the type from a Supabase auth callback URL hash
function getHashType(): 'signup' | 'recovery' | null {
  const hash = window.location.hash;
  if (!hash) return null;
  const params = new URLSearchParams(hash.slice(1));
  const type = params.get('type');
  if (type === 'signup' || type === 'recovery') return type;
  return null;
}

function Root() {
  const { user, loading } = useAuth();
  const [hashType] = useState<'signup' | 'recovery' | null>(getHashType);
  const [callbackDone, setCallbackDone] = useState(false);

  // Clear the hash from the URL once we've handled it
  useEffect(() => {
    if (hashType) {
      window.history.replaceState(null, '', window.location.pathname);
    }
  }, [hashType]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center">
        <div className="w-10 h-10 border-2 border-amber-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Email confirmation link clicked → verify page
  if (hashType === 'signup' && !callbackDone) {
    return <EmailVerifiedPage onContinue={() => setCallbackDone(true)} />;
  }

  // Password reset link clicked → set new password
  if (hashType === 'recovery' && !callbackDone) {
    return <ResetPasswordPage onComplete={() => setCallbackDone(true)} />;
  }

  // Signed in → main app
  if (user) {
    return <App />;
  }

  // Not signed in → auth page
  return <AuthPage />;
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider>
      <Root />
    </AuthProvider>
  </StrictMode>
);

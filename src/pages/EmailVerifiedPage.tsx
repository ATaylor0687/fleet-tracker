import { useEffect, useState } from 'react';
import { CheckCircle, XCircle, Loader2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import HardhatIcon from '../components/HardhatIcon';

interface Props {
  onContinue: () => void;
}

export default function EmailVerifiedPage({ onContinue }: Props) {
  const [status, setStatus] = useState<'verifying' | 'success' | 'error'>('verifying');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    // Supabase auto-processes the #access_token fragment on page load via onAuthStateChange.
    // We listen for the SIGNED_IN event that fires after token exchange.
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_IN') {
        setStatus('success');
      } else if (event === 'USER_UPDATED') {
        setStatus('success');
      }
    });

    // Give Supabase a moment to process the hash; if no event fires, show error.
    const timeout = setTimeout(() => {
      setStatus((prev) => {
        if (prev === 'verifying') {
          setErrorMsg('The verification link may have expired. Please request a new one.');
          return 'error';
        }
        return prev;
      });
    }, 5000);

    return () => {
      subscription.unsubscribe();
      clearTimeout(timeout);
    };
  }, []);

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-sm">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-2xl">
            <HardhatIcon className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">IronTrack PM</h1>
            <p className="text-sm text-slate-400">Maintenance &amp; Safety Management</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl p-8 text-center">
          {status === 'verifying' && (
            <>
              <div className="w-16 h-16 rounded-full bg-blue-50 flex items-center justify-center mx-auto mb-4">
                <Loader2 size={32} className="text-blue-500 animate-spin" />
              </div>
              <h2 className="text-lg font-bold text-slate-800 mb-2">Verifying your email...</h2>
              <p className="text-sm text-slate-500">Just a moment while we confirm your address.</p>
            </>
          )}

          {status === 'success' && (
            <>
              <div className="w-16 h-16 rounded-full bg-green-100 flex items-center justify-center mx-auto mb-4 animate-bounce-once">
                <CheckCircle size={36} className="text-green-500" />
              </div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">Email Verified!</h2>
              <p className="text-sm text-slate-500 mb-6">
                Your account has been confirmed. You're all set to sign in.
              </p>
              <button
                onClick={onContinue}
                className="w-full py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors shadow-sm"
              >
                Continue to App
              </button>
            </>
          )}

          {status === 'error' && (
            <>
              <div className="w-16 h-16 rounded-full bg-red-50 flex items-center justify-center mx-auto mb-4">
                <XCircle size={36} className="text-red-400" />
              </div>
              <h2 className="text-xl font-bold text-slate-800 mb-2">Verification Failed</h2>
              <p className="text-sm text-slate-500 mb-6">{errorMsg}</p>
              <button
                onClick={onContinue}
                className="w-full py-2.5 bg-slate-700 text-white text-sm font-semibold rounded-lg hover:bg-slate-800 transition-colors"
              >
                Back to Sign In
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

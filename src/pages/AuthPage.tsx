import { useState } from 'react';
import { Mail, Lock, Eye, EyeOff, ArrowLeft } from 'lucide-react';
import { useAuth } from '../lib/auth';
import HardhatIcon from '../components/HardhatIcon';

type Mode = 'signin' | 'forgot';

export default function AuthPage() {
  const { signIn, resetPassword } = useAuth();
  const [mode, setMode] = useState<Mode>('signin');
  const [showPw, setShowPw] = useState(false);

  const [siEmail, setSiEmail] = useState('');
  const [siPassword, setSiPassword] = useState('');

  const [fpEmail, setFpEmail] = useState('');
  const [fpSent, setFpSent] = useState(false);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const resetForm = (m: Mode) => { setMode(m); setError(''); };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error } = await signIn(siEmail, siPassword);
    setLoading(false);
    if (error) {
      if (error.message.includes('Invalid login credentials')) setError('Invalid email or password.');
      else if (error.message.toLowerCase().includes('email not confirmed')) setError('Please verify your email before signing in.');
      else setError(error.message);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    const { error } = await resetPassword(fpEmail);
    setLoading(false);
    if (error) setError(error.message);
    else setFpSent(true);
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 flex items-center justify-center p-4">
      <div className="w-full max-w-md">
        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-amber-500 to-amber-600 flex items-center justify-center shadow-2xl">
            <HardhatIcon className="w-8 h-8 text-white" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-white">IronTrack PM</h1>
            <p className="text-sm text-slate-400">Maintenance &amp; Safety Management</p>
          </div>
        </div>

        <div className="bg-white rounded-2xl shadow-2xl overflow-hidden">
          <div className="p-7">

            {/* ── SIGN IN ── */}
            {mode === 'signin' && (
              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="mb-2">
                  <h2 className="text-xl font-bold text-slate-800">Welcome back</h2>
                  <p className="text-sm text-slate-500 mt-0.5">Sign in to your account</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Email</label>
                  <div className="relative">
                    <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email" required value={siEmail} onChange={(e) => setSiEmail(e.target.value)}
                      className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="you@company.com"
                      autoFocus
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
                  <div className="relative">
                    <Lock size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                    <input
                      type={showPw ? 'text' : 'password'} required value={siPassword} onChange={(e) => setSiPassword(e.target.value)}
                      className="w-full pl-9 pr-10 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                      placeholder="Your password"
                    />
                    <button type="button" onClick={() => setShowPw(!showPw)} className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600">
                      {showPw ? <EyeOff size={15} /> : <Eye size={15} />}
                    </button>
                  </div>
                </div>
                {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
                <button type="submit" disabled={loading}
                  className="w-full py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
                  {loading ? 'Signing in...' : 'Sign In'}
                </button>
                <button type="button" onClick={() => resetForm('forgot')}
                  className="w-full text-sm text-blue-600 hover:text-blue-700 font-medium text-center">
                  Forgot password?
                </button>
                <div className="border-t border-slate-100 pt-3">
                  <p className="text-xs text-slate-400 text-center">
                    Don't have an account? Contact your administrator.
                  </p>
                </div>
              </form>
            )}

            {/* ── FORGOT PASSWORD ── */}
            {mode === 'forgot' && (
              <div>
                <button onClick={() => resetForm('signin')} className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-700 mb-5 transition-colors">
                  <ArrowLeft size={15} /> Back to Sign In
                </button>
                {!fpSent ? (
                  <form onSubmit={handleForgotPassword} className="space-y-4">
                    <div>
                      <h2 className="text-lg font-bold text-slate-800 mb-1">Reset Password</h2>
                      <p className="text-sm text-slate-500 mb-4">Enter your email and we'll send a reset link.</p>
                      <label className="block text-sm font-medium text-slate-700 mb-1">Email Address</label>
                      <div className="relative">
                        <Mail size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                        <input type="email" required value={fpEmail} onChange={(e) => setFpEmail(e.target.value)}
                          className="w-full pl-9 pr-3 py-2.5 border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                          placeholder="you@company.com" />
                      </div>
                    </div>
                    {error && <p className="text-sm text-red-600 bg-red-50 px-3 py-2 rounded-lg">{error}</p>}
                    <button type="submit" disabled={loading}
                      className="w-full py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 disabled:opacity-50 transition-colors">
                      {loading ? 'Sending...' : 'Send Reset Link'}
                    </button>
                    <div className="border-t border-slate-100 pt-4">
                      <p className="text-xs text-slate-500 text-center">
                        Don't know your registered email?{' '}
                        <span className="font-medium">Contact your company administrator.</span>
                      </p>
                    </div>
                  </form>
                ) : (
                  <div className="text-center py-4">
                    <div className="w-16 h-16 rounded-full bg-blue-100 flex items-center justify-center mx-auto mb-4">
                      <Mail size={32} className="text-blue-500" />
                    </div>
                    <h3 className="text-lg font-bold text-slate-800 mb-2">Check Your Email</h3>
                    <p className="text-sm text-slate-500 mb-6">
                      If an account exists for <strong>{fpEmail}</strong>, a password reset link has been sent.
                    </p>
                    <button onClick={() => resetForm('signin')}
                      className="px-6 py-2.5 bg-blue-600 text-white text-sm font-semibold rounded-lg hover:bg-blue-700 transition-colors">
                      Back to Sign In
                    </button>
                  </div>
                )}
              </div>
            )}

          </div>
        </div>
        <p className="text-xs text-slate-500 text-center mt-4">IronTrack PM — Maintenance &amp; Safety System</p>
      </div>
    </div>
  );
}

import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { formatAuthErrorMessage } from '@/lib/supabase';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { AUTH_WALLPAPER } from '@/config/destinations';
import { Eye, EyeOff, Lock, Mail, Compass, PlaneTakeoff, AlertCircle } from 'lucide-react';

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { signInWithEmail, isConfigured } = useAuth();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!email || !password) {
      setErrorMessage('Please enter both your email address and password.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await signInWithEmail(email, password);
      if (error) {
        setErrorMessage(formatAuthErrorMessage(error));
      } else {
        navigate(from, { replace: true });
      }
    } catch (err: any) {
      setErrorMessage(formatAuthErrorMessage(err, 'An unexpected login error occurred.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 selection:bg-sage selection:text-white overflow-hidden">
      {/* Full-Screen Travel Photograph Background (preserved) */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-transform duration-1000 scale-105"
        style={{ backgroundImage: `url('${AUTH_WALLPAPER.url}')` }}
      />
      {/* Subtle Tint Overlay so the background image remains clearly visible and the white/beige card is crisp */}
      <div className="absolute inset-0 bg-charcoal/40 backdrop-blur-[2px]" />

      {/* Main Glassmorphic Card (White and Beige Theme) */}
      <div className="relative w-full max-w-md z-10 animate-in fade-in zoom-in-95 duration-500">
        <div className="backdrop-blur-xl bg-white/95 border border-beige-300 rounded-3xl p-8 sm:p-10 shadow-2xl shadow-charcoal/25">
          
          {/* Header */}
          <div className="text-center mb-8">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-sage text-white shadow-md shadow-sage/20 mb-4">
              <Compass className="w-8 h-8 animate-pulse" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal tracking-tight flex items-center justify-center gap-2">
              Your Next Adventure Starts Here <span className="text-xl">✈️</span>
            </h1>
            <p className="text-sm font-medium text-charcoal-muted mt-1.5">
              Plan smarter. Travel better.
            </p>
          </div>

          {!isConfigured && (
            <div className="mb-6 p-3.5 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
              <span>
                Supabase configuration pending. Add your Supabase URL & Key in <code>frontend/.env</code> to enable live cloud authentication.
              </span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-6 p-3.5 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-charcoal-muted mb-1.5 uppercase tracking-wider">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="traveler@example.com"
                  required
                  className="w-full bg-beige-50 border border-beige-300 rounded-xl pl-11 pr-4 py-3 text-sm text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold text-charcoal-muted uppercase tracking-wider">
                  Password
                </label>
                <a 
                  href="#forgot" 
                  onClick={(e) => { e.preventDefault(); alert('Password reset link will be sent via your configured Supabase email provider.'); }} 
                  className="text-xs font-semibold text-sage-700 hover:text-sage-800 transition-colors"
                >
                  Forgot?
                </a>
              </div>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full bg-beige-50 border border-beige-300 rounded-xl pl-11 pr-11 py-3 text-sm text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted hover:text-charcoal transition-colors"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-2 py-3.5 px-4 rounded-xl font-bold text-white bg-sage hover:bg-sage-600 shadow-sm active:scale-[0.99] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Sign In</span>
                  <PlaneTakeoff className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Social Divider */}
          <div className="relative my-6 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-beige-200" />
            </div>
            <span className="relative px-3 bg-white text-xs uppercase tracking-wider text-charcoal-muted font-semibold">
              or
            </span>
          </div>

          {/* Google OAuth Button */}
          <GoogleAuthButton label="Continue with Google" />

          {/* Footer Link */}
          <p className="text-center text-xs text-charcoal-muted mt-6">
            Don't have an account?{' '}
            <Link to="/signup" className="text-sage-700 hover:text-sage-800 font-bold hover:underline">
              Create an Account
            </Link>
          </p>

        </div>
      </div>
    </div>
  );
};

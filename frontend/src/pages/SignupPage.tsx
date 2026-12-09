import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { formatAuthErrorMessage } from '@/lib/supabase';
import { GoogleAuthButton } from '@/components/auth/GoogleAuthButton';
import { AUTH_WALLPAPER } from '@/config/destinations';
import { Eye, EyeOff, Lock, Mail, User as UserIcon, Compass, Sparkles, AlertCircle } from 'lucide-react';

export const SignupPage: React.FC = () => {
  const navigate = useNavigate();
  const { signUpWithEmail, isConfigured } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [agreedTerms, setAgreedTerms] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (!fullName.trim()) {
      setErrorMessage('Please enter your full name.');
      return;
    }
    if (!email.trim() || !password) {
      setErrorMessage('Please fill in all required fields.');
      return;
    }
    if (password.length < 6) {
      setErrorMessage('Password must be at least 6 characters long.');
      return;
    }
    if (password !== confirmPassword) {
      setErrorMessage('Passwords do not match. Please re-enter.');
      return;
    }
    if (!agreedTerms) {
      setErrorMessage('Please acknowledge the terms to create your account.');
      return;
    }

    setLoading(true);
    try {
      const { error } = await signUpWithEmail(email, password, fullName.trim());
      if (error) {
        setErrorMessage(formatAuthErrorMessage(error));
      } else {
        // Redirect to onboarding for personal preferences setup
        navigate('/onboarding', { replace: true });
      }
    } catch (err: any) {
      setErrorMessage(formatAuthErrorMessage(err, 'An unexpected error occurred during signup.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative min-h-screen w-full flex items-center justify-center p-4 selection:bg-sage selection:text-white overflow-hidden py-10">
      {/* Scenic Background (preserved) */}
      <div 
        className="absolute inset-0 bg-cover bg-center bg-no-repeat transition-transform duration-1000 scale-105"
        style={{ backgroundImage: `url('${AUTH_WALLPAPER.url}')` }}
      />
      <div className="absolute inset-0 bg-charcoal/40 backdrop-blur-[2px]" />

      {/* Glassmorphic Signup Card (White & Beige Theme) */}
      <div className="relative w-full max-w-md z-10 animate-in fade-in zoom-in-95 duration-500 my-auto">
        <div className="backdrop-blur-xl bg-white/95 border border-beige-300 rounded-3xl p-8 sm:p-10 shadow-2xl shadow-charcoal/25">
          
          {/* Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-sage text-white shadow-md shadow-sage/20 mb-3">
              <Compass className="w-8 h-8 animate-pulse" />
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-charcoal tracking-tight">
              Create Your Passport ✈️
            </h1>
            <p className="text-sm font-medium text-charcoal-muted mt-1">
              Join thousands of travelers planning with AI
            </p>
          </div>

          {!isConfigured && (
            <div className="mb-5 p-3 rounded-xl bg-amber-50 border border-amber-300 text-amber-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-amber-600" />
              <span>
                Supabase configuration pending. Add your Supabase credentials in <code>frontend/.env</code> to persist users in the cloud.
              </span>
            </div>
          )}

          {errorMessage && (
            <div className="mb-5 p-3 rounded-xl bg-rose-50 border border-rose-300 text-rose-900 text-xs flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-600" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div>
              <label className="block text-xs font-semibold text-charcoal-muted mb-1 uppercase tracking-wider">
                Full Name
              </label>
              <div className="relative">
                <UserIcon className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Aarav Sharma"
                  required
                  className="w-full bg-beige-50 border border-beige-300 rounded-xl pl-11 pr-4 py-2.5 text-sm text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-muted mb-1 uppercase tracking-wider">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="aarav@example.com"
                  required
                  className="w-full bg-beige-50 border border-beige-300 rounded-xl pl-11 pr-4 py-2.5 text-sm text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-muted mb-1 uppercase tracking-wider">
                Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  required
                  className="w-full bg-beige-50 border border-beige-300 rounded-xl pl-11 pr-11 py-2.5 text-sm text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted hover:text-charcoal"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-charcoal-muted mb-1 uppercase tracking-wider">
                Confirm Password
              </label>
              <div className="relative">
                <Lock className="w-5 h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-charcoal-muted" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                  className="w-full bg-beige-50 border border-beige-300 rounded-xl pl-11 pr-4 py-2.5 text-sm text-charcoal placeholder:text-charcoal-muted/60 focus:outline-none focus:ring-2 focus:ring-sage-500 focus:border-transparent transition-all"
                />
              </div>
            </div>

            <div className="flex items-center gap-2 pt-1">
              <input
                type="checkbox"
                id="terms"
                checked={agreedTerms}
                onChange={(e) => setAgreedTerms(e.target.checked)}
                className="w-4 h-4 rounded border-beige-300 text-sage focus:ring-sage-500 bg-beige-50"
              />
              <label htmlFor="terms" className="text-xs text-charcoal-muted select-none">
                I agree to personalized travel companion terms and privacy policy.
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full mt-3 py-3 px-4 rounded-xl font-bold text-white bg-sage hover:bg-sage-600 shadow-sm active:scale-[0.99] transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
            >
              {loading ? (
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
              ) : (
                <>
                  <span>Create Account</span>
                  <Sparkles className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          {/* Social Divider */}
          <div className="relative my-5 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-beige-200" />
            </div>
            <span className="relative px-3 bg-white text-xs uppercase tracking-wider text-charcoal-muted font-semibold">
              or
            </span>
          </div>

          {/* Google OAuth Button */}
          <GoogleAuthButton label="Sign up with Google" />

          {/* Footer Link */}
          <p className="text-center text-xs text-charcoal-muted mt-5">
            Already have an account?{' '}
            <Link to="/login" className="text-sage-700 hover:text-sage-800 font-bold hover:underline">
              Sign In
            </Link>
          </p>

        </div>
      </div>
    </div>
  );
};

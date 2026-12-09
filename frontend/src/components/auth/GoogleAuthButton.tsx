import React, { useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { formatAuthErrorMessage } from '@/lib/supabase';
import { Loader2 } from 'lucide-react';

interface GoogleAuthButtonProps {
  label?: string;
}

export const GoogleAuthButton: React.FC<GoogleAuthButtonProps> = ({ 
  label = 'Continue with Google' 
}) => {
  const { signInWithGoogle, isConfigured } = useAuth();
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGoogleClick = async () => {
    setErrorMsg(null);
    setLoading(true);

    try {
      if (!isConfigured) {
        setErrorMsg('Supabase is not configured with project credentials yet. See README for setup.');
        setLoading(false);
        return;
      }

      const { error } = await signInWithGoogle();
      if (error) {
        setErrorMsg(formatAuthErrorMessage(error, 'Google sign-in could not be completed.'));
      }
    } catch (err: any) {
      setErrorMsg(formatAuthErrorMessage(err, 'Unexpected OAuth error occurred.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <button
        type="button"
        onClick={handleGoogleClick}
        disabled={loading}
        className="w-full flex items-center justify-center gap-3 py-3 px-4 rounded-xl font-semibold text-charcoal bg-beige-50 hover:bg-beige-100 border border-beige-300 shadow-sm hover:border-beige-400 transition-all duration-200 disabled:opacity-50 disabled:cursor-not-allowed group"
      >
        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-sage-600" />
        ) : (
          <svg className="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
        )}
        <span className="text-charcoal group-hover:text-charcoal transition-colors">{label}</span>
      </button>

      {errorMsg && (
        <div className="mt-2 text-xs text-rose-900 bg-rose-50 border border-rose-300 rounded-lg p-2.5">
          {errorMsg}
        </div>
      )}
    </div>
  );
};

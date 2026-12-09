import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { supabase } from '@/lib/supabase';
import { apiClient } from '@/lib/apiClient';
import { Compass, AlertCircle } from 'lucide-react';

export const OAuthCallbackPage: React.FC = () => {
  const navigate = useNavigate();
  const { refreshProfile } = useAuth();
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let handled = false;

    const completeSessionAndRedirect = async (accessToken: string) => {
      if (handled) return;
      handled = true;

      try {
        await refreshProfile();
        const res = await apiClient.get('/auth/me', {
          headers: { Authorization: `Bearer ${accessToken}` },
        });
        const profile = res.data?.profile;
        if (profile && profile.onboarding_completed) {
          navigate('/dashboard', { replace: true });
        } else {
          navigate('/onboarding', { replace: true });
        }
      } catch (apiErr) {
        console.warn('Backend profile fetch failed after OAuth:', apiErr);
        navigate('/onboarding', { replace: true });
      }
    };

    const handleAuthCallback = async () => {
      // 1. Check for OAuth errors in URL query params or URL hash
      const searchParams = new URLSearchParams(window.location.search);
      const hashString = window.location.hash.startsWith('#') ? window.location.hash.substring(1) : window.location.hash;
      const hashParams = new URLSearchParams(hashString);

      const urlError = searchParams.get('error_description') || searchParams.get('error') ||
                       hashParams.get('error_description') || hashParams.get('error');
      if (urlError) {
        setErrorMsg(decodeURIComponent(urlError.replace(/\+/g, ' ')));
        return;
      }

      // 2. If PKCE code is in query string, exchange it for session
      const code = searchParams.get('code');
      if (code) {
        try {
          const { data, error } = await supabase.auth.exchangeCodeForSession(code);
          if (error) {
            setErrorMsg(error.message);
            return;
          }
          if (data?.session) {
            await completeSessionAndRedirect(data.session.access_token);
            return;
          }
        } catch (codeErr: any) {
          console.warn('PKCE exchange error, trying fallback getSession:', codeErr);
        }
      }

      // 3. Check existing session from hash or storage
      try {
        const { data: { session }, error } = await supabase.auth.getSession();
        if (error) {
          setErrorMsg(error.message);
          return;
        }

        if (session) {
          await completeSessionAndRedirect(session.access_token);
          return;
        }
      } catch (err: any) {
        setErrorMsg(err.message || 'Failed to complete OAuth sign-in.');
        return;
      }

      // 4. Fallback listener for auth state changes if session is still settling
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, newSession) => {
        if (newSession && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION' || event === 'TOKEN_REFRESHED')) {
          await completeSessionAndRedirect(newSession.access_token);
        }
      });

      // 5. Safety timeout: if no session settles after 4 seconds, prompt return to login
      const timeoutId = setTimeout(() => {
        if (!handled) {
          setErrorMsg('Authentication timed out or was canceled. Please return to login.');
        }
      }, 4000);

      return () => {
        subscription.unsubscribe();
        clearTimeout(timeoutId);
      };
    };

    handleAuthCallback();
  }, [navigate]);

  return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-4 text-center">
      {errorMsg ? (
        <div className="max-w-md p-6 rounded-2xl bg-slate-900 border border-rose-500/30 text-slate-100 shadow-xl">
          <AlertCircle className="w-12 h-12 text-rose-400 mx-auto mb-3" />
          <h2 className="text-xl font-bold text-white mb-2">Authentication Failed</h2>
          <p className="text-sm text-slate-400 mb-6">{errorMsg}</p>
          <button
            onClick={() => navigate('/login', { replace: true })}
            className="w-full py-2.5 px-4 rounded-xl bg-travel-600 hover:bg-travel-500 text-white font-medium transition-colors"
          >
            Return to Login
          </button>
        </div>
      ) : (
        <div className="flex flex-col items-center">
          <div className="relative flex items-center justify-center mb-6">
            <div className="w-16 h-16 rounded-full border-4 border-travel-500/20 border-t-travel-500 animate-spin" />
            <Compass className="w-8 h-8 text-travel-400 absolute animate-pulse" />
          </div>
          <h2 className="text-lg font-semibold text-white">Completing Your Sign-In...</h2>
          <p className="text-sm text-slate-400 mt-1">Connecting to your secure travel profile</p>
        </div>
      )}
    </div>
  );
};

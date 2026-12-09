import React from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { Compass, Loader2 } from 'lucide-react';

interface ProtectedRouteProps {
  children?: React.ReactNode;
  checkOnboarding?: boolean;
}

export const ProtectedRoute: React.FC<ProtectedRouteProps> = ({ 
  children, 
  checkOnboarding = false 
}) => {
  const { user, session, profile, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-100 p-4">
        <div className="relative flex items-center justify-center mb-6">
          <div className="w-20 h-20 rounded-full border-4 border-travel-500/20 border-t-travel-500 animate-spin" />
          <Compass className="w-10 h-10 text-travel-400 absolute animate-pulse" />
        </div>
        <h2 className="text-xl font-semibold tracking-wide text-white">Preparing Your Journey...</h2>
        <p className="text-sm text-slate-400 mt-2">Restoring your secure travel session</p>
      </div>
    );
  }

  if (!user || !session) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Redirect first-time users to onboarding if not yet completed and not already on onboarding page
  if (checkOnboarding && profile && !profile.onboarding_completed && location.pathname !== '/onboarding') {
    return <Navigate to="/onboarding" replace />;
  }

  return children ? <>{children}</> : null;
};

import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { ProtectedRoute } from '@/components/auth/ProtectedRoute';
import { Navbar } from '@/components/common/Navbar';

// Pages
import { LoginPage } from '@/pages/LoginPage';
import { SignupPage } from '@/pages/SignupPage';
import { OAuthCallbackPage } from '@/pages/OAuthCallbackPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { PlanTripPage } from '@/pages/PlanTripPage';
import { MyTripsPage } from '@/pages/MyTripsPage';
import { TripDetailPage } from '@/pages/TripDetailPage';
import { CompanionPage } from '@/pages/CompanionPage';
import { StoryPage } from '@/pages/StoryPage';
import { PreferencesPage } from '@/pages/PreferencesPage';

const AppLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const location = useLocation();
  const hideNavbarOn = ['/login', '/signup', '/auth/callback', '/onboarding'];
  const showNavbar = !hideNavbarOn.includes(location.pathname);

  return (
    <div className="min-h-screen flex flex-col bg-beige-100 text-charcoal">
      {showNavbar && <Navbar />}
      <main className="flex-1">
        {children}
      </main>
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppLayout>
          <Routes>
            {/* Public Auth Routes */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/signup" element={<SignupPage />} />
            <Route path="/auth/callback" element={<OAuthCallbackPage />} />

            {/* Protected Routes */}
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <OnboardingPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <DashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/plan"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <PlanTripPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/trips"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <MyTripsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/trips/:tripId"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <TripDetailPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/companion"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <CompanionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/companion/:tripId"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <CompanionPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/stories"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <StoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/stories/:tripId"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <StoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/preferences"
              element={
                <ProtectedRoute checkOnboarding={true}>
                  <PreferencesPage />
                </ProtectedRoute>
              }
            />

            {/* Default Fallback */}
            <Route path="/" element={<Navigate to="/dashboard" replace />} />
            <Route path="*" element={<Navigate to="/dashboard" replace />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from '@/contexts/AuthContext';
import { LoginPage } from '@/pages/LoginPage';
import { OnboardingPage } from '@/pages/OnboardingPage';
import { ImageWithFallback } from '@/components/common/ImageWithFallback';
import { formatAuthErrorMessage, supabase } from '@/lib/supabase';
import { apiClient } from '@/lib/apiClient';

const mockSupabaseConfig = vi.hoisted(() => ({ isConfigured: true }));

vi.mock('@/lib/supabase', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/supabase')>();
  return {
    ...actual,
    get isSupabaseConfigured() {
      return mockSupabaseConfig.isConfigured;
    },
  };
});

describe('Frontend Authentication and UI Components', () => {
  let apiGetSpy: any;

  beforeEach(() => {
    mockSupabaseConfig.isConfigured = true;
    apiGetSpy = vi.spyOn(apiClient, 'get').mockResolvedValue({ data: {} } as any);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders login screen with travel branding and input fields', async () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <LoginPage />
        </BrowserRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/Your (Journey|Next Adventure) Starts Here/i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/traveler@example.com/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Sign In/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Continue with Google/i })).toBeInTheDocument();
    expect(screen.queryByText(/Supabase configuration pending/i)).not.toBeInTheDocument();
  });

  it('renders configuration warning banner when Supabase env vars are missing', async () => {
    mockSupabaseConfig.isConfigured = false;
    render(
      <AuthProvider>
        <BrowserRouter>
          <LoginPage />
        </BrowserRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/Supabase configuration pending/i)).toBeInTheDocument();
  });

  it('renders onboarding preferences screen and allows option selection', async () => {
    render(
      <AuthProvider>
        <BrowserRouter>
          <OnboardingPage />
        </BrowserRouter>
      </AuthProvider>
    );

    expect(await screen.findByText(/personalize your travel experience/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save & Open Dashboard/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Skip for now/i })).toBeInTheDocument();

    // Verify travel styles
    expect(screen.getByRole('button', { name: /^Budget$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Comfort$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Luxury$/i })).toBeInTheDocument();
  });

  it('renders fallback representation when an image fails to load or is empty', () => {
    render(
      <ImageWithFallback
        src=""
        alt="Scenic Kerala Backwaters"
        fallbackText="Scenic Kerala Backwaters"
      />
    );

    expect(screen.getByText(/Scenic Kerala Backwaters/i)).toBeInTheDocument();
  });

  it('formats Supabase network fetch errors and credential errors cleanly', () => {
    expect(formatAuthErrorMessage({ message: 'Failed to fetch', name: 'AuthRetryableFetchError' })).toContain(
      'Unable to reach the Supabase authentication server'
    );
    expect(formatAuthErrorMessage({ message: 'Invalid login credentials' })).toBe(
      'Invalid email or password. Please verify and try again.'
    );
    expect(formatAuthErrorMessage({ message: 'Email not confirmed' })).toBe(
      'Your email has not been confirmed yet. Please check your inbox.'
    );
    expect(formatAuthErrorMessage({ message: 'User already registered' })).toBe(
      'An account with this email address already exists. Please log in.'
    );
  });

  it('displays actionable error message on Failed to fetch and invalid credentials, and navigates on valid login', async () => {
    const signInSpy = vi.spyOn(supabase.auth, 'signInWithPassword');
    apiGetSpy.mockResolvedValue({
      data: {
        user_id: 'u-1',
        email: 'traveler@example.com',
        profile: { id: 'u-1', full_name: 'Traveler', onboarding_completed: true }
      }
    } as any);

    render(
      <AuthProvider>
        <MemoryRouter initialEntries={['/login']}>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/dashboard" element={<div>Dashboard Loaded</div>} />
          </Routes>
        </MemoryRouter>
      </AuthProvider>
    );

    const emailInput = screen.getByPlaceholderText(/traveler@example.com/i);
    const passwordInput = screen.getByPlaceholderText(/••••••••/);
    const submitBtn = screen.getByRole('button', { name: /Sign In/i });

    // 1. Network / paused Supabase project error ("Failed to fetch")
    signInSpy.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { name: 'AuthRetryableFetchError', message: 'Failed to fetch', status: 0 } as any,
    });
    fireEvent.change(emailInput, { target: { value: 'traveler@example.com' } });
    fireEvent.change(passwordInput, { target: { value: 'secret123' } });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Unable to reach the Supabase authentication server/i)).toBeInTheDocument();
    });

    // 2. Invalid credentials error
    signInSpy.mockResolvedValueOnce({
      data: { user: null, session: null },
      error: { name: 'AuthApiError', message: 'Invalid login credentials', status: 400 } as any,
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Invalid email or password\. Please verify and try again\./i)).toBeInTheDocument();
    });

    // 3. Valid credentials flow -> calls /auth/me and navigates to /dashboard
    signInSpy.mockResolvedValueOnce({
      data: {
        user: { id: 'u-1', email: 'traveler@example.com' } as any,
        session: { access_token: 'mock-jwt', user: { id: 'u-1', email: 'traveler@example.com' } } as any,
      },
      error: null,
    });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByText(/Dashboard Loaded/i)).toBeInTheDocument();
    });
  });
});

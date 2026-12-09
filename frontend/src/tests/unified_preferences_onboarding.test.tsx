import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { PreferencesPage } from '../pages/PreferencesPage';
import { OnboardingPage } from '../pages/OnboardingPage';
import { apiClient } from '../lib/apiClient';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

const mockRefreshProfile = vi.fn();
const mockUpdateLocalProfile = vi.fn();

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'user_123', email: 'traveler@tripbuddy.test' },
    profile: { id: 'user_123', full_name: 'Aditi Rao', onboarding_completed: false },
    refreshProfile: mockRefreshProfile,
    updateLocalProfile: mockUpdateLocalProfile,
  }),
}));

describe('Unified Preferences and Onboarding Pages', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders onboarding mode with welcoming header, 4 smart preferences, and action buttons', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        travel_style: 'Comfort',
        interests: ['Nature', 'Food'],
        food_preferences: ['Vegetarian'],
        pace: 'Balanced',
        preferred_daily_budget: 'Comfortable',
        preferred_transportation: ['Taxi / Cab'],
        accommodation_style: 'Resort',
        travel_experience_priorities: [],
      },
    } as any);

    render(
      <BrowserRouter>
        <OnboardingPage />
      </BrowserRouter>
    );

    // Welcoming onboarding title
    expect(screen.getByText(/personalize your travel experience/i)).toBeInTheDocument();
    expect(screen.getByText(/Our AI uses these preferences to tailor balanced day plans/i)).toBeInTheDocument();

    // Full name and email
    expect(screen.getByPlaceholderText(/your full name/i)).toHaveValue('Aditi Rao');
    expect(screen.getByText(/Email: traveler@tripbuddy.test/i)).toBeInTheDocument();

    // 4 Smart Travel Preferences
    expect(screen.getByText(/Preferred Daily Budget/i)).toBeInTheDocument();
    expect(screen.getByText(/Preferred Transportation/i)).toBeInTheDocument();
    expect(screen.getByText(/Accommodation Style/i)).toBeInTheDocument();
    expect(screen.getByText(/Travel Experience Priority/i)).toBeInTheDocument();

    // Travel Experience Priority strictly 0 of 2 selected by default
    expect(screen.getByText(/0 of 2 selected/i)).toBeInTheDocument();

    // Onboarding buttons
    expect(screen.getByRole('button', { name: /Skip for now/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Save & Open Dashboard/i })).toBeInTheDocument();
    // Regular save preferences button should not exist
    expect(screen.queryByRole('button', { name: /^Save Preferences$/i })).not.toBeInTheDocument();
  });

  it('renders regular preferences page with Traveler Preferences header and Save Preferences button', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        travel_style: 'Comfort',
        interests: ['Nature', 'Food'],
        food_preferences: ['Vegetarian'],
        pace: 'Balanced',
        preferred_daily_budget: 'Moderate',
        travel_experience_priorities: [],
      },
    } as any);

    render(
      <BrowserRouter>
        <PreferencesPage isOnboarding={false} />
      </BrowserRouter>
    );

    // Regular preferences header
    expect(screen.getByText(/Traveler Preferences/i)).toBeInTheDocument();
    expect(screen.getByText(/Profile & Travel Style/i)).toBeInTheDocument();

    // Regular save button (no skip button)
    expect(screen.getByRole('button', { name: /Save Preferences/i })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Skip for now/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Save & Open Dashboard/i })).not.toBeInTheDocument();
  });

  it('submitting onboarding saves preferences, updates onboarding status, and redirects to dashboard', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: {} } as any);
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { success: true } } as any);
    vi.mocked(apiClient.put).mockResolvedValueOnce({ data: { full_name: 'Aditi Rao' } } as any);

    render(
      <BrowserRouter>
        <OnboardingPage />
      </BrowserRouter>
    );

    const saveBtn = screen.getByRole('button', { name: /Save & Open Dashboard/i });
    fireEvent.click(saveBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/preferences', expect.objectContaining({
        travel_style: expect.any(String),
        interests: expect.any(Array),
        food_preferences: expect.any(Array),
        preferred_daily_budget: expect.any(String),
        preferred_transportation: expect.any(Array),
      }));
      expect(mockUpdateLocalProfile).toHaveBeenCalledWith({ onboarding_completed: true });
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });
  });

  it('clicking Skip for now saves baseline preferences, updates onboarding status, and redirects to dashboard', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: {} } as any);
    vi.mocked(apiClient.post).mockResolvedValueOnce({ data: { success: true } } as any);

    render(
      <BrowserRouter>
        <OnboardingPage />
      </BrowserRouter>
    );

    const skipBtn = screen.getByRole('button', { name: /Skip for now/i });
    fireEvent.click(skipBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/preferences', expect.any(Object));
      expect(mockUpdateLocalProfile).toHaveBeenCalledWith({ onboarding_completed: true });
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard', { replace: true });
    });
  });
});

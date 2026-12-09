import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { PreferencesPage } from '../pages/PreferencesPage';
import { AuthProvider } from '../contexts/AuthContext';
import { apiClient } from '../lib/apiClient';

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'test_user', email: 'traveler@test.com' },
    profile: { id: 'test_user', full_name: 'Test Traveler' },
    refreshProfile: vi.fn(),
  }),
}));

describe('PreferencesPage - Travel Experience Priority Selection', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('initializes with 0 of 2 selected when user has no saved priorities', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        travel_style: 'Comfort',
        interests: ['Nature', 'Food'],
        food_preferences: ['Vegetarian'],
        pace: 'Balanced',
        preferred_daily_budget: 'Moderate',
        travel_experience_priorities: [], // Empty
      },
    } as any);

    render(
      <BrowserRouter>
        <PreferencesPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/0 of 2 selected/i)).toBeInTheDocument();
    });

    // Verify none of the priority buttons have the active style (bg-earth)
    const hiddenGemsBtn = screen.getByRole('button', { name: /Hidden gems/i });
    expect(hiddenGemsBtn).toBeInTheDocument();
    expect(hiddenGemsBtn.className).not.toContain('bg-earth');
  });

  it('updates count to 1 of 2 and 2 of 2, prevents 3rd selection, and allows deselection', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        travel_experience_priorities: [],
      },
    } as any);

    render(
      <BrowserRouter>
        <PreferencesPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/0 of 2 selected/i)).toBeInTheDocument();
    });

    const hiddenGemsBtn = screen.getByRole('button', { name: /Hidden gems/i });
    const localCultureBtn = screen.getByRole('button', { name: /Local culture/i });
    const photographyBtn = screen.getByRole('button', { name: /Photography spots/i });

    // 1. Select first option
    fireEvent.click(hiddenGemsBtn);
    expect(screen.getByText(/1 of 2 selected/i)).toBeInTheDocument();
    expect(hiddenGemsBtn.className).toContain('bg-earth');

    // 2. Select second option
    fireEvent.click(localCultureBtn);
    expect(screen.getByText(/2 of 2 selected/i)).toBeInTheDocument();
    expect(localCultureBtn.className).toContain('bg-earth');

    // 3. Attempt third option -> Should be blocked with warning
    fireEvent.click(photographyBtn);
    expect(screen.getByText(/2 of 2 selected/i)).toBeInTheDocument();
    expect(photographyBtn.className).not.toContain('bg-earth');
    expect(screen.getByText(/You can select up to 2 priorities/i)).toBeInTheDocument();

    // 4. Deselect first option
    fireEvent.click(hiddenGemsBtn);
    expect(screen.getByText(/1 of 2 selected/i)).toBeInTheDocument();
    expect(hiddenGemsBtn.className).not.toContain('bg-earth');
  });
});

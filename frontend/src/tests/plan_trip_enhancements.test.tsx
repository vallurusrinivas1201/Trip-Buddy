import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { BrowserRouter } from 'react-router-dom';
import { PlanTripPage } from '../pages/PlanTripPage';
import { apiClient } from '../lib/apiClient';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useLocation: () => ({ state: { prefilledDestination: 'Kerala' } }),
  };
});

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'user_123', email: 'aarav@tripbuddy.test' },
    profile: { id: 'user_123', full_name: 'Aarav Sharma', onboarding_completed: true },
  }),
}));

describe('PlanTripPage - Complete Enhancements', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sessionStorage.clear();
  });

  it('renders starting point, destination, route estimates, and transit options', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        travel_style: 'Comfort',
        preferred_daily_budget: 'Moderate',
        food_preferences: ['Vegetarian'],
        pace: 'Balanced',
      },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    // Starting Point and Destination inputs
    const startInput = screen.getByLabelText(/Starting Point/i);
    const destInput = screen.getByLabelText(/Destination/i);
    expect(startInput).toBeInTheDocument();
    expect(destInput).toBeInTheDocument();

    // Check prefilled destination
    expect(destInput).toHaveValue('Kerala');

    // Route Information card should be rendered
    await waitFor(() => {
      expect(screen.getByText(/Hyderabad → Kerala/i)).toBeInTheDocument();
      expect(screen.getByText(/Available Transit Modes/i)).toBeInTheDocument();
    });

    // Check available transit modes rendered
    expect(screen.getByRole('button', { name: /Flight/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Train/i })).toBeInTheDocument();
  });

  it('allows user to change transit mode and adjusts active selection', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Comfort' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Available Transit Modes/i)).toBeInTheDocument();
    });

    // Click Train transit option
    const trainBtn = screen.getByRole('button', { name: /Train/i });
    fireEvent.click(trainBtn);

    // Train button should now have the selected border / checkmark
    expect(trainBtn.className).toContain('border-sage');
  });

  it('renders adjustable travel style dropdown prefilled from preferences', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        travel_style: 'Luxury',
      },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    const styleSelect = await screen.findByRole('combobox', { name: /Trip Travel Style/i });
    expect(styleSelect).toBeInTheDocument();
    expect(styleSelect).toHaveValue('Luxury');

    // Change style to Budget for this trip
    fireEvent.change(styleSelect, { target: { value: 'Budget' } });
    expect(styleSelect).toHaveValue('Budget');
  });

  it('renders "Manage My Preferences" link and loaded preferences summary', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: {
        travel_style: 'Comfort',
        preferred_daily_budget: 'Moderate: ₹1,500–₹3,000 per day',
        food_preferences: ['Vegetarian', 'Local Food'],
        pace: 'Balanced',
      },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    expect(screen.getByRole('link', { name: /Manage My Preferences/i })).toHaveAttribute('href', '/preferences');

    await waitFor(() => {
      expect(screen.getByText(/Your Profile Preferences Loaded:/i)).toBeInTheDocument();
      expect(screen.getByText(/Active in AI Planning/i)).toBeInTheDocument();
    });
  });

  it('renders Accessibility or Health Considerations on every traveler card', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Comfort' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    const accessibilityInputs = screen.getAllByPlaceholderText(/Mobility needs, accessibility requirements, rest breaks/i);
    expect(accessibilityInputs.length).toBeGreaterThanOrEqual(2);

    // Enter special requirement for Traveler 1
    fireEvent.change(accessibilityInputs[0], { target: { value: 'Wheelchair access and low-step routes' } });
    expect(accessibilityInputs[0]).toHaveValue('Wheelchair access and low-step routes');

    // Traveler 2 remains separate
    expect(accessibilityInputs[1]).toHaveValue('');
    fireEvent.change(accessibilityInputs[1], { target: { value: 'Frequent rest breaks for senior citizen' } });
    expect(accessibilityInputs[1]).toHaveValue('Frequent rest breaks for senior citizen');
  });

  it('calculates duration and per-person daily budget properly', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Comfort' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    const startInput = screen.getByLabelText(/Departure Date/i);
    const endInput = screen.getByLabelText(/Return Date/i);

    // Set 5-day duration: 2026-11-10 to 2026-11-14
    fireEvent.change(startInput, { target: { value: '2026-11-10' } });
    fireEvent.change(endInput, { target: { value: '2026-11-14' } });

    // Duration statement should specify 5 Days inclusive
    expect(screen.getByText(/5 Days \(Departure to Return, inclusive\)/i)).toBeInTheDocument();

    // Budget helper should be present
    expect(screen.getByText(/Total budget for all travelers for the entire trip/i)).toBeInTheDocument();

    // With 2 travelers, 5 days, ₹35,000 budget -> ₹3,500/person/day
    expect(screen.getByText(/~₹3,500 \/ person \/ day/i)).toBeInTheDocument();
  });

  it('validates traveler display names before submission', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Comfort' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Group Travelers \(2\)/i)).toBeInTheDocument();
    });

    const nameInputs = screen.getAllByPlaceholderText(/e.g. Aarav/i);
    // Clear display name of traveler 1
    fireEvent.change(nameInputs[0], { target: { value: '' } });

    const submitBtn = screen.getByRole('button', { name: /(?:Create Trip & Generate Itinerary|Generate My Itinerary)/i });
    fireEvent.click(submitBtn);

    // Validation error should be displayed
    await waitFor(() => {
      expect(screen.getByText(/Traveler #1 requires a valid display name/i)).toBeInTheDocument();
    });
    expect(apiClient.post).not.toHaveBeenCalled();
  });

  it('shows confirmation modal before removing a traveler', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Comfort' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    const removeBtns = screen.getAllByTitle(/Remove traveler/i);
    expect(removeBtns.length).toBeGreaterThanOrEqual(1);

    // Click remove button on traveler 2
    fireEvent.click(removeBtns[0]);

    // Confirmation modal should appear
    expect(screen.getByText(/Remove Traveler\?/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Keep Traveler/i })).toBeInTheDocument();
    const confirmRemoveBtn = screen.getByRole('button', { name: /^Remove$/i });
    expect(confirmRemoveBtn).toBeInTheDocument();

    // Confirm removal
    fireEvent.click(confirmRemoveBtn);

    // Modal should close and traveler count decreases
    expect(screen.queryByText(/Remove Traveler\?/i)).not.toBeInTheDocument();
    expect(screen.getByText(/Group Travelers \(1\)/i)).toBeInTheDocument();
  });

  it('successfully submits trip with starting point, route transit, and accessibility details', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Comfort' },
    } as any);
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { id: 'new_trip_999' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    const submitBtn = screen.getByRole('button', { name: /(?:Create Trip & Generate Itinerary|Generate My Itinerary)/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/trips', expect.objectContaining({
        destination: expect.any(String),
        starting_point: expect.stringContaining('Hyderabad'),
        travel_style: expect.any(String),
        budget: expect.any(Number),
        travelers: expect.arrayContaining([
          expect.objectContaining({
            display_name: expect.any(String),
            age_group: expect.any(String),
            interests: expect.any(Array),
            food_preferences: expect.any(Array),
          })
        ])
      }));
      expect(mockNavigate).toHaveBeenCalledWith('/trips/new_trip_999');
    });
  });

  it('supports selecting and deselecting every transport mode (Flight, Train, Bus, Car)', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Comfort' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Available Transit Modes/i)).toBeInTheDocument();
    });

    // On Hyderabad to Kerala: Flight & Train are available
    const flightBtn = screen.getByRole('button', { name: /Domestic Flight/i });
    const trainBtn = screen.getByRole('button', { name: /^Train/i });

    // 1. Select Flight
    fireEvent.click(flightBtn);
    expect(flightBtn).toHaveAttribute('aria-pressed', 'true');
    expect(trainBtn).toHaveAttribute('aria-pressed', 'false');

    // 2. Click Flight again -> becomes deselected
    fireEvent.click(flightBtn);
    expect(flightBtn).toHaveAttribute('aria-pressed', 'false');
    expect(trainBtn).toHaveAttribute('aria-pressed', 'false');

    // 3. Select Train, then click Train again -> deselected
    fireEvent.click(trainBtn);
    expect(trainBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(trainBtn);
    expect(trainBtn).toHaveAttribute('aria-pressed', 'false');

    // 4. Select Flight then switch to Train
    fireEvent.click(flightBtn);
    expect(flightBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(trainBtn);
    expect(flightBtn).toHaveAttribute('aria-pressed', 'false');
    expect(trainBtn).toHaveAttribute('aria-pressed', 'true');

    // 5. Change destination to Bengaluru (distance allows Bus and Car)
    const destInput = screen.getByLabelText(/Destination/i);
    fireEvent.change(destInput, { target: { value: 'Bengaluru' } });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /^Bus/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Car \/ Taxi/i })).toBeInTheDocument();
    });

    const busBtn = screen.getByRole('button', { name: /^Bus/i });
    const carBtn = screen.getByRole('button', { name: /Car \/ Taxi/i });

    // 6. Select Bus, then click Bus again -> deselected
    fireEvent.click(busBtn);
    expect(busBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(busBtn);
    expect(busBtn).toHaveAttribute('aria-pressed', 'false');

    // 7. Select Car / Taxi, then click Car / Taxi again -> deselected
    fireEvent.click(carBtn);
    expect(carBtn).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(carBtn);
    expect(carBtn).toHaveAttribute('aria-pressed', 'false');
  });

  it('submits preferred_transportation as null when no mode is selected', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Comfort' },
    } as any);
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: { id: 'trip_no_transport_123' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Available Transit Modes/i)).toBeInTheDocument();
    });

    // Make sure no transport is selected (click train then click again to deselect if selected)
    const trainBtn = screen.getByRole('button', { name: /^Train/i });
    fireEvent.click(trainBtn);
    fireEvent.click(trainBtn);
    expect(trainBtn).toHaveAttribute('aria-pressed', 'false');

    const submitBtn = screen.getByRole('button', { name: /(?:Create Trip & Generate Itinerary|Generate My Itinerary)/i });
    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/trips', expect.objectContaining({
        preferred_transportation: null,
      }));
    });
  });

  it('handles international destinations with single mode and allows deselecting International Flight', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: { travel_style: 'Luxury' },
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    // Change destination to Paris
    const destInput = screen.getByLabelText(/Destination/i);
    fireEvent.change(destInput, { target: { value: 'Paris' } });

    await waitFor(() => {
      expect(screen.getByText(/International Route Corridor/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /International Flight/i })).toBeInTheDocument();
    });

    const intlFlightBtn = screen.getByRole('button', { name: /International Flight/i });
    
    // Select International Flight
    fireEvent.click(intlFlightBtn);
    expect(intlFlightBtn).toHaveAttribute('aria-pressed', 'true');

    // Click again to deselect
    fireEvent.click(intlFlightBtn);
    expect(intlFlightBtn).toHaveAttribute('aria-pressed', 'false');
  });

  it('displays empty profile state when user has no saved preferences', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({
      data: null,
    } as any);

    render(
      <BrowserRouter>
        <PlanTripPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/No profile preferences saved yet/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Set Preferences/i })).toBeInTheDocument();
    });
  });
});

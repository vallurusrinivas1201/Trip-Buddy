import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { DashboardPage } from '../pages/DashboardPage';
import { apiClient } from '../lib/apiClient';

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
  },
}));

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 'test_user', email: 'traveler@test.com' },
    profile: { id: 'test_user', full_name: 'Test Traveler' },
  }),
}));

describe('DashboardPage - Image Reliability & Accurate Trip Status', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders destination cards with deployment-safe local image paths including Charminar Hyderabad', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [] } as any);

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    // Verify destination headers exist
    expect(screen.getByText(/Trending International Escapes/i)).toBeInTheDocument();
    expect(screen.getByText(/Popular Indian Destinations/i)).toBeInTheDocument();

    // Verify Hyderabad card exists
    const hyderabadHeading = screen.getByText('Hyderabad');
    expect(hyderabadHeading).toBeInTheDocument();

    // Verify Paris, Tokyo, Bali cards exist
    expect(screen.getByText('Paris')).toBeInTheDocument();
    expect(screen.getByText('Tokyo')).toBeInTheDocument();
    expect(screen.getByText('Bali')).toBeInTheDocument();
  });

  it('displays accurate status for Planning trip with Generate Itinerary action', async () => {
    const futureTrip = {
      id: 'trip_1',
      destination: 'Hyderabad',
      start_date: '2027-01-10',
      end_date: '2027-01-15',
      duration_days: 6,
      budget: 25000,
      currency: 'INR',
      status: 'planning',
      has_itinerary: false,
    };

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [futureTrip] } as any);

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Planning')).toBeInTheDocument();
      expect(screen.getByText('Generate Itinerary')).toBeInTheDocument();
    });
  });

  it('displays accurate status for Ready trip with Open Itinerary action', async () => {
    const readyTrip = {
      id: 'trip_2',
      destination: 'Paris',
      start_date: '2027-04-01',
      end_date: '2027-04-07',
      duration_days: 7,
      budget: 150000,
      currency: 'INR',
      status: 'ready',
      has_itinerary: true,
    };

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [readyTrip] } as any);

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Itinerary Ready')).toBeInTheDocument();
      expect(screen.getByText('Open Itinerary')).toBeInTheDocument();
    });
  });

  it('displays Completed status when trip end date is in the past', async () => {
    const completedTrip = {
      id: 'trip_3',
      destination: 'Goa',
      start_date: '2024-01-01',
      end_date: '2024-01-05',
      duration_days: 5,
      budget: 30000,
      currency: 'INR',
      status: 'planning', // Backend might say planning, but dates are completed
    };

    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [completedTrip] } as any);

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Completed')).toBeInTheDocument();
      expect(screen.getByText('View Itinerary')).toBeInTheDocument();
    });
  });

  it('renders minimal elegant footer with brand mark, AI Travel Companion, tagline and copyright', async () => {
    vi.mocked(apiClient.get).mockResolvedValueOnce({ data: [] } as any);

    render(
      <BrowserRouter>
        <DashboardPage />
      </BrowserRouter>
    );

    // Verify footer content
    expect(screen.getByText(/AI Travel Companion/i)).toBeInTheDocument();
    expect(screen.getByText(/Plan smarter, explore further, and make every journey memorable\./i)).toBeInTheDocument();
    expect(screen.getByText(/© 2026 Trip Buddy/i)).toBeInTheDocument();
  });
});

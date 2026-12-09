import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { BrowserRouter } from 'react-router-dom';
import { ItineraryLoadingScreen } from '@/components/common/ItineraryLoadingScreen';
import { TripDetailPage } from '@/pages/TripDetailPage';
import { apiClient } from '@/lib/apiClient';

vi.mock('@/lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ tripId: 'test_trip_123' }),
  };
});

describe('Itinerary Loading Screen & Error Handling', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders ItineraryLoadingScreen with correct heading and description', () => {
    render(<ItineraryLoadingScreen />);

    expect(screen.getByRole('heading', { level: 2, name: /Please wait\.\.\./i })).toBeInTheDocument();
    expect(
      screen.getByText(/We're preparing your personalized travel itinerary\. This may take a few moments\./i)
    ).toBeInTheDocument();
    expect(screen.queryByText(/Synthesizing Your Grounded Itinerary/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Gemini AI is querying Supabase pgvector/i)).not.toBeInTheDocument();
  });

  it('displays loading screen while TripDetailPage is fetching and generating itinerary', async () => {
    // Keep post unresolved to inspect the loading state
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/trips/test_trip_123') {
        return Promise.resolve({
          data: {
            id: 'test_trip_123',
            destination: 'Kerala',
            duration_days: 3,
            budget: 25000,
            travelers: [{ display_name: 'Aarav', age_group: 'Adult', interests: ['Nature'], food_preferences: ['Vegetarian'] }],
          },
        } as any);
      }
      if (url === '/trips/test_trip_123/itinerary') {
        return Promise.reject(new Error('Not found'));
      }
      return Promise.reject(new Error('Unknown url'));
    });

    vi.mocked(apiClient.post).mockImplementation(() => new Promise(() => {}));

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    expect(await screen.findByRole('heading', { level: 2, name: /Please wait\.\.\./i })).toBeInTheDocument();
    expect(
      screen.getByText(/We're preparing your personalized travel itinerary\. This may take a few moments\./i)
    ).toBeInTheDocument();
  });

  it('displays generated itinerary on success', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/trips/test_trip_123') {
        return Promise.resolve({
          data: {
            id: 'test_trip_123',
            destination: 'Kerala',
            duration_days: 2,
            budget: 25000,
            travelers: [{ display_name: 'Aarav', age_group: 'Adult', interests: ['Nature'], food_preferences: ['Vegetarian'] }],
          },
        } as any);
      }
      if (url === '/trips/test_trip_123/itinerary') {
        return Promise.resolve({
          data: {
            id: 'itin_1',
            version: 1,
            trip_id: 'test_trip_123',
            structured_content: {
              trip_summary: 'Scenic Kerala Explorer',
              days: [
                {
                  day_number: 1,
                  date: '2026-11-01',
                  theme: 'Backwater Serenity',
                  title: 'Alleppey Cruise',
                  daily_estimated_cost: 6500,
                  activities: [
                    { time_slot: 'Morning', activity: 'Houseboat checkin', location: 'Alleppey', estimated_cost: 4000 }
                  ],
                  meals: []
                }
              ]
            }
          },
        } as any);
      }
      return Promise.reject(new Error('Unknown url'));
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Kerala Expedition/i)).toBeInTheDocument();
      expect(screen.getByText(/Alleppey Cruise/i)).toBeInTheDocument();
    });

    expect(screen.queryByText(/Please wait\.\.\./i)).not.toBeInTheDocument();
  });

  it('displays clear error message and retry button when itinerary generation fails', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/trips/test_trip_123') {
        return Promise.resolve({
          data: {
            id: 'test_trip_123',
            destination: 'Kerala',
            duration_days: 2,
            budget: 25000,
            travelers: [{ display_name: 'Aarav', age_group: 'Adult', interests: ['Nature'], food_preferences: ['Vegetarian'] }],
          },
        } as any);
      }
      if (url === '/trips/test_trip_123/itinerary') {
        return Promise.reject(new Error('Itinerary not generated'));
      }
      return Promise.reject(new Error('Unknown url'));
    });

    vi.mocked(apiClient.post).mockRejectedValueOnce({
      response: { data: { error: { message: 'AI generation service timeout. Please try again.' } } }
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    // Should stop loading and display clear error message
    await waitFor(() => {
      expect(screen.getByRole('heading', { level: 2, name: /Unable to Generate Itinerary/i })).toBeInTheDocument();
      expect(screen.getByText(/AI generation service timeout\. Please try again\./i)).toBeInTheDocument();
    });

    const retryBtn = screen.getByRole('button', { name: /Try Again/i });
    expect(retryBtn).toBeInTheDocument();

    // Now test retry
    vi.mocked(apiClient.post).mockResolvedValueOnce({
      data: {
        id: 'itin_recovered',
        version: 1,
        trip_id: 'test_trip_123',
        structured_content: {
          trip_summary: 'Recovered Journey',
          days: [
            {
              day_number: 1,
              date: '2026-11-01',
              title: 'Munnar Tea Gardens',
              daily_estimated_cost: 3000,
              activities: [],
              meals: []
            }
          ]
        }
      }
    } as any);

    fireEvent.click(retryBtn);

    // After retry succeeds, itinerary displays
    await waitFor(() => {
      expect(screen.getByText(/Munnar Tea Gardens/i)).toBeInTheDocument();
    });
  });
});

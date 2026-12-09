import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { TripDetailPage } from '../pages/TripDetailPage';
import { apiClient } from '../lib/apiClient';

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useParams: () => ({ tripId: 'test-trip-123' }),
  };
});

describe('TripDetailPage - Complete Functional Enhancements', () => {
  const mockTrip = {
    id: 'test-trip-123',
    user_id: 'user-abc',
    destination: 'Dubai',
    starting_point: 'Mumbai',
    start_date: '2026-12-15',
    end_date: '2026-12-19',
    duration_days: 5,
    budget: 120000,
    currency: 'INR',
    travelers: [
      { id: 't1', display_name: 'Alex', age_group: 'Adult', interests: ['Culture'], food_preferences: ['Vegetarian'] },
      { id: 't2', display_name: 'Jordan', age_group: 'Adult', interests: ['Adventure'], food_preferences: ['Non-vegetarian'] },
    ],
  };

  const mockOverBudgetItinerary = {
    id: 'itin-1',
    trip_id: 'test-trip-123',
    version: 1,
    summary: 'A 5-day adventure in Dubai',
    budget_estimate: {
      transportation: 25000,
      accommodation: 45000,
      food: 30000,
      activities: 26000,
      buffer: 0,
      total_estimated: 126000,
      total_budget: 120000,
      remaining_balance: -6000,
      is_over_budget: true,
      cost_saving_suggestions: ['Itinerary is currently ₹6,000 over target budget.'],
    },
    structured_content: {
      trip_summary: 'A 5-day adventure in Dubai',
      destination: 'Dubai',
      duration_days: 5,
      traveler_count: 2,
      budget_breakdown: {
        transportation: 25000,
        accommodation: 45000,
        food: 30000,
        activities: 26000,
        buffer: 0,
        total_estimated: 126000,
        total_budget: 120000,
        remaining_balance: -6000,
        is_over_budget: true,
        cost_saving_suggestions: ['Itinerary is currently ₹6,000 over target budget.'],
      },
      days: [
        {
          day_number: 1,
          date: '2026-12-15',
          title: 'Dubai Historic Creek & Souks',
          theme: 'Culture',
          daily_estimated_cost: 2000,
          activities: [
            {
              time_slot: 'Morning',
              activity: 'Visit Dubai Museum & Al Fahidi Historical Fort',
              location: 'Al Fahidi, Dubai',
              estimated_cost: 500,
              duration_hours: '2 hrs',
              opening_hours: '8:30 AM - 8:30 PM (Check locally)',
              booking_advice: 'On-spot entry tickets',
              accessibility_notes: 'Paved pathways with ramp access',
              is_budget_friendly: true,
            },
          ],
          meals: [
            {
              meal_type: 'Lunch',
              suggestion: 'Authentic Emirati Vegetable Stew',
              cuisine_type: 'Emirati',
              is_vegetarian: true,
              estimated_cost: 350,
              suitable_for: 'Suitable for Alex — Vegetarian (Enjoyed by all)',
              dietary_tags: ['Vegetarian', 'Locally Sourced'],
            },
          ],
        },
      ],
    },
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('displays actionable Optimize My Budget button when over budget and budget categories sum strictly to total_estimated', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-123/itinerary')) {
        return Promise.resolve({ data: mockOverBudgetItinerary });
      }
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    // Wait for trip to load
    await waitFor(() => {
      expect(screen.getByText(/Dubai Expedition/i)).toBeInTheDocument();
    });

    // Check budget numbers
    expect(screen.getByText('₹1,26,000')).toBeInTheDocument(); // Estimated total
    expect(screen.getByText(/Over Budget by ₹6,000/i)).toBeInTheDocument();

    // Check category values: 25k, 45k, 30k, 26k sum strictly to 126k
    expect(screen.getByText('₹25,000')).toBeInTheDocument(); // Transport
    expect(screen.getByText('₹45,000')).toBeInTheDocument(); // Stay
    expect(screen.getByText('₹30,000')).toBeInTheDocument(); // Dining
    expect(screen.getByText('₹26,000')).toBeInTheDocument(); // Activities

    // "Optimize My Budget" button must be visible
    const optimizeBtn = screen.getByRole('button', { name: /Optimize My Budget/i });
    expect(optimizeBtn).toBeInTheDocument();
  });

  it('renders Google Maps navigation link, duration, opening hours, and individual dietary suitability badge', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-123/itinerary')) {
        return Promise.resolve({ data: mockOverBudgetItinerary });
      }
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Visit Dubai Museum & Al Fahidi Historical Fort/i)).toBeInTheDocument();
    });

    // Activity and Restaurant Map links check
    const mapLink = screen.getByRole('link', { name: /^Map$/i });
    expect(mapLink).toHaveAttribute('href');
    expect(mapLink.getAttribute('href')).toContain('google.com/maps/search');
    expect(mapLink.getAttribute('href')).toContain('Al%20Fahidi%2C%20Dubai');

    const restaurantMapLink = screen.getByRole('link', { name: /View on Map/i });
    expect(restaurantMapLink).toHaveAttribute('href');
    expect(restaurantMapLink.getAttribute('href')).toContain('google.com/maps/search');

    // Activity meta check
    expect(screen.getByText('2 hrs')).toBeInTheDocument();
    expect(screen.getByText(/8:30 AM - 8:30 PM/i)).toBeInTheDocument();
    expect(screen.getByText(/On-spot entry tickets/i)).toBeInTheDocument();

    // Individual traveler dietary suitability check
    expect(screen.getByText(/Suitable for Alex — Vegetarian/i)).toBeInTheDocument();
  });

  it('synchronizes trip duration dynamically in real-time when conversational modifier changes duration', async () => {
    const mock3DayTrip = {
      ...mockTrip,
      duration_days: 3,
      end_date: '2026-12-17',
    };

    const mock3DayItinerary = {
      ...mockOverBudgetItinerary,
      version: 2,
      structured_content: {
        ...mockOverBudgetItinerary.structured_content,
        duration_days: 3,
        days: [
          mockOverBudgetItinerary.structured_content.days[0],
          { ...mockOverBudgetItinerary.structured_content.days[0], day_number: 2, date: '2026-12-16' },
          { ...mockOverBudgetItinerary.structured_content.days[0], day_number: 3, date: '2026-12-17' },
        ],
      },
    };

    let tripFetchCount = 0;
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-123/itinerary')) {
        return Promise.resolve({ data: mockOverBudgetItinerary });
      }
      tripFetchCount++;
      // Return 3-day trip after modification
      return Promise.resolve({ data: tripFetchCount > 1 ? mock3DayTrip : mockTrip });
    });

    vi.mocked(apiClient.post).mockResolvedValue({ data: mock3DayItinerary });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/5 Days \(2026-12-15 to 2026-12-19\)/i)).toBeInTheDocument();
    });

    // Type duration change instruction
    const input = screen.getByPlaceholderText(/Make my five-day trip/i);
    fireEvent.change(input, { target: { value: 'Change to 3 days' } });

    const modifyBtn = screen.getByRole('button', { name: /Modify/i });
    fireEvent.click(modifyBtn);

    // Verify modify API was called
    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith(
        '/trips/test-trip-123/itinerary/modify',
        { instruction: 'Change to 3 days' }
      );
    });

    // Verify trip was re-fetched to update duration badge in real time
    await waitFor(() => {
      expect(screen.getByText(/3 Days \(2026-12-15 to 2026-12-17\)/i)).toBeInTheDocument();
    });
  });

  it('renders update success confirmation and highlighted AI modification summary below modify button and updates budget engine', async () => {
    const mockModifiedSummaryText =
      'Updated to a 5-day itinerary with total trip dining cost adjusted to exact 20,000 INR (4,000 INR per day across 2 travelers), maintaining a balance of culture, nature, and food in Dubai within budget discipline.';

    const mockBudgetUpdatedItinerary = {
      ...mockOverBudgetItinerary,
      version: 3,
      summary: mockModifiedSummaryText,
      budget_estimate: {
        transportation: 22000,
        accommodation: 35000,
        food: 20000,
        activities: 15000,
        buffer: 0,
        total_estimated: 92000,
        total_budget: 120000,
        remaining_balance: 28000,
        is_over_budget: false,
        cost_saving_suggestions: ['Applied budget optimization: reduced activity and stay costs.'],
      },
      structured_content: {
        ...mockOverBudgetItinerary.structured_content,
        trip_summary: mockModifiedSummaryText,
        budget_breakdown: {
          transportation: 22000,
          accommodation: 35000,
          food: 20000,
          activities: 15000,
          buffer: 0,
          total_estimated: 92000,
          total_budget: 120000,
          remaining_balance: 28000,
          is_over_budget: false,
          cost_saving_suggestions: ['Applied budget optimization: reduced activity and stay costs.'],
        },
      },
    };

    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-123/itinerary')) {
        return Promise.resolve({ data: mockOverBudgetItinerary });
      }
      return Promise.resolve({ data: mockTrip });
    });

    vi.mocked(apiClient.post).mockResolvedValue({ data: mockBudgetUpdatedItinerary });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('₹1,26,000')).toBeInTheDocument();
    });

    // Check normal trip overview at the top banner
    expect(screen.getByText(/Futuristic Skyline, Desert Safaris/i)).toBeInTheDocument();

    const input = screen.getByPlaceholderText(/Make my five-day trip/i);
    fireEvent.change(input, { target: { value: 'Reduce my budget and suggest cheaper activities' } });

    const modifyBtn = screen.getByRole('button', { name: /Modify/i });
    fireEvent.click(modifyBtn);

    // 1. Verify exact success confirmation message appears
    await waitFor(() => {
      expect(screen.getByText('✓ Your itinerary has been updated successfully!')).toBeInTheDocument();
    });

    // 2. Verify success confirmation is inside the Conversational Modification section
    const modSection = screen.getByText('Conversational Itinerary Modification').closest('section');
    expect(modSection).toBeInTheDocument();
    expect(modSection).toHaveTextContent('✓ Your itinerary has been updated successfully!');

    // 3. Verify highlighted AI modification summary appears immediately below success confirmation
    expect(modSection).toHaveTextContent(mockModifiedSummaryText);

    // 4. Verify summary does NOT appear at the top hero banner
    const topHeading = screen.getByRole('heading', { level: 1, name: /Dubai Expedition/i });
    const topBanner = topHeading.closest('div');
    expect(topBanner).toHaveTextContent(/Futuristic Skyline, Desert Safaris/i);
    expect(topBanner).not.toHaveTextContent(mockModifiedSummaryText);

    // 5. Verify the bottom highlighted summary heading exists
    const bottomSummaryHeading = screen.getByRole('heading', { level: 4, name: /Dubai Expedition/i });
    expect(bottomSummaryHeading).toBeInTheDocument();

    // 6. Check that Budget Engine updated immediately
    await waitFor(() => {
      expect(screen.getByText('₹92,000')).toBeInTheDocument();
      expect(screen.getByText('₹22,000')).toBeInTheDocument(); // Transport
      expect(screen.getByText('₹35,000')).toBeInTheDocument(); // Stay
      expect(screen.getByText('₹20,000')).toBeInTheDocument(); // Dining
      expect(screen.getByText('₹15,000')).toBeInTheDocument(); // Activities
      expect(screen.getByText(/Buffer \/ Remaining: ₹28,000/i)).toBeInTheDocument();
    });
  });

  it('renders inline error message below modify input when modification request fails and hides success message and summary', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-123/itinerary')) {
        return Promise.resolve({ data: mockOverBudgetItinerary });
      }
      return Promise.resolve({ data: mockTrip });
    });

    vi.mocked(apiClient.post).mockRejectedValue(new Error('Server error: unable to update itinerary.'));

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Dubai Expedition/i)).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Make my five-day trip/i);
    fireEvent.change(input, { target: { value: 'Invalid modification instruction' } });

    const modifyBtn = screen.getByRole('button', { name: /Modify/i });
    fireEvent.click(modifyBtn);

    // Verify inline error message is rendered
    await waitFor(() => {
      expect(screen.getByText(/Server error: unable to update itinerary./i)).toBeInTheDocument();
    });

    const modSection = screen.getByText('Conversational Itinerary Modification').closest('section');
    expect(modSection).toHaveTextContent(/Server error: unable to update itinerary./i);
    // Success message and false summary must NOT be present
    expect(screen.queryByText('✓ Your itinerary has been updated successfully!')).not.toBeInTheDocument();
  });
});

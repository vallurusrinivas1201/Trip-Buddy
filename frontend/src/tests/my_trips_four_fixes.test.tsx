import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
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
    useParams: () => ({ tripId: 'test-trip-4-fixes' }),
  };
});

describe('My Trips Page - Four Remaining Fixes', () => {
  const mockTrip = {
    id: 'test-trip-4-fixes',
    user_id: 'user-xyz',
    destination: 'Kerala',
    starting_point: 'Bengaluru',
    start_date: '2026-12-15',
    end_date: '2026-12-19',
    duration_days: 5,
    budget: 120000,
    currency: 'INR',
    travelers: [
      { id: 't1', display_name: 'Alex', age_group: 'Adult', interests: ['Culture', 'Nature'], food_preferences: ['Vegetarian'] },
      { id: 't2', display_name: 'Jordan', age_group: 'Adult', interests: ['Adventure', 'Food'], food_preferences: ['Non-vegetarian'] },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('Issue 1: Removes unexplained standalone 0 in Budget Engine when buffer is 0', async () => {
    const mockItineraryZeroBuffer = {
      id: 'itin-zero-buf',
      trip_id: 'test-trip-4-fixes',
      version: 1,
      summary: 'Kerala backwaters and cultural tour',
      budget_estimate: {
        transportation: 26400,
        accommodation: 42000,
        food: 17620,
        activities: 5075,
        buffer: 0, // buffer is 0!
        total_estimated: 91095,
        total_budget: 120000,
        remaining_balance: 28905,
        is_over_budget: false,
        cost_saving_suggestions: ['Itinerary is within budget, with ₹28,905 remaining.'],
      },
      structured_content: {
        trip_summary: 'Kerala backwaters and cultural tour',
        destination: 'Kerala',
        duration_days: 5,
        traveler_count: 2,
        budget_breakdown: {
          transportation: 26400,
          accommodation: 42000,
          food: 17620,
          activities: 5075,
          buffer: 0,
          total_estimated: 91095,
          total_budget: 120000,
          remaining_balance: 28905,
          is_over_budget: false,
          cost_saving_suggestions: ['Itinerary is within budget, with ₹28,905 remaining.'],
        },
        days: [],
      },
    };

    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-4-fixes/itinerary')) {
        return Promise.resolve({ data: mockItineraryZeroBuffer });
      }
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Cost Allocation & Validation/i)).toBeInTheDocument();
    });

    // Locate Budget Engine container
    const budgetHeading = screen.getByText(/Cost Allocation & Validation/i);
    const budgetContainer = budgetHeading.closest('div.bg-white') as HTMLElement;
    expect(budgetContainer).toBeInTheDocument();

    // Check that there is NO standalone "0" rendered in the Budget Engine container
    const zeroElements = within(budgetContainer).queryAllByText(/^0$/);
    expect(zeroElements).toHaveLength(0);

    // Buffer / Contingency card should NOT be shown when buffer is 0
    expect(within(budgetContainer).queryByText(/Buffer \/ Contingency/i)).not.toBeInTheDocument();

    // The other 4 valid categories must still be present
    expect(within(budgetContainer).getByText('Stay')).toBeInTheDocument();
    expect(within(budgetContainer).getByText('Transport')).toBeInTheDocument();
    expect(within(budgetContainer).getByText('Dining')).toBeInTheDocument();
    expect(within(budgetContainer).getByText('Activities')).toBeInTheDocument();
  });

  it('Issue 1: Renders Buffer / Contingency card when buffer is greater than 0', async () => {
    const mockItineraryWithBuffer = {
      id: 'itin-with-buf',
      trip_id: 'test-trip-4-fixes',
      version: 1,
      summary: 'Trip with buffer',
      budget_estimate: {
        transportation: 25000,
        accommodation: 40000,
        food: 20000,
        activities: 10000,
        buffer: 5000, // buffer is 5000!
        total_estimated: 100000,
        total_budget: 120000,
        remaining_balance: 20000,
        is_over_budget: false,
        cost_saving_suggestions: ['Itinerary is within budget, with ₹20,000 remaining.'],
      },
      structured_content: {
        trip_summary: 'Trip with buffer',
        destination: 'Kerala',
        duration_days: 5,
        traveler_count: 2,
        budget_breakdown: {
          transportation: 25000,
          accommodation: 40000,
          food: 20000,
          activities: 10000,
          buffer: 5000,
          total_estimated: 100000,
          total_budget: 120000,
          remaining_balance: 20000,
          is_over_budget: false,
          cost_saving_suggestions: ['Itinerary is within budget, with ₹20,000 remaining.'],
        },
        days: [],
      },
    };

    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-4-fixes/itinerary')) {
        return Promise.resolve({ data: mockItineraryWithBuffer });
      }
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Buffer \/ Contingency/i)).toBeInTheDocument();
    });

    expect(screen.getByText('₹5,000')).toBeInTheDocument();
  });

  it('Issue 2: Standardizes INR currency formatting for fractional numbers without rounding contradictions', async () => {
    const mockItineraryFractional = {
      id: 'itin-frac',
      trip_id: 'test-trip-4-fixes',
      version: 1,
      summary: 'Fractional budget test',
      budget_estimate: {
        transportation: 26400,
        accommodation: 42000,
        food: 14600,
        activities: 1400.5,
        buffer: 0,
        total_estimated: 84400.5,
        total_budget: 120000,
        remaining_balance: 35599.5,
        is_over_budget: false,
        cost_saving_suggestions: ['Itinerary is within budget, with ₹35,599.50 remaining.'],
      },
      structured_content: {
        trip_summary: 'Fractional budget test',
        destination: 'Kerala',
        duration_days: 5,
        traveler_count: 2,
        budget_breakdown: {
          transportation: 26400,
          accommodation: 42000,
          food: 14600,
          activities: 1400.5,
          buffer: 0,
          total_estimated: 84400.5,
          total_budget: 120000,
          remaining_balance: 35599.5,
          is_over_budget: false,
          cost_saving_suggestions: ['Itinerary is within budget, with ₹35,599.50 remaining.'],
        },
        days: [
          {
            day_number: 1,
            date: '2026-12-15',
            title: 'Kochi Arrival',
            theme: 'Heritage',
            daily_estimated_cost: 1400.5,
            activities: [
              {
                time_slot: 'Morning',
                activity: 'Heritage Fort Tour',
                location: 'Fort Kochi',
                estimated_cost: 1400.5,
                duration_hours: '2 hrs',
                opening_hours: '9:00 AM - 5:00 PM',
                booking_advice: 'Advance booking recommended',
                accessibility_notes: 'Ground floor ramp access',
              },
            ],
            meals: [
              {
                meal_type: 'Lunch',
                suggestion: 'Appam and Veg Stew',
                cuisine_type: 'Kerala Cuisine',
                is_vegetarian: true,
                estimated_cost: 250.5,
                suitable_for: 'Suitable for Alex — Vegetarian',
                dietary_tags: ['Vegetarian', 'Locally Sourced'],
              },
            ],
          },
        ],
      },
    };

    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-4-fixes/itinerary')) {
        return Promise.resolve({ data: mockItineraryFractional });
      }
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getAllByText('₹1,400.50').length).toBeGreaterThanOrEqual(1); // Activities & Day cost
    });

    // Category costs & estimated total with 2 decimals
    expect(screen.getByText('₹84,400.50')).toBeInTheDocument(); // Estimated total
    expect(screen.getByText(/Buffer \/ Remaining: ₹35,599.50/i)).toBeInTheDocument(); // Buffer/remaining

    // Whole number target budget has no trailing zeros
    expect(screen.getByText('₹1,20,000')).toBeInTheDocument();

    // Cost saving suggestion doesn't contradict with rounded 35,600
    expect(screen.getByText(/with ₹35,599.50 remaining/i)).toBeInTheDocument();
    expect(screen.queryByText(/with ₹35,600 remaining/i)).not.toBeInTheDocument();

    // Day cost and meal estimate
    expect(screen.getByText('₹250.50')).toBeInTheDocument();
  });

  it('Issue 3: Renders accurate dietary compatibility labels without false assumptions', async () => {
    const mockItineraryMeals = {
      id: 'itin-meals',
      trip_id: 'test-trip-4-fixes',
      version: 1,
      summary: 'Dietary compatibility test',
      budget_estimate: {
        transportation: 10000,
        accommodation: 20000,
        food: 10000,
        activities: 5000,
        buffer: 0,
        total_estimated: 45000,
        total_budget: 120000,
        remaining_balance: 75000,
        is_over_budget: false,
        cost_saving_suggestions: [],
      },
      structured_content: {
        trip_summary: 'Dietary compatibility test',
        destination: 'Kerala',
        duration_days: 1,
        traveler_count: 2,
        budget_breakdown: {
          transportation: 10000,
          accommodation: 20000,
          food: 10000,
          activities: 5000,
          buffer: 0,
          total_estimated: 45000,
          total_budget: 120000,
          remaining_balance: 75000,
          is_over_budget: false,
          cost_saving_suggestions: [],
        },
        days: [
          {
            day_number: 1,
            date: '2026-12-15',
            title: 'Culinary Flavors of Kerala',
            theme: 'Food & Culture',
            daily_estimated_cost: 800,
            activities: [],
            meals: [
              {
                meal_type: 'Breakfast',
                suggestion: 'Warm Appam with Coconut Milk Vegetable Stew',
                cuisine_type: 'Kerala Cuisine',
                is_vegetarian: true,
                estimated_cost: 150,
                suitable_for: 'Vegetarian option — suitable for both travelers',
                dietary_tags: ['Vegetarian', 'Locally Sourced'],
              },
              {
                meal_type: 'Lunch',
                suggestion: 'Traditional Kerala Sadya on banana leaf',
                cuisine_type: 'Kerala Traditional',
                is_vegetarian: true,
                estimated_cost: 250,
                suitable_for: 'Suitable for Alex — Vegetarian',
                dietary_tags: ['Vegetarian', 'Locally Sourced'],
              },
              {
                meal_type: 'Dinner',
                suggestion: 'Authentic Malabar Fish Curry & Parotta',
                cuisine_type: 'Malabar Coast',
                is_vegetarian: false,
                estimated_cost: 400,
                suitable_for: 'Non-vegetarian option — suitable for Jordan',
                dietary_tags: ['Non-vegetarian', 'Regional Specialty'],
              },
            ],
          },
        ],
      },
    };

    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-4-fixes/itinerary')) {
        return Promise.resolve({ data: mockItineraryMeals });
      }
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText('Vegetarian option — suitable for both travelers')).toBeInTheDocument();
    });

    // Check individual traveler labels
    expect(screen.getByText('Suitable for Alex — Vegetarian')).toBeInTheDocument();
    expect(screen.getByText('Non-vegetarian option — suitable for Jordan')).toBeInTheDocument();

    // Verify "(Enjoyed by all)" assumption is completely absent
    expect(screen.queryByText(/Enjoyed by all/i)).not.toBeInTheDocument();

    // Verify restaurant ingredient confirmation advisory is displayed
    const advisories = screen.getAllByText(/Please verify daily ingredients and preparation directly with the restaurant/i);
    expect(advisories.length).toBeGreaterThan(0);
  });

  it('Issue 4: Improves activity accuracy and handles unverified generic defaults responsibly', async () => {
    const mockItineraryActivities = {
      id: 'itin-acts',
      trip_id: 'test-trip-4-fixes',
      version: 1,
      summary: 'Activities accuracy test',
      budget_estimate: {
        transportation: 10000,
        accommodation: 20000,
        food: 10000,
        activities: 5000,
        buffer: 0,
        total_estimated: 45000,
        total_budget: 120000,
        remaining_balance: 75000,
        is_over_budget: false,
        cost_saving_suggestions: [],
      },
      structured_content: {
        trip_summary: 'Activities accuracy test',
        destination: 'Kerala',
        duration_days: 1,
        traveler_count: 2,
        budget_breakdown: {
          transportation: 10000,
          accommodation: 20000,
          food: 10000,
          activities: 5000,
          buffer: 0,
          total_estimated: 45000,
          total_budget: 120000,
          remaining_balance: 75000,
          is_over_budget: false,
          cost_saving_suggestions: [],
        },
        days: [
          {
            day_number: 1,
            date: '2026-12-15',
            title: 'Varied Activity Testing',
            theme: 'Exploration',
            daily_estimated_cost: 500,
            activities: [
              {
                time_slot: 'Morning',
                activity: 'Scenic Waterfall Viewpoint',
                location: 'Kochi Highway',
                estimated_cost: 0,
                duration_hours: '1 hr',
                // Legacy generic strings that should NOT be shown as confirmed facts
                opening_hours: '9:00 AM - 6:00 PM (Check locally)',
                booking_advice: 'On-spot tickets available',
                accessibility_notes: 'Step-free access & paved pathways',
                is_budget_friendly: true,
              },
              {
                time_slot: 'Afternoon',
                activity: 'KDHP Tea Museum Tour',
                location: 'Munnar',
                estimated_cost: 150,
                duration_hours: '1.5 hrs',
                opening_hours: '9:00 AM - 5:00 PM (Closed Mondays)',
                booking_advice: 'Advance online booking recommended',
                accessibility_notes: 'Ramp access throughout museum floor',
                is_budget_friendly: true,
              },
            ],
            meals: [],
          },
        ],
      },
    };

    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url.includes('/trips/test-trip-4-fixes/itinerary')) {
        return Promise.resolve({ data: mockItineraryActivities });
      }
      return Promise.resolve({ data: mockTrip });
    });

    render(
      <BrowserRouter>
        <TripDetailPage />
      </BrowserRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Scenic Waterfall Viewpoint/i)).toBeInTheDocument();
    });

    // 1. Generic opening hours are normalized to "Check hours locally"
    expect(screen.getByText(/Check hours locally/i)).toBeInTheDocument();

    // 2. Generic unverified "On-spot tickets available" is normalized to check availability
    expect(screen.getByText(/Tickets: Check availability locally/i)).toBeInTheDocument();

    // 3. Generic "Step-free access & paved pathways" is not falsely claimed for an outdoor waterfall
    expect(screen.queryByText(/Step-free access & paved pathways/i)).not.toBeInTheDocument();

    // 4. Grounded museum with actual verified hours, advice, and ramp access is displayed
    expect(screen.getByText(/9:00 AM - 5:00 PM \(Closed Mondays\)/i)).toBeInTheDocument();
    expect(screen.getByText(/Advance online booking recommended/i)).toBeInTheDocument();
    expect(screen.getByText(/Ramp access throughout museum floor/i)).toBeInTheDocument();

    // 5. Estimated cost is clearly labeled
    const estLabels = screen.getAllByText('Est.');
    expect(estLabels.length).toBeGreaterThan(0);
  });
});

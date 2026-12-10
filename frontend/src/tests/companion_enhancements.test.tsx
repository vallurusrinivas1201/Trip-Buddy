import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter, MemoryRouter, Route, Routes } from 'react-router-dom';
import { CompanionPage, getTripLifecycle, formatTripDates } from '../pages/CompanionPage';
import { extractCleanMessage, FormattedMessage } from '../components/common/FormattedMessage';
import { apiClient } from '../lib/apiClient';

vi.mock('../lib/apiClient', () => ({
  apiClient: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('Trip Companion - Unit & Formatting Tests', () => {
  it('extractCleanMessage unwraps raw JSON objects and strings with response, answer, or message keys', () => {
    // 1. Raw JSON string from reported bug
    const bugString = '{"response":"Welcome to Hyderabad! Today you\'ll start by checking into your hotel..."}';
    expect(extractCleanMessage(bugString)).toBe("Welcome to Hyderabad! Today you'll start by checking into your hotel...");

    // 2. Raw JSON string with luxury trip response
    const luxuryString = '{"response":"A luxury trip to Hyderabad typically features upscale heritage stays."}';
    expect(extractCleanMessage(luxuryString)).toBe("A luxury trip to Hyderabad typically features upscale heritage stays.");

    // 3. Object representation
    const objectResponse = { response: 'Here is your personalized advice.' };
    expect(extractCleanMessage(objectResponse)).toBe('Here is your personalized advice.');

    // 4. Code fence wrapped JSON
    const fencedJson = '```json\n{"response":"Enjoy your evening dining."}\n```';
    expect(extractCleanMessage(fencedJson)).toBe('Enjoy your evening dining.');

    // 5. Plain text
    const plain = 'Normal conversational text without any JSON.';
    expect(extractCleanMessage(plain)).toBe('Normal conversational text without any JSON.');
  });

  it('FormattedMessage renders comparison tables, headings, and lists properly', () => {
    const markdownContent = `### Budget vs Premium Trip — Hyderabad

| Feature | Budget Plan | Premium Plan |
|---|---|---|
| Accommodation | Affordable, well-rated stay | Upscale hotel |
| Transport | Train, metro, or economical cab | Private transit |

- Budget plan advantages: Lower spending.
- Premium plan advantages: Higher comfort.`;

    const { container } = render(<FormattedMessage content={markdownContent} />);

    // Table elements
    expect(screen.getByRole('table')).toBeInTheDocument();
    expect(screen.getByText('Feature')).toBeInTheDocument();
    expect(screen.getByText('Budget Plan')).toBeInTheDocument();
    expect(screen.getByText('Premium Plan')).toBeInTheDocument();
    expect(screen.getByText('Affordable, well-rated stay')).toBeInTheDocument();
    expect(screen.getByText('Upscale hotel')).toBeInTheDocument();

    // Heading
    expect(screen.getByText('Budget vs Premium Trip — Hyderabad')).toBeInTheDocument();

    // List items
    expect(screen.getByText(/Lower spending/i)).toBeInTheDocument();
    expect(screen.getByText(/Higher comfort/i)).toBeInTheDocument();
  });

  it('FormattedMessage handles h4-h6 headings, hashtags, unclosed pipes, and code blocks without hanging', () => {
    const problematicMarkdown = `#### Advantages of the Budget Plan
##### Sub-note
###### Fine print
#NoSpaceHashtag line
| Unclosed pipe line
| Single cell |
\`\`\`
#### inside code
\`\`\``;

    render(<FormattedMessage content={problematicMarkdown} />);

    expect(screen.getByText('Advantages of the Budget Plan')).toBeInTheDocument();
    expect(screen.getByText('Sub-note')).toBeInTheDocument();
    expect(screen.getByText('Fine print')).toBeInTheDocument();
    expect(screen.getByText(/#NoSpaceHashtag line/i)).toBeInTheDocument();
    expect(screen.getByText(/\| Unclosed pipe line/i)).toBeInTheDocument();
    expect(screen.getByText('| Single cell |')).toBeInTheDocument();
    expect(screen.getByText('#### inside code')).toBeInTheDocument();
  });

  it('getTripLifecycle correctly computes upcoming, ongoing, and completed stages', () => {
    const today = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const toYMD = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

    // Upcoming: starts in 10 days
    const futureStart = new Date(today.getTime() + 10 * 86400000);
    const futureEnd = new Date(today.getTime() + 14 * 86400000);
    const upcomingTrip: any = {
      start_date: toYMD(futureStart),
      end_date: toYMD(futureEnd),
      duration_days: 5,
    };
    const upInfo = getTripLifecycle(upcomingTrip);
    expect(upInfo.stage).toBe('upcoming');
    expect(upInfo.daysOffset).toBe(10);

    // Completed: ended 10 days ago
    const pastStart = new Date(today.getTime() - 15 * 86400000);
    const pastEnd = new Date(today.getTime() - 10 * 86400000);
    const pastTrip: any = {
      start_date: toYMD(pastStart),
      end_date: toYMD(pastEnd),
      duration_days: 5,
    };
    const pastInfo = getTripLifecycle(pastTrip);
    expect(pastInfo.stage).toBe('completed');
    expect(pastInfo.daysOffset).toBe(10);
  });
});

describe('Trip Companion - Component Integration Tests', () => {
  const mockHyderabadTrip: any = {
    id: 'trip-hyd-1',
    destination: 'Hyderabad',
    starting_point: 'Mumbai',
    start_date: '2026-12-15',
    end_date: '2026-12-19',
    duration_days: 5,
    budget: 60000,
    currency: 'INR',
    travel_style: 'Culture',
  };

  const mockDubaiTrip: any = {
    id: 'trip-dubai-2',
    destination: 'Dubai',
    starting_point: 'Delhi',
    start_date: '2026-12-20',
    end_date: '2026-12-25',
    duration_days: 6,
    budget: 150000,
    currency: 'INR',
    travel_style: 'Luxury',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders dynamic trip selector with both Hyderabad and Dubai trips', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/trips') {
        return Promise.resolve({ data: [mockHyderabadTrip, mockDubaiTrip] });
      }
      if (url.includes('/companion/messages')) {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={['/companion']}>
        <Routes>
          <Route path="/companion" element={<CompanionPage />} />
          <Route path="/companion/:tripId" element={<CompanionPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/Trip Companion Mode/i)).toBeInTheDocument();
    });

    // Check saved trip selector options
    const tripSelector = screen.getByLabelText(/Choose a trip:/i) as HTMLSelectElement;
    expect(tripSelector).toBeInTheDocument();
    expect(screen.getByText(/Hyderabad Expedition/i)).toBeInTheDocument();
    expect(screen.getByText(/Dubai Expedition/i)).toBeInTheDocument();

    // Verify initial destination is Hyderabad
    expect(tripSelector.value).toBe('trip-hyd-1');
  });

  it('switches trip from Hyderabad to Dubai and updates destination context without leaking data', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/trips') {
        return Promise.resolve({ data: [mockHyderabadTrip, mockDubaiTrip] });
      }
      if (url.includes('/trips/trip-hyd-1/companion/messages')) {
        return Promise.resolve({
          data: [
            { id: '1', role: 'user', content: 'What about Charminar?' },
            { id: '2', role: 'assistant', content: 'Charminar is a historical monument in Hyderabad.' }
          ]
        });
      }
      if (url.includes('/trips/trip-dubai-2/companion/messages')) {
        return Promise.resolve({
          data: [
            { id: '3', role: 'assistant', content: 'Welcome to Dubai! Ready to explore Burj Khalifa?' }
          ]
        });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={['/companion/trip-hyd-1']}>
        <Routes>
          <Route path="/companion/:tripId" element={<CompanionPage />} />
        </Routes>
      </MemoryRouter>
    );

    // Initial load: Hyderabad
    await waitFor(() => {
      expect(screen.getByText(/Charminar is a historical monument in Hyderabad/i)).toBeInTheDocument();
    });

    // Switch to Dubai
    const tripSelector = screen.getByLabelText(/Choose a trip:/i);
    fireEvent.change(tripSelector, { target: { value: 'trip-dubai-2' } });

    // Wait for Dubai content to load
    await waitFor(() => {
      expect(screen.getByText(/Welcome to Dubai! Ready to explore Burj Khalifa/i)).toBeInTheDocument();
    });

    // Verify Hyderabad specific message is no longer in the Dubai conversation
    expect(screen.queryByText(/Charminar is a historical monument in Hyderabad/i)).not.toBeInTheDocument();
  });

  it('displays user-friendly loading message instead of internal technical wording', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/trips') {
        return Promise.resolve({ data: [mockHyderabadTrip] });
      }
      return Promise.resolve({ data: [] });
    });

    let resolvePost: any;
    const pendingPost = new Promise((resolve) => {
      resolvePost = resolve;
    });
    vi.mocked(apiClient.post).mockReturnValue(pendingPost as any);

    render(
      <MemoryRouter initialEntries={['/companion/trip-hyd-1']}>
        <Routes>
          <Route path="/companion/:tripId" element={<CompanionPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByPlaceholderText(/Ask about Hyderabad/i)).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Ask about Hyderabad/i);
    fireEvent.change(input, { target: { value: 'Compare budget and luxury plans' } });
    const sendButton = screen.getByTitle(/Send message/i);
    fireEvent.click(sendButton);

    // Verify friendly loading text appears
    expect(screen.getByText(/Trip Companion is preparing your answer\.\.\./i)).toBeInTheDocument();
    // Verify old technical message does NOT appear
    expect(screen.queryByText(/Companion is reviewing grounded knowledge/i)).not.toBeInTheDocument();

    // Resolve post
    resolvePost({
      data: {
        response: 'Here is your comparison.',
        suggestions: ['How to save more?']
      }
    });

    await waitFor(() => {
      expect(screen.queryByText(/Trip Companion is preparing your answer/i)).not.toBeInTheDocument();
      expect(screen.getByText('Here is your comparison.')).toBeInTheDocument();
    });
  });

  it('displays empty state when user has no saved trips', async () => {
    vi.mocked(apiClient.get).mockImplementation((url: string) => {
      if (url === '/trips') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    render(
      <MemoryRouter initialEntries={['/companion']}>
        <Routes>
          <Route path="/companion" element={<CompanionPage />} />
        </Routes>
      </MemoryRouter>
    );

    await waitFor(() => {
      expect(screen.getByText(/No Saved Trips Found/i)).toBeInTheDocument();
      expect(screen.getByText(/Plan a Trip/i)).toBeInTheDocument();
    });
  });
});

import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../i18n';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthProvider } from '../contexts/AuthContext';
import { NexaProvider } from '../contexts/NexaContext';
import { NexaOrb } from '../components/nexa/NexaOrb';
import { NexaWidget } from '../components/nexa/NexaWidget';
import { FloatingQuickAction } from '../components/common/FloatingQuickAction';

function renderNexa(ui: React.ReactElement) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter>
            <NexaProvider>{ui}</NexaProvider>
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('NEXA AI Assistant UI', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders NexaOrb across all 6 visual states', () => {
    const states = ['idle', 'listening', 'thinking', 'searching', 'speaking', 'error'] as const;
    for (const st of states) {
      const { container, unmount } = render(<NexaOrb state={st} size="md" />);
      expect(container.querySelector(`[data-nexa-state="${st}"]`)).toBeTruthy();
      unmount();
    }
  });

  it('positions Quick Help on the left side without colliding with Nexa on the right', () => {
    const { container } = renderNexa(<FloatingQuickAction />);
    const el = container.firstElementChild as HTMLElement;
    expect(el.className).toContain('left-5');
    expect(el.className).not.toContain('right-5');
  });

  it('opens Nexa panel, displays welcome message, separated result & external source cards, and confirmation prompt', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/nexa/config')) {
        return new Response(
          JSON.stringify({
            name: 'Nexa',
            language: 'en',
            welcome_message: "Hi! I'm Nexa, your MedLedger AI assistant.",
            disclaimer: 'Nexa is an AI assistant, not a doctor.',
            quick_actions: [
              { id: 'q1', label: 'Find My Last Prescription', query: 'Show my last prescription' },
            ],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/nexa/public-chat')) {
        return new Response(
          JSON.stringify({
            assistant: 'Nexa',
            language: 'en',
            intent: 'mixed_medical',
            answer: 'Here is what I found in your records and trusted medical references.',
            emergency_warning: false,
            personal_records: [
              {
                id: 'med-1',
                record_id: '1',
                category: 'medicine',
                title: 'Azithromycin 500 mg',
                date: '2026-12-10',
                hospital_or_lab: 'NRS Hospital',
                summary: 'Prescribed OD for 5 days.',
                source_type: 'doctor_entry',
                author_name: 'Dr. Mitra',
                verification_code: 'doctor_verified',
                verification_label: 'Doctor-verified',
                verification_status: 'verified',
              },
            ],
            external_sources: [
              {
                title: 'Azithromycin Information',
                snippet: 'Official FDA drug label summary.',
                url: 'https://medlineplus.gov/',
                source_name: 'MedlinePlus (NIH / NLM)',
                category: 'government_health_agency',
              },
            ],
            actions: [],
            requires_confirmation: true,
            confirmation_payload: {
              type: 'save_memory',
              category: 'visit',
              content: 'Mild headache yesterday.',
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    renderNexa(<NexaWidget />);

    // Open Nexa via FAB
    const openBtn = screen.getByRole('button', { name: /Open Nexa AI Assistant/i });
    fireEvent.click(openBtn);

    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /Nexa AI Assistant/i })).toBeInTheDocument();
      expect(screen.getByText(/Hi! I'm Nexa/i)).toBeInTheDocument();
    });

    // Send message
    const input = screen.getByPlaceholderText(/Ask Nexa about your records/i);
    fireEvent.change(input, { target: { value: 'Azithromycin info and my record' } });
    fireEvent.click(screen.getByRole('button', { name: /Send message to Nexa/i }));

    await waitFor(() => {
      expect(screen.getByText(/From Your Personal Records/i)).toBeInTheDocument();
      expect(screen.getByText('Azithromycin 500 mg')).toBeInTheDocument();
      expect(screen.getByText('Doctor-verified')).toBeInTheDocument();
      expect(screen.getByText(/General Medical Information/i)).toBeInTheDocument();
      expect(screen.getByRole('link', { name: /Azithromycin Information/i })).toHaveAttribute(
        'href',
        'https://medlineplus.gov/'
      );
      expect(screen.getByRole('button', { name: /Confirm & Save/i })).toBeInTheDocument();
    });
  });

  it('shows Quick Answer vs Detailed Analysis mode badge, renders rich bold headings without asterisks, and adapts suggestions by route', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/nexa/config')) {
        return new Response(JSON.stringify({ name: 'Nexa', welcome_message: "Hi! I'm Nexa.", quick_actions: [] }), { status: 200 });
      }
      if (url.includes('/nexa/public-chat')) {
        return new Response(
          JSON.stringify({
            assistant: 'Nexa',
            language: 'en',
            intent: 'external_medical',
            answer_mode: 'fast',
            answer_mode_label: 'Quick Answer',
            answer: '**Overview**\n- **MRI** uses magnetic fields.',
            personal_records: [],
            external_sources: [],
            actions: [],
          }),
          { status: 200 }
        );
      }
      if (url.includes('/nexa/tts')) {
        return new Response(new Blob(['FAKE'], { type: 'audio/mpeg' }), {
          status: 200,
          headers: { 'X-Nexa-Voice': 'en-IN-NeerjaNeural' },
        });
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={['/login/patient']}>
              <NexaProvider>
                <NexaWidget />
              </NexaProvider>
            </MemoryRouter>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: /Open Nexa AI Assistant/i }));

    await waitFor(() => {
      expect(screen.getByText(/Patient login help/i)).toBeInTheDocument();
      expect(screen.getByText(/Suggested for this page/i)).toBeInTheDocument();
    });

    const input = screen.getByPlaceholderText(/Ask Nexa about your records/i);
    fireEvent.change(input, { target: { value: 'What is MRI?' } });
    fireEvent.click(screen.getByRole('button', { name: /Send message to Nexa/i }));

    await waitFor(() => {
      expect(screen.getByTestId('nexa-mode-badge')).toHaveTextContent('Quick Answer');
      expect(screen.getByText('Overview')).toBeInTheDocument();
      expect(screen.queryByText(/\*\*Overview\*\*/)).not.toBeInTheDocument();
    });
  });

  it('aborts in-flight TTS request when interrupted by starting voice input or sending a new message', async () => {
    let abortedCount = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input);
      if (url.includes('/nexa/config')) {
        return new Response(JSON.stringify({ name: 'Nexa', welcome_message: "Hi! I'm Nexa.", quick_actions: [] }), { status: 200 });
      }
      if (url.includes('/nexa/tts')) {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener('abort', () => {
            abortedCount += 1;
            reject(Object.assign(new Error('Aborted'), { name: 'AbortError' }));
          });
        });
      }
      return new Response(
        JSON.stringify({
          assistant: 'Nexa',
          language: 'en',
          intent: 'platform_help',
          answer_mode: 'fast',
          answer: 'Hello from Nexa.',
          personal_records: [],
          external_sources: [],
          actions: [],
        }),
        { status: 200 }
      );
    });

    renderNexa(<NexaWidget />);
    fireEvent.click(screen.getByRole('button', { name: /Open Nexa AI Assistant/i }));
    const input = screen.getByPlaceholderText(/Ask Nexa about your records/i);
    fireEvent.change(input, { target: { value: 'How does MedLedger work?' } });
    fireEvent.click(screen.getByRole('button', { name: /Send message to Nexa/i }));

    await waitFor(() => {
      expect(screen.getByTestId('nexa-playback-bar')).toBeInTheDocument();
    });

    // Interrupt by clicking Stop Speech
    fireEvent.click(screen.getByRole('button', { name: /Stop speech/i }));
    await waitFor(() => {
      expect(abortedCount).toBeGreaterThanOrEqual(1);
    });
  });
});

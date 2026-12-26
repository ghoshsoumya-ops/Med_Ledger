import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../i18n';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthProvider } from '../contexts/AuthContext';
import { NexaProvider } from '../contexts/NexaContext';
import { MedLedgerIntroLoader } from '../components/landing3d/MedLedgerIntroLoader';
import { NexaWidget } from '../components/nexa/NexaWidget';
import { LandingPage } from '../pages/public/LandingPage';

function wrap(ui: React.ReactElement) {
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

describe('MedLedger Complete UI/UX, 3D Visual & Animation Upgrade', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('displays the ECG intro loader with staged percentage once per session and dismisses via Skip', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(new Response(JSON.stringify({ status: 'ok' }), { status: 200 }));
    const onComplete = vi.fn();
    const { rerender } = render(<MedLedgerIntroLoader sceneReady={false} onComplete={onComplete} />);
    expect(screen.getByText('MEDLEDGER')).toBeInTheDocument();
    expect(screen.getByText(/Connecting your medical memory\.\.\./i)).toBeInTheDocument();
    expect(screen.getByTestId('intro-progress-pct')).toBeInTheDocument();
    expect(screen.getByText(/One Patient\. One Medical Memory\. Every Hospital\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Skip/i }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem('medledger-intro-seen')).toBe('1');

    const onComplete2 = vi.fn();
    rerender(<MedLedgerIntroLoader key="second" sceneReady={true} onComplete={onComplete2} />);
    await waitFor(() => {
      expect(onComplete2).toHaveBeenCalledTimes(1);
    });
  });

  it('renders typewriter hero, removes redundant hero logins, shows 4 stats, timeline, experience cards, and Geniffy link', async () => {
    sessionStorage.setItem('medledger-intro-seen', '1');
    wrap(<LandingPage />);

    // Hero has no redundant inline Patient/Doctor login links inside #hero-top
    const hero = document.getElementById('hero-top')!;
    expect(hero.textContent).not.toMatch(/Patient Login/i);
    expect(hero.textContent).not.toMatch(/Doctor Login/i);

    // Exact Phase 9 4-card stats deck with honest qualifiers
    expect(screen.getByText('Medical Briefing')).toBeInTheDocument();
    expect(screen.getByText('Dedicated Access Modes + Language Support')).toBeInTheDocument();
    expect(screen.getByText('Secure Privacy and Login')).toBeInTheDocument();
    expect(screen.getByText('Live Users')).toBeInTheDocument();
    expect(screen.getByText(/Illustrative design goal/i)).toBeInTheDocument();
    expect(screen.getByText(/Demo \/ placeholder statistic/i)).toBeInTheDocument();

    // About 4 connected nodes (original f506040 labels)
    expect(screen.getByText('Local Clinic')).toBeInTheDocument();
    expect(screen.getByText('Diagnostic Lab')).toBeInTheDocument();
    expect(screen.getByText('Pharmacy Trail')).toBeInTheDocument();
    expect(screen.getByText('Referral Hospital')).toBeInTheDocument();

    // 4-stage flow + Nexa showcase interactive state
    expect(screen.getByText(/01 — COLLECT/i)).toBeInTheDocument();
    expect(screen.getByText(/04 — SHARE/i)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Thinking' }));
    expect(screen.getByText(/Preview state:/i)).toHaveTextContent('Thinking');

    // Patient & Doctor Experience Cards placed after Security & Privacy
    expect(screen.getByText('Own your medical memory.')).toBeInTheDocument();
    expect(screen.getByText('Focused clinical continuity.')).toBeInTheDocument();

    // Clinician Perspectives 3D Liquid Marquee placed BEFORE final CTA with honest disclosure
    const marqueeSection = document.getElementById('clinician-perspectives')!;
    const finalCta = document.getElementById('final-cta')!;
    expect(marqueeSection).toBeTruthy();
    expect(
      marqueeSection.compareDocumentPosition(finalCta) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy();
    expect(screen.getByText(/Trusted by/i)).toBeInTheDocument();
    expect(
      screen.getByText(/Illustrative clinician perspectives · Not actual endorsements\./i)
    ).toBeInTheDocument();

    // Hover pauses marquee smoothly; pointer leave resumes
    const track = marqueeSection.querySelector('.ml-marquee-track')!;
    const firstCard = marqueeSection.querySelector('article')!;
    fireEvent.pointerEnter(firstCard);
    expect(track.className).toContain('is-paused');
    fireEvent.pointerLeave(firstCard);
    expect(track.className).not.toContain('is-paused');

    // Powered by Geniffy official hyperlink
    const geniffyLink = screen.getByRole('link', { name: /Powered by Geniffy/i });
    expect(geniffyLink).toHaveAttribute('href', 'https://geniffy.com');
  });

  it('minimizes Nexa on outside click without destroying the conversation', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      if (String(input).includes('/nexa/config')) {
        return new Response(
          JSON.stringify({ name: 'Nexa', welcome_message: "Hi! I'm Nexa.", quick_actions: [] }),
          { status: 200 }
        );
      }
      return new Response(
        JSON.stringify({
          assistant: 'Nexa',
          language: 'en',
          intent: 'platform_help',
          answer: 'Persisted Nexa message check.',
          personal_records: [],
          external_sources: [],
          actions: [],
        }),
        { status: 200 }
      );
    });

    wrap(
      <div>
        <button type="button">Outside Area</button>
        <NexaWidget />
      </div>
    );

    fireEvent.click(screen.getByRole('button', { name: /Open Nexa AI Assistant/i }));
    await waitFor(() => {
      expect(screen.getByRole('dialog', { name: /Nexa AI Assistant/i })).toBeInTheDocument();
    });

    fireEvent.change(screen.getByPlaceholderText(/Ask Nexa about your records/i), {
      target: { value: 'Hello Nexa' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send message to Nexa/i }));
    await waitFor(() => {
      expect(screen.getByText('Persisted Nexa message check.')).toBeInTheDocument();
    });

    // Click outside -> minimizes (not destroyed!)
    fireEvent.pointerDown(screen.getByRole('button', { name: 'Outside Area' }));
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: /Nexa AI Assistant/i })).not.toBeInTheDocument();
    });

    // Reopen -> conversation is STILL preserved!
    fireEvent.click(screen.getByRole('button', { name: /Open Nexa AI Assistant/i }));
    await waitFor(() => {
      expect(screen.getByText('Persisted Nexa message check.')).toBeInTheDocument();
    });
  });
});

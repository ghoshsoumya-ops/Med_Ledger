import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../i18n';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthProvider } from '../contexts/AuthContext';
import { MedLedgerIntroLoader } from '../components/landing3d/MedLedgerIntroLoader';
import { LandingPage } from '../pages/public/LandingPage';

function wrap(ui: React.ReactElement) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter>{ui}</MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('Living Medical Memory — 3D Landing & Intro Loader', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('displays the cinematic ECG intro loader once per session and dismisses via Skip', async () => {
    const onComplete = vi.fn();
    const { rerender } = render(<MedLedgerIntroLoader sceneReady={false} onComplete={onComplete} />);
    expect(screen.getByText('MEDLEDGER')).toBeInTheDocument();
    expect(screen.getByText(/Connecting your medical memory\.\.\./i)).toBeInTheDocument();
    expect(screen.getByText(/One Patient\. One Medical Memory\. Every Hospital\./i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Skip/i }));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem('medledger-intro-seen')).toBe('1');

    // Second render in same session skips automatically
    const onComplete2 = vi.fn();
    rerender(<MedLedgerIntroLoader key="second" sceneReady={true} onComplete={onComplete2} />);
    await waitFor(() => {
      expect(onComplete2).toHaveBeenCalledTimes(1);
    });
  });

  it('renders the redesigned editorial hero, 4-stage flow, Nexa showcase, and final CTA cleanly', async () => {
    sessionStorage.setItem('medledger-intro-seen', '1');
    wrap(<LandingPage />);

    expect(screen.getByText(/Intelligent Healthcare · Patient First/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Explore MedLedger/i })).toHaveAttribute('href', '#how-it-works');
    expect(screen.getByText(/01 — COLLECT/i)).toBeInTheDocument();
    expect(screen.getByText(/02 — ORGANISE/i)).toBeInTheDocument();
    expect(screen.getByText(/03 — UNDERSTAND/i)).toBeInTheDocument();
    expect(screen.getByText(/04 — SHARE/i)).toBeInTheDocument();

    // Interactive Nexa public visual preview state switcher
    fireEvent.click(screen.getByRole('button', { name: 'Thinking' }));
    expect(screen.getByText(/Preview state:/i)).toHaveTextContent('Thinking');

    expect(screen.getByText(/Your Health Journey Deserves Continuity\./i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Get Started with MedLedger/i })).toHaveAttribute('href', '/get-started');
  });
});

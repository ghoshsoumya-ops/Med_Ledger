import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../i18n';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthProvider } from '../contexts/AuthContext';
import { NexaProvider } from '../contexts/NexaContext';
import { SmartSharePage } from '../pages/patient/SmartSharePage';
import { LandingPage } from '../pages/public/LandingPage';

function wrap(ui: React.ReactElement, initialEntries = ['/patient/smart-share']) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={initialEntries}>
            <NexaProvider>{ui}</NexaProvider>
          </MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('MedLedger Smart Share UI', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('shows MedLedger Smart Share feature card on Landing Page', () => {
    wrap(<LandingPage />, ['/']);
    expect(screen.getByRole('button', { name: /MedLedger Smart Share/i })).toBeInTheDocument();
  });

  it('searches records, allows selecting/deselecting, enforces confirmation, and reports cancelled share honestly', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input);
      if (url.includes('/smart-share/search?q=')) {
        return new Response(
          JSON.stringify({
            records: [
              {
                id: 'investigation-11111111-1111-1111-1111-111111111111',
                record_id: '11111111-1111-1111-1111-111111111111',
                category: 'investigation',
                title: 'Kidney Function Test (KFT)',
                date: '2026-11-28',
                hospital_or_lab: 'Sunrise Medical Centre',
                summary: 'Status: completed.',
                verification_code: 'doctor_verified',
                verification_label: 'Doctor verified',
                parameters: [{ parameter_name: 'Serum Creatinine', result_value: '0.9', unit: 'mg/dL' }],
              },
              {
                id: 'investigation-22222222-2222-2222-2222-222222222222',
                record_id: '22222222-2222-2222-2222-222222222222',
                category: 'investigation',
                title: 'Complete Blood Count (CBC)',
                date: '2026-12-18',
                hospital_or_lab: 'Metro Diagnostic Centre',
                summary: 'Status: completed.',
                verification_code: 'doctor_verified',
                verification_label: 'Doctor verified',
                parameters: [],
              },
            ],
            filter_options: { categories: ['investigation'], hospitals: [], specialties: [] },
          }),
          { status: 200 }
        );
      }
      if (url.includes('/smart-share/export-pdf')) {
        return new Response(new Blob(['%PDF-1.4 fake'], { type: 'application/pdf' }), {
          status: 200,
          headers: { 'X-Smart-Share-Filename': 'MedLedger_Medical_Summary_2026-12-24.pdf' },
        });
      }
      return new Response(JSON.stringify({ records: [], filter_options: { categories: [], hospitals: [], specialties: [] } }), { status: 200 });
    });

    // Mock cancelled native share sheet
    Object.defineProperty(navigator, 'canShare', { value: () => true, configurable: true });
    Object.defineProperty(navigator, 'share', {
      value: vi.fn().mockRejectedValue(Object.assign(new Error('Cancelled'), { name: 'AbortError' })),
      configurable: true,
    });
    URL.createObjectURL = vi.fn(() => 'blob:mock-pdf');
    URL.revokeObjectURL = vi.fn();

    wrap(<SmartSharePage />);

    // Search
    const searchInput = screen.getByPlaceholderText(/Search your medical history/i);
    fireEvent.change(searchInput, { target: { value: 'kidney' } });
    fireEvent.click(screen.getByRole('button', { name: /Find Records/i }));

    await waitFor(() => {
      expect(screen.getByText('Kidney Function Test (KFT)')).toBeInTheDocument();
      expect(screen.getByText('Complete Blood Count (CBC)')).toBeInTheDocument();
    });

    // Select KFT only
    fireEvent.click(screen.getByLabelText(/Kidney Function Test \(KFT\)/i));
    expect(screen.getByText('1', { selector: '.text-2xl' })).toBeInTheDocument();

    // Try sharing without confirmation -> honest warning
    fireEvent.click(screen.getByRole('button', { name: /Share with Doctor/i }));
    await waitFor(() => {
      expect(screen.getByText(/Please confirm that you reviewed/i)).toBeInTheDocument();
    });

    // Confirm and attempt share (then cancel in mock OS share sheet)
    fireEvent.click(screen.getByRole('checkbox', { name: /I reviewed the/i }));
    fireEvent.click(screen.getByRole('button', { name: /Share with Doctor/i }));

    await waitFor(() => {
      expect(screen.getByText(/Sharing was cancelled — no document was sent/i)).toBeInTheDocument();
    });
  });
});

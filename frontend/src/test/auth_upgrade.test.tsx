import React from 'react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import '../i18n';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthProvider } from '../contexts/AuthContext';
import { GetStartedPage } from '../pages/public/GetStartedPage';
import { LoginPage, RegisterPage } from '../pages/public/AuthPages';
import { DoctorPendingPage } from '../pages/public/DoctorPendingPage';
import { MedLedgerHeartbeatLoader } from '../components/common/MedLedgerHeartbeatLoader';

function renderWithRouter(ui: React.ReactElement, initialEntries: any[] = ['/']) {
  const qc = new QueryClient();
  return render(
    <QueryClientProvider client={qc}>
      <ThemeProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={initialEntries}>{ui}</MemoryRouter>
        </AuthProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

describe('MedLedger Auth, Registration & UI Upgrade', () => {
  beforeEach(() => {
    localStorage.clear();
    sessionStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders GetStartedPage with Patient & Doctor cards and existing logins', () => {
    renderWithRouter(<GetStartedPage />);
    expect(screen.getByText(/Create Your Medical Memory/i)).toBeInTheDocument();
    expect(screen.getByText(/Join as a Healthcare Professional/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Register as Patient/i })).toHaveAttribute('href', '/register/patient');
    expect(screen.getByRole('link', { name: /Register as Doctor/i })).toHaveAttribute('href', '/register/doctor');
    expect(screen.getAllByRole('link', { name: /Patient Login/i }).length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByRole('link', { name: /Doctor Login/i }).length).toBeGreaterThanOrEqual(1);
  });

  it('supports searchable State & dependent District on Patient Registration and shows success animation', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url: any, opts?: RequestInit) => {
      const u = String(url);
      if (u.includes('/auth/providers')) {
        return new Response(JSON.stringify({ email_enabled: true, google_enabled: false, demo_access_enabled: false }), { status: 200 });
      }
      if (u.includes('/auth/patient/register')) {
        const payload = JSON.parse(String(opts?.body || '{}'));
        expect(payload.state).toBe('West Bengal');
        expect(payload.district).toBe('Nadia');
        return new Response(
          JSON.stringify({
            access_token: 'tok-pat',
            user: {
              id: 'u1',
              email: payload.email,
              role: 'patient',
              full_name: payload.full_name,
              preferred_language: 'en',
              patient_profile: {
                id: 'p1',
                medledger_patient_code: 'ML-WB-2026-9999',
                state: 'West Bengal',
                district: 'Nadia',
                blood_group_confirmed: false,
                geniffy_space_id: 'user_p1',
              },
            },
          }),
          { status: 201 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    renderWithRouter(<RegisterPage role="patient" />);

    fireEvent.change(screen.getByLabelText(/Full Name/i), { target: { value: 'Rina Das' } });
    fireEvent.change(screen.getByLabelText(/Email Address/i), { target: { value: 'rina.das@example.com' } });
    fireEvent.change(screen.getByLabelText(/^Password/i), { target: { value: 'StrongPass#123' } });
    fireEvent.change(screen.getByLabelText(/Phone Number/i), { target: { value: '+919876543210' } });

    // District starts with West Bengal options (includes Nadia)
    fireEvent.click(screen.getByLabelText(/District/i));
    fireEvent.change(screen.getByPlaceholderText(/Search district/i), { target: { value: 'Nadia' } });
    fireEvent.click(screen.getByRole('option', { name: 'Nadia' }));

    // Changing state clears selected district
    fireEvent.click(screen.getByLabelText(/^State/i));
    fireEvent.change(screen.getByPlaceholderText(/Search state/i), { target: { value: 'Maharashtra' } });
    fireEvent.click(screen.getByRole('option', { name: 'Maharashtra' }));
    expect(screen.getByLabelText(/^District/i)).toHaveTextContent(/Search district/i);

    // Switch back to West Bengal and select Nadia
    fireEvent.click(screen.getByLabelText(/^State/i));
    fireEvent.change(screen.getByPlaceholderText(/Search state/i), { target: { value: 'West Bengal' } });
    fireEvent.click(screen.getByRole('option', { name: 'West Bengal' }));
    fireEvent.click(screen.getByLabelText(/^District/i));
    fireEvent.change(screen.getByPlaceholderText(/Search district/i), { target: { value: 'Nadia' } });
    fireEvent.click(screen.getByRole('option', { name: 'Nadia' }));

    fireEvent.click(screen.getByRole('button', { name: /Create Patient Account/i }));

    await waitFor(() => {
      expect(screen.getByText(/Your Medical Memory Starts Here\./i)).toBeInTheDocument();
      expect(screen.getByText(/ML-WB-2026-9999/i)).toBeInTheDocument();
    });
  });

  it('renders Doctor Stage 2 optional evidence upload and searchable specialty with Other custom field', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ email_enabled: true, google_enabled: false, demo_access_enabled: false }), { status: 200 })
    );

    renderWithRouter(
      <Routes>
        <Route path="/register/doctor" element={<RegisterPage role="doctor" />} />
      </Routes>,
      [
        {
          pathname: '/register/doctor',
          state: {
            oauthOnboarding: {
              onboarding_token: 'onb-tok',
              email: 'dr.test@example.com',
              full_name: 'Dr. Test',
            },
          },
        },
      ]
    );

    expect(screen.getByText(/Upload Professional Verification Document \(Optional\)/i)).toBeInTheDocument();
    fireEvent.click(screen.getByLabelText(/Medical Specialty/i));
    fireEvent.change(screen.getByPlaceholderText(/Search medical specialty/i), { target: { value: 'Other' } });
    fireEvent.click(screen.getByRole('option', { name: 'Other' }));
    expect(screen.getByPlaceholderText(/Enter your medical specialty/i)).toBeInTheDocument();
  });

  it('keeps Patient Login clean and opens Demo Access modal with Buildathon warning', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ email_enabled: true, google_enabled: false, demo_access_enabled: true }), { status: 200 })
    );
    renderWithRouter(<LoginPage defaultRole="patient" />);
    expect(screen.queryByText(/ramesh\.patient@medledger\.demo/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/Demo@123/i)).not.toBeInTheDocument();

    const trigger = await screen.findByRole('button', { name: /Demo Access/i });
    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: /Demo Access/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Demo access is intended exclusively for Buildathon judges and authorised demonstration purposes\./i)
    ).toBeInTheDocument();
  });

  it('isolates Admin Login without Google OAuth, public registration, or exposed credentials', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ email_enabled: true, google_enabled: true, demo_access_enabled: false }), { status: 200 })
    );
    renderWithRouter(<LoginPage defaultRole="admin" />);
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: /Admin Login/i })).toBeInTheDocument();
    });
    expect(screen.queryByRole('button', { name: /Continue with Google/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Register/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/admin@medledger\.demo/i)).not.toBeInTheDocument();
  });

  it('renders MedLedgerHeartbeatLoader with status role and custom message', () => {
    render(<MedLedgerHeartbeatLoader variant="card" message="Verifying your account..." />);
    expect(screen.getByRole('status')).toBeInTheDocument();
    expect(screen.getByText('Verifying your account...')).toBeInTheDocument();
  });

  it('redirects verified doctor cleanly when clicking Check Verification Status on DoctorPendingPage', async () => {
    localStorage.setItem('medledger-token', 'doc-tok');
    let calls = 0;
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url: any) => {
      if (String(url).includes('/auth/me')) {
        calls += 1;
        return new Response(
          JSON.stringify({
            id: 'd1',
            email: 'dr.pending@example.com',
            role: 'doctor',
            full_name: 'Dr. Pending',
            preferred_language: 'en',
            doctor_profile: {
              id: 'dp1',
              hospital_name: 'SSKM',
              speciality: 'Cardiology',
              medical_registration_number: 'WBMC-123',
              verification_status: calls >= 2 ? 'verified' : 'pending',
            },
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    renderWithRouter(
      <Routes>
        <Route path="/doctor/pending" element={<DoctorPendingPage />} />
        <Route path="/doctor" element={<div>DOCTOR_DASHBOARD_OK</div>} />
      </Routes>,
      ['/doctor/pending']
    );

    const checkBtn = await screen.findByRole('button', { name: /Check Verification Status/i });
    fireEvent.click(checkBtn);

    await waitFor(() => {
      expect(screen.getByText('DOCTOR_DASHBOARD_OK')).toBeInTheDocument();
    });
  });
});

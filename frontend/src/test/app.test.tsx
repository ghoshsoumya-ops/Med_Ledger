import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import '../i18n';
import { ThemeProvider } from '../contexts/ThemeContext';
import { AuthProvider } from '../contexts/AuthContext';
import { LandingPage } from '../pages/public/LandingPage';
import { ProfileDropdown } from '../components/common/ProfileDropdown';
import { LoginPage } from '../pages/public/AuthPages';
import { AddMedicalRecordPage } from '../pages/patient/AddMedicalRecordPage';
import { ConsentManagementPage } from '../pages/patient/PatientControlPages';
import { DoctorPatientWorkspacePage } from '../pages/doctor/DoctorPatientWorkspacePage';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

function renderWithProviders(ui: React.ReactElement) {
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

describe('MedLedger Frontend Core Flows', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
  });

  it('renders MedLedger branding and switches between English and Bengali', async () => {
    renderWithProviders(<LandingPage />);
    expect(
      screen.getByRole('heading', { level: 1, name: /Your Medical History\.\s*Wherever Your Care Takes You\./i })
    ).toBeInTheDocument();

    const langBtn = screen.getByRole('button', { name: /language/i });
    fireEvent.click(langBtn);

    await waitFor(() => {
      expect(screen.getByText(/আপনার চিকিৎসা ইতিহাস।/i)).toBeInTheDocument();
    });

    // Switch back to English for subsequent tests
    fireEvent.click(screen.getByRole('button', { name: /ভাষা|language/i }));
  });

  it('switches themes between system, light, and dark', () => {
    renderWithProviders(<LandingPage />);
    const themeBtn = screen.getByRole('button', { name: /theme/i });
    fireEvent.click(themeBtn); // system -> light
    expect(localStorage.getItem('medledger-theme')).toBe('light');
    fireEvent.click(themeBtn); // light -> dark
    expect(localStorage.getItem('medledger-theme')).toBe('dark');
    expect(document.documentElement.classList.contains('dark')).toBe(true);
  });

  it('hides demo credentials on login page and gates Demo Access behind modal', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url: any) => {
      if (String(url).includes('/auth/providers')) {
        return new Response(
          JSON.stringify({ email_enabled: true, google_enabled: false, demo_access_enabled: true }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });
    renderWithProviders(<LoginPage defaultRole="patient" />);
    expect(screen.queryByRole('button', { name: /Patient \(Ramesh\)/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/ramesh\.patient@medledger\.demo/i)).not.toBeInTheDocument();
    const demoBtn = await screen.findByRole('button', { name: /Demo Access/i });
    fireEvent.click(demoBtn);
    expect(screen.getByRole('dialog', { name: /Demo Access/i })).toBeInTheDocument();
  });

  it('renders AddMedicalRecordPage with Text, Photo/PDF, and Audio modes', () => {
    renderWithProviders(<AddMedicalRecordPage initialMode="text" />);
    expect(screen.getByText(/Text Entry/i)).toBeInTheDocument();
    expect(screen.getByText(/Prescription \/ Report Photo & PDF/i)).toBeInTheDocument();
    expect(screen.getByText(/Voice Recording/i)).toBeInTheDocument();

    fireEvent.click(screen.getByText(/Voice Recording/i));
    expect(screen.getByText(/Original Transcript/i)).toBeInTheDocument();
  });

  it('renders Patient ConsentManagementPage and Doctor Briefing workspace with mocked API', async () => {
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (url: any) => {
      const u = String(url);
      if (u.includes('/consent/requests')) {
        return new Response(
          JSON.stringify({
            requests: [
              {
                id: 'req-1',
                doctor_name: 'Sohini Chatterjee',
                doctor_speciality: 'Internal Medicine',
                hospital_name: 'SSKM Hospital',
                reason_for_access: 'Recurring fever',
                requested_duration_hours: 24,
                status: 'pending',
              },
            ],
            grants: [],
          }),
          { status: 200 }
        );
      }
      if (u.includes('/workspace')) {
        return new Response(
          JSON.stringify({
            patient: { id: 'p1', full_name: 'Ramesh Mondal', medledger_patient_code: 'ML-WB-2026-0101' },
            consent_grant: { expires_at: '2026-12-20T00:00:00Z' },
            journey: [],
            medicines: [],
            allergies: [],
            investigations: [],
            conflicts: [],
          }),
          { status: 200 }
        );
      }
      return new Response(JSON.stringify({}), { status: 200 });
    });

    renderWithProviders(<ConsentManagementPage />);
    await waitFor(() => {
      expect(screen.getByText(/Dr\. Sohini Chatterjee/i)).toBeInTheDocument();
    });

    const qc = new QueryClient();
    render(
      <QueryClientProvider client={qc}>
        <ThemeProvider>
          <AuthProvider>
            <MemoryRouter initialEntries={['/doctor/patients/p1']}>
              <Routes>
                <Route path="/doctor/patients/:patientId" element={<DoctorPatientWorkspacePage />} />
              </Routes>
            </MemoryRouter>
          </AuthProvider>
        </ThemeProvider>
      </QueryClientProvider>
    );
    await waitFor(() => {
      expect(screen.getByText(/Generate <30s Medical Briefing/i)).toBeInTheDocument();
    });
  });

  it('renders interactive features gallery modal, footer, and ProfileDropdown controls', async () => {
    renderWithProviders(<LandingPage />);
    expect(screen.getByText('Created and Developed by Soumya Ghosh and Priyangsi Dutta.')).toBeInTheDocument();
    expect(screen.getAllByText(/noKomments!! \| Buildathon 2026/).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('© 2026 MedLedger. All Rights Reserved.')).toBeInTheDocument();

    // Verify animated medical ecosystem SVG & hero links
    expect(
      screen.getByRole('img', { name: /MedLedger connected medical memory ecosystem/i })
    ).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: /Get Started/i })[0]).toHaveAttribute('href', '/get-started');
    expect(screen.getAllByRole('link', { name: /Patient Login/i })[0]).toHaveAttribute('href', '/login/patient');
    expect(screen.getAllByRole('link', { name: /Doctor Login/i })[0]).toHaveAttribute('href', '/login/doctor');

    // Interactive workflow step selection
    fireEvent.click(screen.getByRole('button', { name: /Save patient-specific medical memory/i }));
    expect(screen.getByText(/Step 03 — Path 1 Isolated/i)).toBeInTheDocument();

    // Click Emergency Passport gallery tile to open modal
    fireEvent.click(screen.getByRole('button', { name: /Emergency Passport/i }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Close modal/i }));

    // Test ProfileDropdown when authenticated
    localStorage.setItem('medledger-token', 'fake-token');
    vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 'u1',
          email: 'ramesh.patient@medledger.demo',
          role: 'patient',
          full_name: 'Ramesh Mondal',
          preferred_language: 'en',
        }),
        { status: 200 }
      )
    );
    renderWithProviders(<ProfileDropdown />);
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Account menu/i })).toBeInTheDocument();
    });
    fireEvent.click(screen.getByRole('button', { name: /Account menu/i }));
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByText(/Sign Out/i)).toBeInTheDocument();
  });
});

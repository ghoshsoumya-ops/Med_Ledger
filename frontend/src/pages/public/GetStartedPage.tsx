import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileHeart, Stethoscope, UserPlus } from 'lucide-react';
import { LandingNavbar } from '../../components/layout/LandingNavbar';
import { LandingFooter } from '../../components/layout/LandingFooter';

export const GetStartedPage: React.FC = () => {
  return (
    <div className="ml-landing-shell relative flex min-h-screen flex-col overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ml-ambient-orange-layer absolute -inset-16" />
        <div className="ml-ambient-sage-layer absolute -inset-12" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-[#2F4F3E]/15 bg-[#FAF8F3]/90 px-3.5 py-1.5 text-xs font-semibold text-[#2F4F3E] shadow-sm dark:border-[#C6D8C5]/20 dark:bg-[#1C3327] dark:text-[#FBE6D4]">
              <UserPlus className="h-3.5 w-3.5" />
              <span>One Patient. One Medical Memory. Every Hospital.</span>
            </span>
            <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-[#1F2D25] sm:text-4xl dark:text-[#FAF8F3]">
              How would you like to get started?
            </h1>
            <p className="mx-auto mt-2 max-w-xl text-sm text-[#4C5E52] dark:text-[#C4D5C3]">
              Choose your MedLedger account type below. Existing users can sign in directly without registering again.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {/* CARD 1 — PATIENT REGISTRATION */}
            <Link
              to="/register/patient"
              className="group ml-glass-card relative flex flex-col justify-between overflow-hidden rounded-[2rem] border border-[#2F4F3E]/15 bg-gradient-to-br from-[#FAF8F3] via-[#EBF1EA]/85 to-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#2F4F3E]/35 hover:shadow-elevated dark:from-[#16261E] dark:via-[#1C3327] dark:to-[#14221B]"
            >
              <div>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#2F4F3E] text-[#FBE6D4] shadow-sm transition-transform duration-300 group-hover:scale-110">
                  <FileHeart className="h-7 w-7" />
                </div>
                <div className="mt-5 text-[11px] font-bold uppercase tracking-widest text-[#3B624D] dark:text-[#98BBA5]">
                  Patient Registration
                </div>
                <h2 className="mt-1 text-2xl font-extrabold text-[#1F2D25] dark:text-white">
                  Create Your Medical Memory
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#425548] dark:text-[#D5E2D4]">
                  Securely organise your medical history and carry your health records wherever you go.
                </p>
              </div>
              <div className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#2F4F3E] px-5 py-3 text-sm font-bold text-[#FAF8F3] shadow-sm transition group-hover:bg-[#233C2F] w-fit">
                <span>Register as Patient</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>

            {/* CARD 2 — DOCTOR REGISTRATION */}
            <Link
              to="/register/doctor"
              className="group ml-glass-card relative flex flex-col justify-between overflow-hidden rounded-[2rem] border border-[#E6B88F]/50 bg-gradient-to-br from-[#FAF8F3] via-[#FDF5EE]/90 to-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-[#B86A3C]/50 hover:shadow-elevated dark:from-[#1B221E] dark:via-[#2B2018] dark:to-[#14221B]"
            >
              <div>
                <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#98644A] text-[#FAF8F3] shadow-sm transition-transform duration-300 group-hover:scale-110">
                  <Stethoscope className="h-7 w-7" />
                </div>
                <div className="mt-5 text-[11px] font-bold uppercase tracking-widest text-[#8E4B23] dark:text-[#F5CCA8]">
                  Doctor Registration
                </div>
                <h2 className="mt-1 text-2xl font-extrabold text-[#1F2D25] dark:text-white">
                  Join as a Healthcare Professional
                </h2>
                <p className="mt-2.5 text-sm leading-relaxed text-[#425548] dark:text-[#D5E2D4]">
                  Connect with patients and access authorised medical information through a secure healthcare platform.
                </p>
              </div>
              <div className="mt-7 inline-flex items-center gap-2 rounded-xl bg-[#98644A] px-5 py-3 text-sm font-bold text-[#FAF8F3] shadow-sm transition group-hover:bg-[#82533D] w-fit">
                <span>Register as Doctor</span>
                <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
              </div>
            </Link>
          </div>

          {/* Existing Users Section */}
          <div className="mt-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#5F7365] dark:text-[#A6BFA7]">
              Already have an account?
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              <Link to="/login/patient" className="ml-btn-cream px-5 py-2.5 text-xs">
                Patient Login
              </Link>
              <Link to="/login/doctor" className="ml-btn-cream px-5 py-2.5 text-xs">
                Doctor Login
              </Link>
            </div>
          </div>
        </main>

        <LandingFooter />
      </div>
    </div>
  );
};

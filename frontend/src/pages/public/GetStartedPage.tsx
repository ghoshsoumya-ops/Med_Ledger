import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, FileHeart, Stethoscope, UserPlus } from 'lucide-react';
import { LandingNavbar } from '../../components/layout/LandingNavbar';
import { LandingFooter } from '../../components/layout/LandingFooter';
import { TiltGlassCard } from '../../components/ui/TiltGlassCard';
import { AuthBackdropParticles } from '../../components/auth/AuthBackdropParticles';

export const GetStartedPage: React.FC = () => {
  return (
    <div className="ml-living-shell relative flex min-h-screen flex-col overflow-x-clip">
      <div className="pointer-events-none fixed inset-0 z-0 overflow-hidden" aria-hidden="true">
        <div className="ml-ambient-orange-layer absolute -inset-16" />
        <div className="ml-ambient-sage-layer absolute -inset-12" />
        <AuthBackdropParticles variant="onboarding" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <LandingNavbar />

        <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
          <div className="text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-moss-700/15 bg-ivory/90 px-4 py-1.5 text-xs font-semibold text-moss-700 shadow-sm backdrop-blur dark:border-sage-200/20 dark:bg-moss-800 dark:text-peach-100">
              <UserPlus className="h-3.5 w-3.5" />
              <span>One Patient. One Medical Memory. Every Hospital.</span>
            </span>
            <h1 className="mt-5 font-display text-3xl font-extrabold tracking-[-0.03em] text-moss-900 sm:text-5xl dark:text-ivory">
              How would you like to get started?
            </h1>
            <p className="mx-auto mt-3 max-w-xl text-sm text-moss-800/75 dark:text-sage-200/85">
              Choose your MedLedger account type below. Existing users can sign in directly without registering again.
            </p>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-2">
            <Link to="/register/patient" className="group block">
              <TiltGlassCard
                maxTilt={7}
                tintGradient="radial-gradient(380px circle at var(--gx,50%) var(--gy,40%), rgba(220,232,220,0.62), rgba(52,75,61,0.12) 50%, transparent 74%)"
                className="flex h-full flex-col justify-between rounded-[2rem] border border-moss-700/18 bg-gradient-to-br from-[#F5F1E8]/92 via-[#E6EFE5]/88 to-white/92 p-8 backdrop-blur-xl dark:from-[#16261E] dark:via-[#1C3327] dark:to-[#14221B]"
              >
                <div>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-moss-700 text-peach-100 shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <FileHeart className="h-7 w-7" />
                  </div>
                  <div className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-moss-600 dark:text-sage-300">
                    Patient Registration
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-extrabold text-moss-900 dark:text-white">
                    Create Your Medical Memory
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-moss-800/80 dark:text-[#D5E2D4]">
                    Securely organise your medical history and carry your health records wherever you go.
                  </p>
                </div>
                <div className="mt-7 inline-flex w-fit items-center gap-2 rounded-xl bg-moss-700 px-5 py-3 text-sm font-bold text-ivory shadow-sm transition group-hover:bg-moss-800">
                  <span>Register as Patient</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </TiltGlassCard>
            </Link>

            <Link to="/register/doctor" className="group block">
              <TiltGlassCard
                maxTilt={7}
                tintGradient="radial-gradient(380px circle at var(--gx,50%) var(--gy,40%), rgba(244,220,199,0.66), rgba(152,100,74,0.14) 50%, transparent 74%)"
                className="flex h-full flex-col justify-between rounded-[2rem] border border-[#E6B88F]/55 bg-gradient-to-br from-[#F5F1E8]/92 via-[#FCF3EA]/90 to-white/92 p-8 backdrop-blur-xl dark:from-[#1B221E] dark:via-[#2B2018] dark:to-[#14221B]"
              >
                <div>
                  <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#98644A] text-ivory shadow-sm transition-transform duration-300 group-hover:scale-110">
                    <Stethoscope className="h-7 w-7" />
                  </div>
                  <div className="mt-5 text-[11px] font-bold uppercase tracking-[0.2em] text-[#8E4B23] dark:text-peach-100">
                    Doctor Registration
                  </div>
                  <h2 className="mt-1 font-display text-2xl font-extrabold text-moss-900 dark:text-white">
                    Join as a Healthcare Professional
                  </h2>
                  <p className="mt-2.5 text-sm leading-relaxed text-moss-800/80 dark:text-[#D5E2D4]">
                    Connect with patients and access authorised medical information through a secure healthcare platform.
                  </p>
                </div>
                <div className="mt-7 inline-flex w-fit items-center gap-2 rounded-xl bg-[#98644A] px-5 py-3 text-sm font-bold text-ivory shadow-sm transition group-hover:bg-[#82533D]">
                  <span>Register as Doctor</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </div>
              </TiltGlassCard>
            </Link>
          </div>

          <div className="mt-10 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-moss-700/75 dark:text-sage-200/75">
              Already have an account?
            </p>
            <div className="mt-3 flex flex-wrap justify-center gap-3">
              <Link to="/login/patient" className="ml-nav-chip rounded-xl px-5 py-2.5 text-xs font-semibold text-moss-800 dark:text-ivory">
                Patient Login
              </Link>
              <Link to="/login/doctor" className="ml-nav-chip rounded-xl px-5 py-2.5 text-xs font-semibold text-moss-800 dark:text-ivory">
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

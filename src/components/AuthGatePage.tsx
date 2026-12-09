import React, { useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Calculator,
  CalendarRange,
  FileText,
  HardHat,
  Loader2,
  Lock,
  ScanSearch,
} from 'lucide-react';
import { ProjectLinksButtons } from './ProjectLinksButtons';

interface AuthGatePageProps {
  onGoogleAuth: () => Promise<void>;
  authError: string;
}

export function AuthGatePage({ onGoogleAuth, authError }: AuthGatePageProps) {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [submitting, setSubmitting] = useState(false);
  const [heroImgFailed, setHeroImgFailed] = useState(false);

  const handleContinue = async () => {
    setSubmitting(true);
    try {
      await onGoogleAuth();
    } finally {
      setSubmitting(false);
    }
  };

  const modules = [
    {
      icon: HardHat,
      title: 'Site Safety Analysis',
      detail: 'Identify missing helmets, safety vests, and jobsite hazards from uploaded photos.',
    },
    {
      icon: ScanSearch,
      title: 'Concrete Crack Detection',
      detail: 'Detect, measure, and highlight structural concrete fractures with AI vision.',
    },
    {
      icon: CalendarRange,
      title: 'Project Planning',
      detail: 'Generate phased build schedules, crew sizes, and critical path timelines.',
    },
    {
      icon: Calculator,
      title: 'Cost Estimation',
      detail: 'Calculate material bills of quantities, overhead, and contingency reserves.',
    },
    {
      icon: FileText,
      title: 'AI Report Generation',
      detail: 'Synthesize findings across all modules into downloadable engineering PDFs.',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 grid grid-cols-1 lg:grid-cols-12 items-stretch">
      {/* Left Architectural Showcase */}
      <section className="lg:col-span-7 relative overflow-hidden bg-slate-900 flex flex-col justify-between p-8 sm:p-12 min-h-[340px] lg:min-h-screen">
        {!heroImgFailed ? (
          <img
            src="/src/assets/images/construction_site_overview_1796810300671.jpg"
            alt="Commercial building construction site with structural framing and tower crane"
            referrerPolicy="no-referrer"
            onError={() => setHeroImgFailed(true)}
            className="absolute inset-0 w-full h-full object-cover"
          />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-slate-950 via-slate-900 to-amber-950" />
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-900/75 to-slate-900/45" />

        <div className="relative z-10 flex items-center gap-2.5">
          <Building2 className="w-6 h-6 text-amber-400 shrink-0" />
          <span className="font-display text-lg font-semibold tracking-tight text-white">
            ConstructIQ
          </span>
        </div>

        <div className="relative z-10 max-w-xl space-y-6 my-auto py-10">
          <div className="space-y-3">
            <p className="text-xs font-medium text-amber-400 tracking-wide">
              Construction Site Vision · Structural Diagnostics · Planning & Costing
            </p>
            <h1 className="text-3xl sm:text-4xl font-semibold text-white leading-tight">
              Multimodal Construction Intelligence Platform
            </h1>
            <p className="text-sm sm:text-base text-slate-200 leading-relaxed">
              Sign in to access your engineering workspace for site PPE audits, concrete crack
              analysis, project scheduling, cost estimation, and automated PDF reporting.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 pt-4 border-t border-white/15">
            {modules.map((mod) => {
              const Icon = mod.icon;
              return (
                <div key={mod.title} className="flex items-start gap-3">
                  <Icon className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-0.5">
                    <p className="text-xs font-semibold text-white">{mod.title}</p>
                    <p className="text-xs text-slate-300 leading-relaxed">{mod.detail}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Protected engineering workspace · Authenticated cloud persistence
        </p>
      </section>

      {/* Right Login / Sign Up Panel */}
      <section className="lg:col-span-5 flex items-center justify-center p-6 sm:p-12 bg-white">
        <div className="w-full max-w-md space-y-7">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 text-xs font-medium text-slate-500">
              <Lock className="w-3.5 h-3.5 text-amber-600" />
              <span>Workspace Authentication Required</span>
            </div>
            <h2 className="text-2xl font-semibold text-slate-900">
              {mode === 'signin'
                ? 'Sign in to your workspace'
                : 'Create your engineering account'}
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              {mode === 'signin'
                ? 'Authenticate with your Google account to open the Construction Intelligence Dashboard and restore your saved inspections.'
                : 'First-time visitors are registered automatically upon Google sign-in with private cloud database storage.'}
            </p>
          </div>

          {/* Interactive Mode Switcher */}
          <div
            className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg"
            role="tablist"
            aria-label="Authentication mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signin'}
              onClick={() => setMode('signin')}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'signin'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'signup'}
              onClick={() => setMode('signup')}
              className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                mode === 'signup'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Create Account
            </button>
          </div>

          {authError && (
            <div
              role="alert"
              className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2"
            >
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
          )}

          <div className="space-y-4">
            <button
              type="button"
              onClick={handleContinue}
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-3 px-5 py-3 text-sm font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-amber-400" />
                  Connecting to Firebase Auth...
                </>
              ) : (
                <>
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.4c-.2 1.3-1.5 3.9-5.4 3.9-3.2 0-5.9-2.7-5.9-6s2.7-6 5.9-6c1.8 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.8 9.1-9.2 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                  {mode === 'signin'
                    ? 'Sign in with Google'
                    : 'Create Account with Google'}
                </>
              )}
            </button>

            <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-1.5 text-xs text-slate-600 leading-relaxed">
              <p className="font-semibold text-slate-800">About Project & Session Protection</p>
              <p>
                Built as a final-year civil engineering & AI capstone platform uniting site PPE
                vision checks, concrete crack diagnostics, CPM scheduling, cost estimation, and PDF
                audit generation under Firebase Authentication.
              </p>
            </div>
          </div>

          <footer className="pt-5 border-t border-slate-200 space-y-2.5">
            <p className="text-xs font-medium text-slate-500">Project Links</p>
            <ProjectLinksButtons variant="light" />
          </footer>
        </div>
      </section>
    </div>
  );
}

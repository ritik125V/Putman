'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import PutmanLogo from '@/components/PutmanLogo';
import { ArrowRight, ArrowUpRight } from 'lucide-react';
import { getLocalWorkflows } from '@/lib/workflowLocalStorage';
import { geistSans, geistMono } from './fonts';

export const PUTMAN_STARTED_KEY = 'putman_has_started';

const GITHUB_URL = 'https://github.com/ritik125V/Putman';
const EDGE_RUNNER_URL = 'https://github.com/ritik125V/putman-edge-runner';

function GithubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
    </svg>
  );
}

const FEATURES: { tag: string; body: React.ReactNode }[] = [
  { tag: 'chain', body: 'Run dependent requests in sequence.' },
  { tag: 'extract', body: <>Reuse <code>{'{{token}}'}</code> in any later step.</> },
  { tag: 'cookies', body: 'Session cookies carry over on their own.' },
  { tag: 'localhost', body: 'Hit local APIs directly. No agent.' },
  { tag: 'load', body: 'Load test with latency percentiles.' },
  { tag: 'private', body: 'No account. Data stays in your browser.' },
];

export default function LandingPage() {
  const router = useRouter();
  const [hasPreviousWork, setHasPreviousWork] = useState(false);
  const [workflowCount, setWorkflowCount] = useState(0);
  const [isDesktopApp, setIsDesktopApp] = useState(false);

  useEffect(() => {
    setIsDesktopApp(Boolean((window as any).putmanDesktop?.isDesktop));
    try {
      const hasStarted = localStorage.getItem(PUTMAN_STARTED_KEY) === 'true';
      const savedWorkflows = getLocalWorkflows();
      setWorkflowCount(savedWorkflows.length);
      setHasPreviousWork(hasStarted || savedWorkflows.length > 0);
    } catch {
      // Fallback
    }
  }, []);

  const handleContinueWork = () => {
    try {
      localStorage.setItem(PUTMAN_STARTED_KEY, 'true');
    } catch {
      // Ignore
    }
    router.push('/workflows');
  };

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: 'Putman',
    url: process.env.NEXT_PUBLIC_APP_URL || 'https://putman.r8r.in',
    description:
      'Chain API requests, pass tokens between steps and carry cookies automatically. Open source, no account, runs in your browser.',
    applicationCategory: 'DeveloperApplication',
    isAccessibleForFree: true,
    license: 'https://opensource.org/licenses/MIT',
    sameAs: [GITHUB_URL],
    operatingSystem: 'Any (Web Browser)',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
    featureList: [
      'Chained Request Pipeline Execution',
      'Dynamic Variable Extraction via JSONPath',
      'Automatic Session Cookie Jar',
      'Local-First & Private In-Browser Storage',
      'Status Code & Latency Telemetry Assertions',
      'Open Source & Zero Cloud Lock-in',
    ],
    author: {
      '@type': 'Organization',
      name: 'Putman',
      url: process.env.NEXT_PUBLIC_APP_URL || 'https://putman.r8r.in',
      sameAs: [GITHUB_URL],
    },
  };

  return (
    <div
      className={`${geistSans.variable} ${geistMono.variable} landing min-h-screen flex flex-col selection:bg-[#FF6C37] selection:text-white`}
      style={{
        backgroundColor: 'var(--color-canvas, #09090b)',
        color: 'var(--color-text-primary, #f5f0e8)',
        fontFamily: 'var(--font-geist-sans), var(--app-font-sans)',
      }}
    >
      <style>{`
        .landing code, .landing .mono { font-family: var(--font-geist-mono), var(--app-font-mono); }
        .landing p code { font-size: 0.9em; color: #FF8A5C; }
      `}</style>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      {/* Single soft glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{ background: 'radial-gradient(ellipse 40% 55% at 50% 0%, rgba(255,108,55,0.10), transparent 70%)' }}
      />

      {/* Header */}
      <header className="relative z-10 w-full max-w-5xl mx-auto px-6 h-16 flex items-center justify-between">
        <PutmanLogo size={26} showText={true} />
        <nav className="flex items-center gap-1 text-[13px]">
          <a
            href={GITHUB_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label="GitHub"
            className="inline-flex items-center justify-center w-9 h-9 text-neutral-500 hover:text-white rounded-lg transition-colors"
          >
            <GithubMark className="w-[18px] h-[18px]" />
          </a>
          {!isDesktopApp && (
            <Link
              href="/version"
              title="Putman Desktop for Windows & Linux"
              className="hidden sm:inline-flex items-center px-3 h-9 text-neutral-500 hover:text-white rounded-lg transition-colors"
            >
              Desktop
            </Link>
          )}
          <button
            type="button"
            onClick={handleContinueWork}
            className="ml-1 inline-flex items-center h-9 px-3.5 bg-white/[0.06] hover:bg-white/[0.1] text-neutral-100 font-medium rounded-lg transition-colors cursor-pointer border-none touch-press"
          >
            {hasPreviousWork ? 'Continue' : 'Open app'}
          </button>
        </nav>
      </header>

      <main className="relative z-10 w-full max-w-5xl mx-auto px-6 flex-1 flex flex-col items-center">
        {/* Hero */}
        <section className="pt-20 sm:pt-28 flex flex-col items-center text-center">
          <span className="mono text-[12px] text-neutral-500 tracking-wide">
            open source · MIT · no account
          </span>

          <h1 className="mt-6 text-[42px] sm:text-6xl md:text-[68px] font-medium tracking-[-0.05em] leading-[1.02] text-white">
            API flows, chained.
          </h1>

          <p className="mt-5 text-base sm:text-[17px] text-neutral-500 max-w-md leading-relaxed">
            Chain requests, pass tokens, carry cookies.
            <br className="hidden sm:block" /> Runs in your browser. Stays on your machine.
          </p>

          <div className="mt-9 flex items-center gap-2">
            <button
              type="button"
              onClick={handleContinueWork}
              className="inline-flex items-center gap-2 h-10 px-4 bg-[#FF6C37] hover:bg-[#FF7D4D] text-white font-medium text-[14px] rounded-lg transition-colors cursor-pointer border-none touch-press"
            >
              {hasPreviousWork ? (
                <>
                  <span>Continue</span>
                  {workflowCount > 0 && (
                    <span className="mono text-[11px] text-white/70">
                      {workflowCount} {workflowCount === 1 ? 'workflow' : 'workflows'}
                    </span>
                  )}
                </>
              ) : (
                <span>Start building</span>
              )}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <a
              href={GITHUB_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 h-10 px-4 text-neutral-400 hover:text-white font-medium text-[14px] rounded-lg transition-colors"
            >
              <span>GitHub</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </a>
          </div>
        </section>

        {/* Minimal chain preview */}
        <section aria-label="Example request chain" className="mt-20 w-full max-w-md">
          <ol className="relative mono text-[13px] space-y-2">
            <span aria-hidden="true" className="absolute left-[19px] top-6 bottom-6 w-px bg-gradient-to-b from-[#FF6C37]/60 to-[#FF6C37]/0" />
            {[
              { m: 'POST', c: 'text-amber-400', p: '/signup', r: <span className="text-neutral-600">201</span> },
              { m: 'POST', c: 'text-amber-400', p: '/login', r: <span className="text-[#FF8A5C]">→ {'{{token}}'}</span> },
              { m: 'GET', c: 'text-emerald-400', p: '/me', r: <span className="text-emerald-400">200 ✓</span> },
            ].map((s) => (
              <li key={s.p} className="relative flex items-center gap-4 h-12 pl-3 pr-4 rounded-xl bg-white/[0.03]">
                <span className="w-4 h-4 rounded-full bg-[#09090b] ring-1 ring-[#FF6C37]/70 grid place-items-center">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#FF6C37]" />
                </span>
                <span className={`w-10 text-[11px] font-semibold ${s.c}`}>{s.m}</span>
                <span className="text-neutral-200">{s.p}</span>
                <span className="ml-auto text-[12px]">{s.r}</span>
              </li>
            ))}
          </ol>
        </section>

        {/* Features */}
        <section className="mt-28 mb-24 w-full max-w-3xl">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-7">
            {FEATURES.map((f) => (
              <div key={f.tag}>
                <div className="mono text-[11px] text-neutral-500">{f.tag}</div>
                <p className="mt-1.5 text-[14px] leading-relaxed text-neutral-300">{f.body}</p>
              </div>
            ))}
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full max-w-5xl mx-auto px-6 py-8 flex items-center justify-between text-[12px] text-neutral-600">
        <span>Putman · MIT</span>
        <div className="flex items-center gap-5">
          <a href={GITHUB_URL} target="_blank" rel="noopener noreferrer" className="hover:text-neutral-300 transition-colors">GitHub</a>
          <a href={EDGE_RUNNER_URL} target="_blank" rel="noopener noreferrer" className="hover:text-neutral-300 transition-colors">Edge runner</a>
          {!isDesktopApp && (
            <Link href="/version" className="hover:text-neutral-300 transition-colors">Desktop</Link>
          )}
        </div>
      </footer>
    </div>
  );
}

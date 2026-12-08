import type { Metadata, Viewport } from 'next';
import './globals.css';
import { Navbar } from '@/components/Navbar';
import { MotionProvider } from '@/components/MotionProvider';
import { CommandPalette } from '@/components/CommandPalette';
import { THEME_CATALOG } from '@/core/theme/themes';
import { ThemeProvider } from '@/core/theme/themeContext';
import { WorkflowHeaderProvider } from '@/core/workflowHeaderContext';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://putman.r8r.in';

export const viewport: Viewport = {
  themeColor: '#FF6C37',
  colorScheme: 'dark light',
  width: 'device-width',
  initialScale: 1,
};

export const metadata: Metadata = {
  metadataBase: new URL(APP_URL),
  title: {
    default: 'Putman | Open Source API Workflow & Journey Runner',
    template: '%s | Putman',
  },
  description:
    'The lightweight, local-first API workflow runner. Chain sequential HTTP requests, extract dynamic variables via JSONPath, and test multi-step backend journeys with zero cloud lock-in.',
  applicationName: 'Putman',
  keywords: [
    'API workflow runner',
    'chained API testing',
    'Postman alternative',
    'open source API client',
    'REST client',
    'local first API runner',
    'API test automation',
    'JSONPath token extraction',
    'cookie jar API testing',
    'multi-step HTTP runner',
    'sequential API requests',
    'developer tools',
    'API journey testing',
    'offline first developer tool',
    'browser API runner',
  ],
  authors: [{ name: 'Putman Core Team' }],
  creator: 'Putman',
  publisher: 'Putman',
  category: 'developer tools',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  alternates: {
    canonical: '/',
  },
  robots: {
    index: true,
    follow: true,
    nocache: false,
    googleBot: {
      index: true,
      follow: true,
      noimageindex: false,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: '/',
    siteName: 'Putman API Workflow Runner',
    title: 'Putman | Open Source API Workflow & Journey Runner',
    description:
      'The lightweight, local-first API workflow runner. Chain sequential HTTP requests, extract dynamic variables, and test multi-step backend journeys with zero setup.',
    images: [
      {
        url: '/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Putman - Open Source API Workflow Runner',
        type: 'image/png',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Putman | Open Source API Workflow & Journey Runner',
    description:
      'Chain sequential HTTP requests, extract dynamic variables via JSONPath, and validate backend journeys in your browser.',
    images: ['/og-image.png'],
    creator: '@putman_dev',
  },
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: '/apple-touch-icon.png',
  },
  manifest: '/manifest.json',
};

/**
 * Zero-flash theme bootstrap: applies the saved theme's data attributes & CSS variables
 * before first paint (ThemeProvider otherwise applies them only after hydration).
 * Variable names mirror src/core/theme/themeContext.tsx.
 */
const THEME_VAR_MAP: Record<string, string> = {
  canvas: '--color-canvas', surface: '--color-surface', surfaceHover: '--color-surface-hover',
  surfaceActive: '--color-surface-active', input: '--color-input', textPrimary: '--color-text-primary',
  textSecondary: '--color-text-secondary', textMuted: '--color-text-muted', borderSubtle: '--color-border-subtle',
  borderProminent: '--color-border-prominent', accent: '--color-accent', accentContrast: '--color-accent-contrast',
  accentHighlight: '--color-accent-highlight', badgeBg: '--color-badge-bg', badgeText: '--color-badge-text',
  methodGet: '--color-method-get', methodPost: '--color-method-post', methodPut: '--color-method-put',
  methodDelete: '--color-method-delete', methodPatch: '--color-method-patch',
};
const themeBootstrapData = Object.fromEntries(
  Object.values(THEME_CATALOG).map((t) => [
    t.id,
    { type: t.type, vars: Object.fromEntries(Object.entries(t.colors).map(([k, v]) => [THEME_VAR_MAP[k], v])) },
  ])
);
const themeBootstrapScript = `(function(){try{var T=${JSON.stringify(themeBootstrapData).replace(/</g, '\\u003c')};var id=localStorage.getItem('putman_active_theme');var t=id&&T[id];if(!t)return;var r=document.documentElement;r.setAttribute('data-theme',id);r.setAttribute('data-theme-type',t.type);for(var k in t.vars){if(k!=='undefined')r.style.setProperty(k,t.vars[k]);}var c=localStorage.getItem('putman_editor_text_color');if(t.type==='light'&&(!c||c.toLowerCase()==='#f8fafc'))c=t.vars['--color-text-primary'];if(c)r.style.setProperty('--editor-code-color',c);}catch(e){}})();`;

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" data-theme="putman-dark" data-theme-type="dark" className="h-full antialiased" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrapScript }} />
      </head>
      <body className="min-h-full flex flex-col selection:bg-[#f5f0e8] selection:text-black font-sans antialiased transition-colors duration-200" style={{ backgroundColor: 'var(--color-canvas, #09090b)', color: 'var(--color-text-primary, #f5f0e8)' }}>
        <ThemeProvider>
          <WorkflowHeaderProvider>
            <MotionProvider>
              <Navbar />
              <main className="flex-1 w-full">{children}</main>
              <CommandPalette />
            </MotionProvider>
          </WorkflowHeaderProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}

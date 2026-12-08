import { Geist, Geist_Mono } from 'next/font/google';

// Self-hosted at build time by next/font (no runtime requests to Google).
// Exposed as CSS variables so they can be scoped to specific pages.
export const geistSans = Geist({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-geist-sans',
});

export const geistMono = Geist_Mono({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-geist-mono',
});

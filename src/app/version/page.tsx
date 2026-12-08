import type { Metadata } from 'next';
import { DesktopVersionView } from '@/components/DesktopVersionView';
import { LATEST_DESKTOP_VERSION } from '@/lib/releaseInfo';

export const metadata: Metadata = {
  title: `Download Putman Desktop v${LATEST_DESKTOP_VERSION}`,
  description: 'Download the latest Putman Desktop for Windows and Linux: native Rust engine, zero CORS, local-first.',
  alternates: { canonical: '/version' },
};

/** /version: latest Putman Desktop release and downloads. */
export default function LatestVersionPage() {
  return <DesktopVersionView />;
}

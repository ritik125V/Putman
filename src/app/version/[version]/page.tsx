import type { Metadata } from 'next';
import { DesktopVersionView } from '@/components/DesktopVersionView';
import { LATEST_DESKTOP_VERSION, getVersionStatus } from '@/lib/releaseInfo';

type VersionPageProps = { params: Promise<{ version: string }> };

const normalize = (raw: string) => decodeURIComponent(raw).trim().replace(/^v/i, '').slice(0, 32);

export async function generateMetadata({ params }: VersionPageProps): Promise<Metadata> {
  const version = normalize((await params).version);
  const status = getVersionStatus(version);
  return {
    title: status === 'outdated' ? `Update available: v${LATEST_DESKTOP_VERSION}` : `Putman Desktop v${version}`,
    description: `Version status for Putman Desktop v${version}. Latest release: v${LATEST_DESKTOP_VERSION}.`,
    robots: { index: false, follow: true },
  };
}

/**
 * /version/<current-version>
 * Opened by Putman Desktop's "Check for Updates…" to tell users whether they need to upgrade.
 */
export default async function DesktopVersionPage({ params }: VersionPageProps) {
  const version = normalize((await params).version);
  return <DesktopVersionView currentVersion={version} status={getVersionStatus(version)} />;
}

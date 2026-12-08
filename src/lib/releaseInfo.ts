/**
 * Putman Desktop release metadata — single source of truth for the website's version pages.
 *
 * Release checklist: bump `LATEST_DESKTOP_VERSION` here AND `version` in PutmanDesktop/package.json,
 * then tag PutmanDesktop with `v<version>` so CI publishes installers with the asset names below.
 * Consumed by: /version, /version/[version] and /api/version (polled by the desktop app).
 */

export const LATEST_DESKTOP_VERSION = '1.1.0';
export const LATEST_DESKTOP_RELEASE_DATE = '2026-12-08';

export const DESKTOP_REPO_URL = 'https://github.com/ritik125V/putman-desktop';
export const DESKTOP_RELEASES_URL = `${DESKTOP_REPO_URL}/releases`;

export interface DesktopDownload {
  id: string;
  platform: 'Windows' | 'Linux';
  label: string;
  description: string;
  fileName: string;
  url: string;
}

/** Asset names must match `artifactName` patterns in PutmanDesktop/package.json. */
export function getDesktopDownloads(version: string = LATEST_DESKTOP_VERSION): DesktopDownload[] {
  const base = `${DESKTOP_RELEASES_URL}/download/v${version}`;
  const asset = (fileName: string) => ({ fileName, url: `${base}/${fileName}` });
  return [
    {
      id: 'win-setup',
      platform: 'Windows',
      label: 'Windows Installer',
      description: '64-bit · .exe (recommended)',
      ...asset(`Putman-Setup-${version}.exe`),
    },
    {
      id: 'win-portable',
      platform: 'Windows',
      label: 'Windows Portable',
      description: '64-bit · no install required',
      ...asset(`Putman-${version}-Portable.exe`),
    },
    {
      id: 'linux-appimage',
      platform: 'Linux',
      label: 'Linux AppImage',
      description: 'x86_64 · runs on most distributions',
      ...asset(`Putman-${version}-x86_64.AppImage`),
    },
    {
      id: 'linux-deb',
      platform: 'Linux',
      label: 'Debian / Ubuntu',
      description: 'amd64 · .deb package',
      ...asset(`putman-desktop_${version}_amd64.deb`),
    },
  ];
}

/** Parses "1.2.3" / "v1.2.3" (pre-release suffixes ignored). Returns null when malformed. */
export function parseVersion(input: string | null | undefined): [number, number, number] | null {
  const match = String(input ?? '')
    .trim()
    .replace(/^v/i, '')
    .match(/^(\d{1,4})\.(\d{1,4})\.(\d{1,4})(?:[-+][0-9A-Za-z.-]+)?$/);
  return match ? [Number(match[1]), Number(match[2]), Number(match[3])] : null;
}

/** 1 if a > b, -1 if a < b, 0 if equal or either is malformed. */
export function compareVersions(a: string, b: string): number {
  const pa = parseVersion(a);
  const pb = parseVersion(b);
  if (!pa || !pb) return 0;
  for (let i = 0; i < 3; i++) {
    if (pa[i] !== pb[i]) return pa[i] > pb[i] ? 1 : -1;
  }
  return 0;
}

export type VersionStatus = 'outdated' | 'current' | 'ahead' | 'invalid';

export function getVersionStatus(version: string): VersionStatus {
  if (!parseVersion(version)) return 'invalid';
  const cmp = compareVersions(version, LATEST_DESKTOP_VERSION);
  return cmp < 0 ? 'outdated' : cmp > 0 ? 'ahead' : 'current';
}

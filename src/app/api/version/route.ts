import { NextResponse } from 'next/server';
import {
  LATEST_DESKTOP_VERSION,
  LATEST_DESKTOP_RELEASE_DATE,
  DESKTOP_RELEASES_URL,
  getDesktopDownloads,
} from '@/lib/releaseInfo';

const APP_URL = process.env.NEXT_PUBLIC_APP_URL || 'https://putman.r8r.in';

/**
 * GET /api/version
 * Latest Putman Desktop release, polled by the desktop app's version checker (no identifiers collected).
 */
export function GET() {
  return NextResponse.json(
    {
      product: 'putman-desktop',
      latest: LATEST_DESKTOP_VERSION,
      releasedAt: LATEST_DESKTOP_RELEASE_DATE,
      versionPage: `${APP_URL}/version/${LATEST_DESKTOP_VERSION}`,
      releasesUrl: DESKTOP_RELEASES_URL,
      downloads: getDesktopDownloads().map(({ id, platform, fileName, url }) => ({ id, platform, fileName, url })),
    },
    {
      headers: {
        'Cache-Control': 'public, max-age=300, s-maxage=300, stale-while-revalidate=3600',
        'Access-Control-Allow-Origin': '*',
      },
    }
  );
}

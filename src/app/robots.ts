import { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || 'https://putman.r8r.in';

  // A single `*` group: crawlers that match a named group ignore the `*` group
  // entirely, so per-bot `allow: '/'` groups would silently drop these disallows.
  return {
    rules: [
      {
        userAgent: '*',
        allow: '/',
        disallow: [
          '/api/', // runtime endpoints
          '/i/', // encrypted tiny-import links (private, per-user)
          '/workflows/', // per-workflow editor/report/scale-test views (local data only)
          '/storage',
          '/profile',
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}

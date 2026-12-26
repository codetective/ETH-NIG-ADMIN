import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The old Events pages moved into the event console. Temporary (307), so browsers do not cache them for good.
  async redirects() {
    const from = '/tickets-command/events';
    const to = '/tickets-command/events-v2';
    const tab = (value: string, section: string) => ({
      source: `${from}/:eventId`, has: [{ type: 'query' as const, key: 'tab', value }], destination: `${to}/:eventId/${section}`, permanent: false,
    });
    return [
      tab('fields', 'fields'),
      tab('discounts', 'promotions'),
      tab('registrations', 'registrations'),
      { source: `${from}/:eventId/discounts`, destination: `${to}/:eventId/promotions`, permanent: false },
      { source: `${from}/:path*`, destination: `${to}/:path*`, permanent: false },
    ];
  },
  async headers() {
    return [
      { source: '/tickets-command/reset-password', headers: [{ key: 'Cache-Control', value: 'private, no-store' }, { key: 'Referrer-Policy', value: 'no-referrer' }] },
      { source: '/tickets-command/accept-invitation', headers: [{ key: 'Cache-Control', value: 'private, no-store' }, { key: 'Referrer-Policy', value: 'no-referrer' }] },
    ];
  },
};

export default nextConfig;

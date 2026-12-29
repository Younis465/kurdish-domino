// Entry point. Static files come from /public; accounts and live play go to the Hub.
export { Hub } from './hub.js';

const SECURITY = {
  'content-security-policy': "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; connect-src 'self'; media-src 'self' blob:; frame-src https://www.youtube-nocookie.com; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin', // YouTube's player needs to know which site it is on
  'permissions-policy': 'camera=(), geolocation=(), microphone=(self)',
  'strict-transport-security': 'max-age=31536000',
};

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/ws' || url.pathname.startsWith('/api/')) {
      // Browsers always send Origin on these; refuse other sites acting for a player.
      const origin = req.headers.get('origin');
      if ((url.pathname === '/ws' || req.method !== 'GET') && origin !== url.origin) return new Response('origin', { status: 403 });
      return env.HUB.get(env.HUB.idFromName('main'), { locationHint: 'me' }).fetch(req);
    }
    // The page itself, with full addresses so WhatsApp can show a preview card.
    const page = await env.ASSETS.fetch(new URL('/', url.origin));
    const html = (await page.text()).replaceAll('__ORIGIN__', url.origin);
    return new Response(html, { headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache', ...SECURITY } });
  },
};

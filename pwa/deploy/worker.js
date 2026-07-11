// Cloudflare Worker — CORS proxy for wiki edits AND AI API calls
// Deploy: npx wrangler deploy
// PWA setting: enter the worker URL as the CORS Proxy

const WIKI_API = 'https://wiki.fosscell.org/api.php';

export default {
  async fetch(request) {
  const url = new URL(request.url);
  const path = decodeURIComponent(url.pathname).replace(/^\/+/, '');

    if (request.method === 'OPTIONS') {
      return new Response(null, { headers: corsHeaders('*') });
    }

    if (request.method === 'POST') {
      // Wiki edit proxy
      if (path === 'wiki') {
        const body = await request.formData();
        const resp = await fetch(WIKI_API, {
          method: 'POST',
          headers: { 'User-Agent': 'NITC-Wiki-PWA/1.0' },
          body,
        });
        return proxyResponse(resp);
      }

      // AI API proxy (the target URL is in the body or path)
      // Path format: /{encoded-target-url}
      if (path.startsWith('http')) {
        const target = decodeURIComponent(path);
        const body = await request.json();
        const resp = await fetch(target, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': request.headers.get('Authorization') || '',
          },
          body: JSON.stringify(body),
        });

        const respHeaders = corsHeaders('*');
        respHeaders.set('Content-Type', 'application/json');
        const text = await resp.text();
        return new Response(text, { status: resp.status, headers: respHeaders });
      }
    }

    return new Response('Not found', { status: 404 });
  },
};

function proxyResponse(resp) {
  const headers = corsHeaders('*');
  headers.set('Content-Type', 'application/json');
  return new Response(resp.body, { status: resp.status, headers });
}

function corsHeaders(origin) {
  return new Headers({
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Max-Age': '86400',
  });
}

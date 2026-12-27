// Cloudflare Worker in front of the static build (see wrangler.jsonc).
// Redirects http:// to https://, adds security and cache headers, and serves
// /404.html with status 404 for unknown paths.

const SECURITY_HEADERS = {
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'strict-origin-when-cross-origin',
  'X-Frame-Options': 'DENY',
  'Strict-Transport-Security': 'max-age=31536000; includeSubDomains',
}

// Local hosts keep http:// so `wrangler dev` works without TLS
const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '[::1]'])

// Copies a response and adds the security headers plus the cache rule:
// hashed build files are cached for a year, HTML pages always revalidate
function withHeaders(response, { hashed = false } = {}) {
  const headers = new Headers(response.headers)
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, value)
  }
  if (hashed) {
    headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  } else if ((headers.get('Content-Type') || '').includes('text/html')) {
    headers.set('Cache-Control', 'public, max-age=0, must-revalidate')
  }
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  })
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url)

    if (url.protocol === 'http:' && !LOCAL_HOSTS.has(url.hostname)) {
      url.protocol = 'https:'
      return withHeaders(Response.redirect(url.toString(), 301))
    }

    const asset = await env.ASSETS.fetch(request)
    const hashed = url.pathname.startsWith('/assets/')
    if (asset.status !== 404) {
      return withHeaders(asset, { hashed })
    }

    // Unknown path: show the custom 404 page but keep the 404 status
    const page = await env.ASSETS.fetch(new URL('/404.html', url.origin))
    const headers = new Headers(page.headers)
    headers.set('Content-Type', 'text/html; charset=utf-8')
    return withHeaders(new Response(page.body, { status: 404, headers }))
  },
}

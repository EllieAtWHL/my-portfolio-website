import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

// Next.js dev mode (HMR, react-refresh) needs 'unsafe-eval'; production doesn't.
const scriptSrc = ["'self'", "'unsafe-inline'", ...(isDev ? ["'unsafe-eval'"] : [])];

// Third-party embeds actually used on the site (YouTube videos, Spotify track embed
// on the London 2012 blog, OpenStreetMap on Spurs Women stadium pages, Bluesky post
// embeds on Spurs Women match media) plus the hosts VideoGrid calls client-side for
// oEmbed metadata (src/lib/youtube.ts), Supabase (auth + data), FullStory
// (public/fullstory-init.js) and Vercel Analytics (@vercel/analytics/next, which
// loads its script from va.vercel-scripts.com rather than same-origin). img-src is
// left broad (https:) because the portfolio side of the site links out to a wide,
// one-off set of external preview images (see OG `images` arrays across
// src/app/**/page.tsx) that aren't worth enumerating host-by-host.
// Verified against a live dev-server pass over the home page, Spurs Women home
// (videos/podcasts/news), a match page (icon_svg), the interactive stadium map,
// the London 2012 Spotify embed, and the Lightning Rollout YouTube embeds - see
// WEB-70 PR description for the checklist. Bluesky's embed.bsky.app script-src
// entry added under WEB-146 - it was missing entirely, silently blocking every
// Bluesky post embedded as match media. WEB-147 added Instagram post embeds
// (www.instagram.com for embed.js and the iframe it renders) and Bluesky's
// public AppView (public.api.bsky.app) for resolving a post author's handle to
// the DID the Bluesky embed needs.
// WEB-242: the contact form (src/app/contact-me/page.tsx) was missed by the
// WEB-70 pass - on localhost it skips reCAPTCHA and simulates submission, so
// neither gap could show up in dev. Since WEB-70 shipped, production blocked
// both Google reCAPTCHA (script + iframe) and the form's POST to Salesforce
// Web-to-Lead (form-action 'self'), so no contact form message got through.
// The reCAPTCHA sources are Google's documented path-scoped ones
// (developers.google.com/recaptcha/docs/faq#im-using-content-security-policy-csp-on-my-website.-how-can-i-configure-it-to-work-with-recaptcha).
// WEB-304: talk pages (/speaking/[slug]) embed Google Slides' "Publish to web"
// iframe, served from docs.google.com/presentation/d/e/.../embed. Scoped to the
// /presentation/ path so no other Google Docs content can be framed.
// Verify any change here against a production build (`next build && next
// start`) served on a non-localhost hostname, e.g. http://127.0.0.1:3000.
const CSP_DIRECTIVES = [
  "default-src 'self'",
  `script-src ${scriptSrc.join(' ')} https://edge.fullstory.com https://va.vercel-scripts.com https://embed.bsky.app https://www.instagram.com https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co https://www.youtube.com https://noembed.com https://*.fullstory.com https://public.api.bsky.app",
  'frame-src https://www.youtube.com https://open.spotify.com https://www.openstreetmap.org https://embed.bsky.app https://www.instagram.com https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/ https://docs.google.com/presentation/',
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://webto.salesforce.com",
  "frame-ancestors 'self'",
];

// upgrade-insecure-requests is added in production only, and never for requests
// to localhost (see headers() below). The dev server and Playwright's CI server
// (a production build, WEB-343) serve plain http://localhost. Upgrading that
// breaks every request in WebKit, which doesn't exempt localhost the way
// Chromium and Firefox do: its CSS, fonts and JS then fail with a TLS error,
// the page never hydrates, and link clicks don't navigate.
const UPGRADE_INSECURE_REQUESTS = 'upgrade-insecure-requests';

function securityHeaders({ upgradeInsecureRequests }: { upgradeInsecureRequests: boolean }) {
  const csp = [...CSP_DIRECTIVES, ...(upgradeInsecureRequests ? [UPGRADE_INSECURE_REQUESTS] : [])];
  return [
    { key: 'Content-Security-Policy', value: csp.join('; ') },
    { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    {
      key: 'Permissions-Policy',
      value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()',
    },
    ...(isDev ? [] : [{ key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' }]),
  ];
}

// Next matches `host` against the request's hostname, without the port.
const LOCALHOST = [{ type: 'host' as const, value: 'localhost' }];

const nextConfig: NextConfig = {
  /* config options here */
  reactCompiler: true,
  // sharp (src/app/spurs-women/api/admin/photo-upload/route.ts, WEB-148) ships a
  // platform-specific native binary. Without this, Next's serverless bundler
  // can mis-trace/exclude that binary for the Vercel Lambda's target platform,
  // so the function crashes at import time before our route handler's own
  // try/catch ever runs - which surfaced client-side as an HTML error page
  // (Vercel's generic crash page) instead of a JSON error response.
  serverExternalPackages: ['sharp'],
  // serverExternalPackages alone wasn't enough on Vercel: confirmed via a real
  // phone test that the deployed function could load the sharp addon itself
  // but not its libvips-cpp.so.* shared library (ERR_DLOPEN_FAILED) - Next's
  // automatic output-file tracing follows require()/import() calls, but
  // libvips is loaded dynamically via dlopen() at the native (C++) level,
  // which static tracing can't see. sharp's actual native binaries live under
  // the separate @img/sharp-<platform>-<arch> and
  // @img/sharp-libvips-<platform>-<arch> packages (not inside node_modules/sharp
  // itself), so both need to be force-included.
  //
  // Scoped to the one route that runs sharp in a function, and to the Linux
  // x64 (glibc) packages Vercel's functions run on (WEB-340): an "/api/**/*"
  // key with all of @img put ~84 MB into every API route and filled the free
  // plan's Function Storage. The talk QR PNG route also uses sharp, but it's
  // force-static, so sharp only runs at build time there. On a non-Linux
  // machine the @img patterns match nothing, which is expected.
  //
  // The key ends in /route on purpose: Turbopack matches keys as substrings,
  // so a bare ".../api/admin/photo-upload" also matched .../finalize (which
  // doesn't use sharp), and outputFileTracingExcludes can't take an included
  // file back out. Checked against the build's .nft.json trace files.
  outputFileTracingIncludes: {
    '/spurs-women/api/admin/photo-upload/route': [
      './node_modules/sharp/**/*',
      // Plain JS, required by sharp at load time (tiny, so forced too).
      './node_modules/@img/colour/**/*',
      './node_modules/@img/sharp-linux-x64/**/*',
      './node_modules/@img/sharp-libvips-linux-x64/**/*',
    ],
  },
  images: {
    // Player profile photos (profile_image_url, admin-entered free text - see
    // WEB-83) are always jsDelivr-served URLs from the spurs-women-photo-gallery
    // repo in practice, matching the match-photo manifest system's CDN_PROVIDER
    // (see reference/photo-gallery/README.md). Scoped to that repo's own path,
    // not the whole jsDelivr host, so next/image won't optimize (and thereby
    // proxy) an unrelated jsDelivr-hosted URL if one ever ended up in the field.
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.jsdelivr.net',
        // jsDelivr's GitHub path is /gh/{user}/{repo}@{ref}/{path} - the ref
        // is appended directly to the repo name with no slash before it, so
        // it needs its own single-segment `*` (a `**` here would only match
        // within one path segment, same as `*` - it only gets "globstar"
        // behaviour spanning slashes as a standalone segment) ahead of the
        // `/**` that matches the rest of the path. Verified against a real
        // manifest URL from reference/photo-gallery/README.md via live
        // /_next/image requests: this pattern proxies a real file (404 from
        // jsDelivr itself, past the allowlist check) while a different repo
        // under the same host, and a different host entirely, both correctly
        // 400 at the allowlist check.
        pathname: '/gh/EllieAtWHL/spurs-women-photo-gallery@*/**',
      },
    ],
  },
  async headers() {
    return [
      // Exactly one of these two matches each request: production (any real
      // hostname) gets upgrade-insecure-requests, localhost never does.
      {
        source: '/(.*)',
        missing: LOCALHOST,
        headers: securityHeaders({ upgradeInsecureRequests: !isDev }),
      },
      {
        source: '/(.*)',
        has: LOCALHOST,
        headers: securityHeaders({ upgradeInsecureRequests: false }),
      },
      {
        // Transition only (WEB-197): the first release registered Bobbin's
        // worker with the slash-less scope "/bobbin", wider than
        // /bobbin/sw.js may claim by default. Browsers that visited it keep
        // that registration, and its update checks fail without this header
        // - stranding them on the old version. With it, they update to the
        // current worker, whose page then unregisters the old "/bobbin"
        // registration (src/pwa.ts) and registers "/bobbin/". Safe to remove
        // once old installs have had time to update.
        source: '/bobbin/sw.js',
        headers: [{ key: 'Service-Worker-Allowed', value: '/bobbin' }],
      },
    ];
  },
  async rewrites() {
    // Bobbin is a static Vite build in public/bobbin/ (WEB-197), not a Next
    // route: serve its page at /bobbin/play. Its assets are requested by
    // their real /bobbin/... paths and need no rewrite.
    return [{ source: '/bobbin/play', destination: '/bobbin/index.html' }];
  },
  async redirects() {
    // The game lives at /bobbin/play, inside its app scope "/bobbin/". The
    // scope must end in a slash: Android installs a web app by registering
    // which links it opens, and a slash-less scope ("/bobbin") let it be
    // confused with the site's other installed app (Spurs Women), so Chrome
    // on Android said "already installed" and couldn't open it. "/bobbin/"
    // itself can't be the page, because Next redirects "/bobbin/" to
    // "/bobbin" - so the friendly /bobbin URL forwards here instead.
    // Temporary (307) so the target can still change.
    //
    // The Salesforce pages moved under /salesforce (WEB-229); their old URLs
    // are shared in blog posts and social links, so they redirect permanently
    // (308). Their public/ assets moved with them, so each old prefix also
    // forwards everything under it: that covers each Lightning Rollout part
    // (to its own new URL) and any hotlinked image or video. The bare
    // prefixes get their own entries and the wildcards use :path+ (not
    // :path*): on Vercel an empty :path* left a trailing slash on the
    // destination, costing a second redirect hop (WEB-236).
    //
    // The API moved from /api/* into /spurs-women/api/* (WEB-255, decision
    // 0025). Its public and cache-revalidate URLs are published and called by
    // scripts, so they redirect permanently: 308 keeps the method and body, so
    // a POST to the old revalidate URL still works. These must stay redirects,
    // never rewrites: middleware runs before rewrites, so it would see the old
    // path and skip the admin guard. That's also why the old /api/admin/*
    // paths get nothing and just 404 - only the site's own admin page called
    // them.
    return [
      { source: '/api/spurs-women-news', destination: '/spurs-women/api/news', permanent: true },
      { source: '/api/spurs-women-videos', destination: '/spurs-women/api/videos', permanent: true },
      { source: '/api/podcasts', destination: '/spurs-women/api/podcasts', permanent: true },
      { source: '/api/seasons', destination: '/spurs-women/api/seasons', permanent: true },
      { source: '/api/cache/:path+', destination: '/spurs-women/api/cache/:path+', permanent: true },
      { source: '/bobbin', destination: '/bobbin/play', permanent: false },
      { source: '/salesforce-orgs', destination: '/salesforce/free-and-trial-orgs', permanent: true },
      {
        source: '/img/orgsPreview.png',
        destination: '/salesforce/free-and-trial-orgs/orgsPreview.png',
        permanent: true,
      },
      { source: '/lightning-rollout', destination: '/salesforce/lightning-rollout', permanent: true },
      { source: '/lightning-rollout/:path+', destination: '/salesforce/lightning-rollout/:path+', permanent: true },
      { source: '/ghl', destination: '/salesforce/fantasy-football-draft', permanent: true },
      { source: '/ghl/:path+', destination: '/salesforce/fantasy-football-draft/:path+', permanent: true },
    ];
  },
};

export default nextConfig;

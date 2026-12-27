import type { Metadata, Viewport } from 'next';
import { Nokora } from 'next/font/google';
import './globals.css';
import ThemeProvider from '../components/ThemeProvider';
import Script from 'next/script';
import { OfflineBanner } from '../components/OfflineBanner';
import { ServiceWorkerRegistration } from '../components/ServiceWorkerRegistration';
import CookieConsentProvider from '../components/CookieConsentProvider';
import { CookieConsentBanner } from '../components/CookieConsentBanner';
import { FullStoryLoader } from '../components/FullStoryLoader';
import { ConsentGatedVercelScripts } from '../components/ConsentGatedVercelScripts';
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL } from '@/lib/site';

const nokora = Nokora({
  subsets: ['khmer', 'latin'],
  weight: ['100', '200', '300', '400', '500', '600', '700', '800', '900'],
  variable: '--font-nokora',
  display: 'swap',
});

// Name-first titles/description so the site ranks for "Ellie Matthewman"
// (WEB-238). The template appends the name to every page's own title; the
// Spurs Women layout overrides it with its own so fan-site pages aren't
// branded with Ellie's name. No `alternates.canonical` here - it would be
// inherited by every page and point them all at the home page. No root
// openGraph/applicationName either: openGraph is replaced wholesale by any
// page that sets its own (nearly all do), and both would otherwise brand the
// Spurs Women pages, which set none, as "Ellie Matthewman".
export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  // Set here rather than with an app/favicon.ico file, which Next.js adds to
  // every page, so the Spurs Women layout can replace these with its own.
  icons: {
    icon: [
      { url: '/icon.svg', type: 'image/svg+xml' },
      { url: '/favicon.ico', sizes: '48x48' },
    ],
    apple: '/apple-touch-icon.png',
  },
};

// A route-tree viewport export (e.g. spurs-women/layout.tsx) overrides this
// per-route; a plain <meta> tag here wouldn't be replaceable that way and
// would just end up duplicated alongside the override.
export const viewport: Viewport = {
  // The navbar colour, which is the same forest green in light and dark mode
  // (--dark-panel in variables.css; a CSS variable can't be used here).
  themeColor: '#17382a',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning data-theme-loading className={nokora.variable}>
      <head>
        <Script src="/theme-script.js" strategy="beforeInteractive" />
      </head>
      <body suppressHydrationWarning>
        <ThemeProvider>
          <CookieConsentProvider>
            <OfflineBanner />
            {/* Rendered before {children} (fixed positioning keeps it visually
                bottom-of-viewport regardless of DOM order) so keyboard users
                reach Accept/Reject early instead of after the entire page. */}
            <CookieConsentBanner />
            {children}
            <FullStoryLoader />
            <ConsentGatedVercelScripts />
          </CookieConsentProvider>
        </ThemeProvider>
        <ServiceWorkerRegistration />
      </body>
    </html>
  );
}

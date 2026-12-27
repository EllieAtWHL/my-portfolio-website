import type { Metadata, Viewport } from 'next';
import '../globals.css';
import '../../styles/spurs-theme-layer.css';
import SpursHeader from '../../components/spurs-women/SpursHeader';
import SpursFooter from '../../components/spurs-women/SpursFooter';
import { SpursWrapper } from '../../components/SpursWrapper';
import { SkipLink } from '../../components/SkipLink';

export const metadata: Metadata = {
  // Own template so the root layout's "%s | Ellie Matthewman" doesn't get
  // appended to fan-site pages - their titles (via src/lib/metadata.ts)
  // already carry the section name.
  title: {
    absolute: 'Tottenham Hotspur Women',
    template: '%s',
  },
  description: 'Latest news, matches, and updates for Tottenham Hotspur Women FC',
  manifest: '/spurs-women/manifest.webmanifest',
  icons: {
    // The navy version of the main site's favicon, sized for a browser tab.
    // The 512px PNG stays in the manifest for the installed app.
    icon: [
      { url: '/spurs-women/icons/icon.svg', type: 'image/svg+xml' },
      { url: '/spurs-women/icons/favicon.ico', sizes: '48x48' },
    ],
    apple: '/spurs-women/icons/apple-touch-icon.png',
  },
  // Manifest-driven install covers Android; iOS Safari ignores the manifest
  // for "Add to Home Screen" and needs these instead.
  appleWebApp: {
    capable: true,
    // 'default' keeps the status bar opaque and content below it - the
    // fixed SpursHeader has no safe-area-inset padding, so
    // 'black-translucent' (full-bleed under the status bar/notch) would
    // clip the top of the nav on iOS.
    statusBarStyle: 'default',
    title: 'Spurs Women',
  },
};

export const viewport: Viewport = {
  themeColor: '#081521',
};

export default function SpursWomenLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    // The header sits inside SpursWrapper (it's position: fixed, so this
    // doesn't move it) so the Spurs colour scope in spurs-theme.css, including
    // the focus ring, covers the navbar too.
    <SpursWrapper>
      <SkipLink />
      <SpursHeader />
      {children}
      <SpursFooter />
    </SpursWrapper>
  );
}

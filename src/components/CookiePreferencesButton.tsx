'use client';

import { Button } from './Button';
import { useCookieConsent } from './CookieConsentProvider';

interface CookiePreferencesButtonProps {
  className?: string;
}

// A labelled "Cookie preferences" button that reopens the cookie banner, for
// use in page content - the privacy policy and the blocked-embed fallback
// (EmbedConsentFallback). The footers use their own icon-only version. Inside
// Spurs Women, the secondary level takes Spurs colours from spurs-theme.css.
export function CookiePreferencesButton({ className }: CookiePreferencesButtonProps) {
  const { openPreferences } = useCookieConsent();

  return (
    <Button variant="secondary" size="sm" className={className} onClick={openPreferences}>
      Cookie preferences
    </Button>
  );
}

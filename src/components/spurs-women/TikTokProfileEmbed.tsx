'use client';

import { useEffect, useRef } from 'react';
import { useCookieConsent } from '../CookieConsentProvider';
import { EmbedConsentFallback } from '../ConsentGatedEmbed';
import { loadEmbedScript } from '@/lib/social-embed';

// WEB-390 MOCK-UP: TikTok's Creator Profile Embed for @spurswomen, to try on the
// Vercel preview before deciding whether to keep it. Not production-ready yet
// (no tests, cookie policy or privacy page changes).
const TIKTOK_USERNAME = 'spurswomen';
const TIKTOK_PROFILE_URL = `https://www.tiktok.com/@${TIKTOK_USERNAME}`;

export default function TikTokProfileEmbed() {
  const containerRef = useRef<HTMLDivElement>(null);
  const { hasConsent: hasConsentFor, isConsentKnown } = useCookieConsent();
  const hasConsent = hasConsentFor('embeds');

  useEffect(() => {
    // TikTok's embed sets tiktok.com cookies, so it stays behind the
    // "Embedded content" consent category like InstagramPost.
    if (!hasConsent || !containerRef.current) return;

    containerRef.current.innerHTML = '';

    // TikTok's documented creator-profile markup (the oEmbed output for
    // https://www.tiktok.com/@spurswomen, built via the DOM).
    const blockquote = document.createElement('blockquote');
    blockquote.className = 'tiktok-embed';
    blockquote.setAttribute('cite', TIKTOK_PROFILE_URL);
    blockquote.setAttribute('data-unique-id', TIKTOK_USERNAME);
    blockquote.setAttribute('data-embed-type', 'creator');
    blockquote.style.maxWidth = '780px';
    blockquote.style.minWidth = '288px';
    blockquote.style.margin = '0 auto';
    const section = document.createElement('section');
    const link = document.createElement('a');
    link.className = 'spurs-text venue-link';
    link.href = `${TIKTOK_PROFILE_URL}?refer=creator_embed`;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = `@${TIKTOK_USERNAME}`;
    section.appendChild(link);
    blockquote.appendChild(section);
    containerRef.current.appendChild(blockquote);

    // embed.js has no re-scan API, but it watches the DOM (MutationObserver),
    // so a blockquote added after it has loaded is still picked up.
    loadEmbedScript('https://www.tiktok.com/embed.js', undefined);
  }, [hasConsent]);

  if (!isConsentKnown) return null;

  if (!hasConsent) {
    return (
      <div key="fallback" className="text-center">
        <EmbedConsentFallback
          service="TikTok"
          href={TIKTOK_PROFILE_URL}
          linkLabel="See Spurs Women's latest videos on TikTok"
          theme="spurs"
        />
      </div>
    );
  }

  return <div key="embed" ref={containerRef}></div>;
}

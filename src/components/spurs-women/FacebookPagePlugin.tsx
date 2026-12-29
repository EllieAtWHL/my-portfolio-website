'use client';

import { ConsentGatedEmbed } from '../ConsentGatedEmbed';

// WEB-390 MOCK-UP (optional comparison): Meta's Page Plugin, iframe version
// (no Facebook SDK script), timeline tab. Meta caps it at 500px wide.
const FACEBOOK_PAGE_URL = 'https://www.facebook.com/SpursWomen/';

export default function FacebookPagePlugin() {
  const src = `https://www.facebook.com/plugins/page.php?${new URLSearchParams({
    href: FACEBOOK_PAGE_URL,
    tabs: 'timeline',
    width: '500',
    height: '700',
    small_header: 'false',
    adapt_container_width: 'true',
    hide_cover: 'false',
    show_facepile: 'false',
  }).toString()}`;

  return (
    <div className="text-center">
      <ConsentGatedEmbed
        service="Facebook"
        href={FACEBOOK_PAGE_URL}
        linkLabel="See Spurs Women's latest posts on Facebook"
        theme="spurs"
      >
        <iframe
          title="Spurs Women on Facebook"
          src={src}
          width="500"
          height="700"
          className="mx-auto max-w-full border-0 overflow-hidden"
          loading="lazy"
          allow="encrypted-media"
        />
      </ConsentGatedEmbed>
    </div>
  );
}

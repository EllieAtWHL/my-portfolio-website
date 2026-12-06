'use client';

import MainSitePage from '@/components/MainSitePage';
import Link from 'next/link';
import { Button } from '@/components/Button';
import { useEffect } from 'react';
import { trackEvent, trackPageView } from '@/lib/fullstory';
import { SALESFORCE_CERTIFICATIONS, SALESFORCE_YEARS } from '@/lib/site';

/**
 * Credentials strip under the hero (WEB-274): who Ellie is at a glance, each
 * item linking to the on-site page that backs it up. Internal links only.
 */
export const HIGHLIGHTS = [
  { title: 'Golden Hoodie', detail: 'Salesforce, 2026', href: '/experience#awards' },
  { title: 'Community Advisory Board', detail: 'Inaugural member', href: '/experience#volunteer' },
  {
    title: `${SALESFORCE_YEARS}+ years in Salesforce`,
    detail: `${SALESFORCE_CERTIFICATIONS} certifications`,
    href: '/experience#certs',
  },
  { title: 'Conference speaker', detail: 'UK, Ireland & France', href: '/speaking' },
  { title: 'London Developer Group', detail: 'Co-leader', href: '/about-me' },
] as const;

/**
 * Client half of the home page (tracking + animated hero). The page itself
 * (src/app/page.tsx) stays a server component so it can export metadata and
 * structured data (WEB-238).
 */
export default function HomeHero() {
  useEffect(() => {
    // Track home page view
    trackPageView('/', 'Home');
  }, []);

  const handleContactClick = () => {
    trackEvent('Button Clicked', {
      buttonName: 'Contact Me',
      page: '/',
      section: 'hero',
      timestamp: new Date().toISOString()
    });
  };

  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          {/* The name is the page's single <h1> - it's what search engines
              weigh most for a "Ellie Matthewman" query. The tagline keeps
              its .heading-1 look but as <p>s, so there aren't three h1s. */}
          <h1 className="heading-2 text-center">Ellie Matthewman</h1>
          <p className="heading-1 slideLeft">Leader.</p>
          <p className="heading-1 slideRight">Mentor.</p>
          <p className="heading-1 slideDown">Advocate.</p>
          {/* Same words as Ellie's LinkedIn headline (WEB-276). */}
          <p className="home-strapline fadeIn">
            Building scalable Salesforce solutions and the developers of tomorrow
          </p>
          <div className="contactMe fadeIn">
            <Button variant="primary" asChild onClick={handleContactClick}>
              <Link href="/contact-me">
                Contact Me
              </Link>
            </Button>
          </div>
          <ul className="home-highlights" aria-label="Highlights">
            {HIGHLIGHTS.map((item) => (
              <li key={item.href + item.title}>
                <Link href={item.href} className="home-highlight">
                  <span className="home-highlight-title">{item.title}</span>
                  <span className="home-highlight-detail">{item.detail}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </MainSitePage>
  );
}

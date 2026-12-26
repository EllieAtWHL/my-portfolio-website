'use client';

import MainSitePage from '@/components/MainSitePage';
import Link from 'next/link';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';
import { useEffect } from 'react';
import { trackEvent, trackPageView } from '@/lib/fullstory';
import { LINKTREE_URL } from '@/lib/site';

export default function ThankYou() {
  useEffect(() => {
    // Track thank you page view
    trackPageView('/contact-me/thank-you', 'Contact Thank You');

    // Track successful form submission
    trackEvent('Form Completed', {
      formType: 'contact',
      step: 'thank_you_page',
      timestamp: new Date().toISOString(),
    });
  }, []);

  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <div className="max-w-2xl mx-auto">
            <div className="page-header">
              <h1 className="page-title">Thank you</h1>
              <p className="page-subtitle">Your message is on its way to me</p>
            </div>

            <Card variant="highlight" padding="lg">
              <p>
                Thanks for getting in touch. I read every message that comes through this form myself, and I&apos;ll
                reply by email as soon as I can.
              </p>
              <div className="flex flex-wrap justify-center gap-4">
                <Button variant="primary" size="lg" asChild>
                  <Link href="/">Back to home</Link>
                </Button>
                <Button variant="secondary" size="lg" asChild>
                  <a href={LINKTREE_URL} target="_blank" rel="noopener noreferrer">
                    Find me elsewhere
                  </a>
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </div>
    </MainSitePage>
  );
}

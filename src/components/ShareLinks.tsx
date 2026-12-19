'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Button } from '@/components/Button';
import { blueskyShareUrl, linkedInShareUrl } from '@/lib/share';

interface ShareLinksProps {
  /** The canonical URL to share. */
  url: string;
  /** Used for the native share sheet and as the text of the Bluesky post. */
  title: string;
}

type CopyStatus = 'idle' | 'copied' | 'failed';

// Whether the browser has a native share sheet. The server can't know, so it
// (and hydration) renders without the button, and the client adds it after.
// It never changes, so there's nothing to subscribe to.
const subscribeToNothing = () => () => {};
const hasNativeShare = () => typeof navigator.share === 'function';
const noNativeShareOnServer = () => false;

/**
 * Share options for a page (WEB-306): the browser's own share sheet where
 * there is one (mostly mobile), plus Bluesky, LinkedIn and copy link. The
 * service links are plain links, so nothing loads from those services until
 * the visitor clicks. Built to be reused, e.g. for Spurs Women sharing (WEB-60).
 */
export function ShareLinks({ url, title }: ShareLinksProps) {
  const canNativeShare = useSyncExternalStore(subscribeToNothing, hasNativeShare, noNativeShareOnServer);
  const [copyStatus, setCopyStatus] = useState<CopyStatus>('idle');

  // Only the confirmation clears itself. The failure message holds the URL for
  // the visitor to copy by hand, so it stays until they try again.
  useEffect(() => {
    if (copyStatus !== 'copied') return;
    const timer = setTimeout(() => setCopyStatus('idle'), 3000);
    return () => clearTimeout(timer);
  }, [copyStatus]);

  const nativeShare = async () => {
    try {
      await navigator.share({ title, url });
    } catch {
      // Dismissing the share sheet rejects too; there's nothing to report either way.
    }
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyStatus('copied');
    } catch {
      setCopyStatus('failed');
    }
  };

  return (
    <div className="share-links">
      <ul className="share-links-list">
        {canNativeShare && (
          <li>
            <Button variant="secondary" size="sm" onClick={nativeShare}>
              Share…
            </Button>
          </li>
        )}
        <li>
          <Button variant="secondary" size="sm" asChild>
            <a href={blueskyShareUrl(title, url)} target="_blank" rel="noopener noreferrer">
              Bluesky
            </a>
          </Button>
        </li>
        <li>
          <Button variant="secondary" size="sm" asChild>
            <a href={linkedInShareUrl(url)} target="_blank" rel="noopener noreferrer">
              LinkedIn
            </a>
          </Button>
        </li>
        <li>
          <Button variant="secondary" size="sm" onClick={copyLink}>
            Copy link
          </Button>
        </li>
      </ul>
      <p className="share-links-status" role="status">
        {copyStatus === 'copied' && 'Link copied'}
        {copyStatus === 'failed' && `Couldn't copy the link: ${url}`}
      </p>
    </div>
  );
}

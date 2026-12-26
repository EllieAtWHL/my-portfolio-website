'use client';

import { useState } from 'react';
import { Button } from './Button';

interface BannerProps {
  message: string;
  highlightedText?: string;
  type?: 'warning' | 'info';
  dismissible?: boolean;
  className?: string;
}

// Site tokens only (WEB-354): info is a flat panel like a Card, warning
// matches the contact page's flat warning callout (.outdated-banner).
const bannerStyles = {
  warning: {
    container:
      'bg-warning-bg border-warning-border text-warning-text dark:bg-warning-dark-fill dark:border-warning-dark-line dark:text-warning-dark-text',
    icon: 'text-warning-text dark:text-warning-dark-text',
    iconPath:
      'M8.257 3.099c.765-1.36 2.722-1.36 3.486 0l5.58 9.92c.75 1.334-.213 2.98-1.742 2.98H4.42c-1.53 0-2.493-1.646-1.743-2.98l5.58-9.92zM11 13a1 1 0 11-2 0 1 1 0 012 0zm-1-8a1 1 0 00-1 1v3a1 1 0 002 0V6a1 1 0 00-1-1z',
  },
  info: {
    container:
      'bg-light-panel border-light-line text-neutral-gray dark:bg-dark-panel dark:border-dark-line dark:text-dark-text',
    icon: 'text-brand-dark dark:text-dark-accent',
    iconPath:
      'M18 10a8 8 0 11-16 0 8 8 0 0116 0zm-7-4a1 1 0 11-2 0 1 1 0 012 0zM9 9a1 1 0 000 2v3a1 1 0 001 1h1a1 1 0 100-2v-3a1 1 0 00-1-1H9z',
  },
};

export default function UpdateBanner({
  message,
  highlightedText,
  type = 'warning',
  dismissible = true,
  className = '',
}: BannerProps) {
  const [isVisible, setIsVisible] = useState(true);

  if (!isVisible) return null;

  const styles = bannerStyles[type];

  return (
    <div className={`border rounded-[var(--corner-md)] px-4 py-3 ${styles.container} ${className}`}>
      <div className="flex items-center gap-3">
        <svg
          className={`h-5 w-5 flex-shrink-0 ${styles.icon}`}
          fill="currentColor"
          viewBox="0 0 20 20"
          aria-hidden="true"
        >
          <path fillRule="evenodd" d={styles.iconPath} clipRule="evenodd" />
        </svg>
        <p className="text-sm flex-1">
          {highlightedText ? (
            <>
              <span className="font-semibold">{highlightedText}</span> {message}
            </>
          ) : (
            message
          )}
        </p>
        {dismissible && (
          // text-current: the quiet button takes the banner's own text colour,
          // which is checked against the banner's fill.
          <Button
            variant="ghost"
            size="xs"
            type="button"
            onClick={() => setIsVisible(false)}
            className="flex-shrink-0 text-current"
            aria-label="Dismiss"
          >
            <svg className="h-4 w-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </Button>
        )}
      </div>
    </div>
  );
}

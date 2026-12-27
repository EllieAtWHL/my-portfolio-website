'use client';

import type { ReactNode } from 'react';

interface IconButtonProps {
  onClick: () => void;
  label: string;
  children: ReactNode;
  className?: string;
}

// Icon-only trigger based on the original site's #stats-icon (a small, quiet
// glyph in an outlined circle, not a filled button) - see
// myPortfolioWebsite/regicide/regicide.css. Since WEB-359 it's quiet through
// the soft-text colour, like the shared ghost button, rather than opacity, and
// takes the site's focus ring. Shared by the stats and rules
// triggers so they always look identical side by side.
// Deliberately a raw <button>, not the shared Button component: Button always
// carries filled background/padding styling, which is exactly what this
// control is meant to avoid. Noted as intentional in reference/BUTTON_MIGRATION.md.
export function IconButton({ onClick, label, children, className = '' }: IconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className={`p-1.5 rounded-full border border-light-line bg-transparent text-light-text-soft hover:bg-[var(--brand-opacity-10)] hover:text-neutral-gray dark:border-dark-line dark:text-dark-text-soft dark:hover:bg-[var(--accent-bright-opacity-15)] dark:hover:text-dark-text transition-colors duration-200 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand-dark dark:focus-visible:outline-3 dark:focus-visible:outline-offset-3 dark:focus-visible:outline-dark-highlight ${className}`}
    >
      {children}
    </button>
  );
}

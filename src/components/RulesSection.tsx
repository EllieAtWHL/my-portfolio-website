'use client';

import type { ReactNode } from 'react';

// One collapsible section of a game's "How to play" modal (Regicide's and
// Microbrew's), so the two read and behave the same.
export function RulesSection({
  title,
  defaultOpen = false,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: ReactNode;
}) {
  return (
    <details open={defaultOpen} className="group border-t border-light-line dark:border-dark-line first:border-t-0">
      <summary className="flex items-center justify-between gap-3 cursor-pointer list-none py-3 font-semibold text-lg [&::-webkit-details-marker]:hidden">
        <span>{title}</span>
        <svg
          className="w-4 h-4 flex-shrink-0 text-light-text-soft dark:text-dark-text-soft transition-transform duration-200 group-open:rotate-180"
          fill="none"
          stroke="currentColor"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
        </svg>
      </summary>
      {/* Same colour tokens as the shared .modal-content p rule, so lists and
          tables read the same as the paragraphs around them */}
      <div className="pb-4 space-y-3 text-[var(--brand-primary-darkest)] dark:text-[var(--dark-text)]">{children}</div>
    </details>
  );
}

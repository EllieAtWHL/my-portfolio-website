'use client';

import React, { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  variant?: 'default' | 'highlight' | 'bordered' | 'accent' | 'spursAccent';
  padding?: 'sm' | 'md' | 'lg';
  hover?: boolean;
  clickable?: boolean;
  onClick?: () => void;
  /** Inline styles, e.g. CSS custom properties a variant's CSS reads. */
  style?: React.CSSProperties;
}

export function Card({
  children,
  className = '',
  variant = 'default',
  padding = 'md',
  hover = true,
  clickable = false,
  onClick,
  style,
}: CardProps) {
  // No box-border utility here: globals.css's universal `*, *::before,
  // *::after { box-sizing: border-box; }` reset already covers every
  // element, so an explicit box-border class would only duplicate it.
  const baseClasses = 'transition-all duration-300 w-full max-w-full';

  const variantClasses = {
    default: 'bg-light-panel shadow-lg dark:bg-dark-panel dark:border dark:border-dark-line dark:shadow-none',
    highlight: 'highlight',
    bordered:
      'bg-light-panel border-2 border-light-line shadow-lg dark:bg-dark-panel dark:border-dark-text-soft dark:shadow-none',
    accent: 'accent-card',
    spursAccent: 'spurs-accent-card',
  };

  const paddingClasses = {
    sm: 'p-4',
    md: 'p-6',
    lg: 'p-8',
  };

  // The accent variants lift in their own CSS (`.accent-card.hover-enabled:hover`
  // and the Spurs equivalent, the same 4px and shadow as the Projects cards), so
  // they don't also get the Tailwind lift: `hover:-translate-y-1` sets
  // `translate`, which adds to the CSS `transform`, and lifted them 8px (WEB-362).
  const ownsHover = variant === 'accent' || variant === 'spursAccent';
  const hoverClasses =
    hover && clickable
      ? ownsHover
        ? 'hover-enabled'
        : 'hover:shadow-xl hover:-translate-y-1 hover-enabled'
      : 'no-hover';
  // Only an onClick makes the card itself a button. `clickable` without one is
  // visual only: the card sits inside a link, or holds a `.stretched-link` title,
  // which is the single tab stop, and `card-link-target` draws that link's focus
  // ring on the card (main-theme.css).
  // Making it focusable too gave every link-wrapped card a second, dead tab stop (WEB-350).
  const isInteractive = Boolean(onClick);
  const interactiveClasses = isInteractive
    ? 'cursor-pointer card-focusable'
    : clickable
      ? 'cursor-pointer card-link-target'
      : '';

  const classes = [
    baseClasses,
    variantClasses[variant],
    paddingClasses[padding],
    hoverClasses,
    interactiveClasses,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (!onClick) return;
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onClick();
    }
  };

  return (
    <div
      className={`rounded-[var(--card-radius)] ${classes}`}
      style={style}
      onClick={onClick}
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={isInteractive ? handleKeyDown : undefined}
    >
      {children}
    </div>
  );
}

'use client';

import { cn } from '@/lib/utils';

interface SpursTabButtonProps {
  isActive: boolean;
  onClick: () => void;
  disabled?: boolean;
  children: React.ReactNode;
  className?: string;
}

export default function SpursTabButton({ isActive, onClick, disabled, children, className }: SpursTabButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-pressed={isActive}
      // Styled in spurs-theme.css (.spurs-tab), like the main site's tabs.
      className={cn('spurs-tab', isActive && 'is-active', className)}
    >
      {children}
    </button>
  );
}

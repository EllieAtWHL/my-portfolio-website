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
      className={cn(
        'px-3 py-2 font-medium transition-all duration-200 rounded-t-lg text-sm border-b-2',
        isActive
          ? 'text-[var(--spurs-dark-accent)] bg-[var(--spurs-dark-bg-1)] border-[var(--spurs-dark-accent)]'
          : 'text-[var(--spurs-text-body-dark)] hover:text-[var(--spurs-dark-accent)] bg-[var(--spurs-dark-opacity-30)] border-transparent',
        className
      )}
    >
      {children}
    </button>
  );
}

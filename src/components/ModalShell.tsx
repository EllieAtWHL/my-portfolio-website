'use client';

import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Button } from './Button';
import { useFocusTrap } from '@/hooks/useFocusTrap';
import { cn } from '@/lib/utils';

interface ModalShellProps {
  /** Defaults to true, for modals only ever mounted while shown (`{show && <X />}`). */
  isOpen?: boolean;
  onClose: () => void;
  /** The id of the caller's heading, from useId(), for aria-labelledby. */
  titleId: string;
  /** A heading to sit beside the close button in the header row (closePlacement 'row' only). */
  title?: ReactNode;
  closeLabel?: string;
  /**
   * 'row' (default): the close button in its own row above the content, in
   * normal flow, so it can't overlap a long heading. 'overlay': the round dark
   * button in the corner, for content that opens with a photo (the award modal).
   */
  closePlacement?: 'row' | 'overlay';
  /** Extra classes on the dialog card, e.g. a max width. */
  className?: string;
  /** Extra classes on the header row (closePlacement 'row' only). */
  headerClassName?: string;
  children: ReactNode;
}

/**
 * The plumbing every main-site modal shares (WEB-112): portalled to <body>,
 * focus trapped with Escape to close, page scroll locked while open, and
 * closed by a backdrop click or the close button. Callers supply the content.
 */
export function ModalShell({
  isOpen = true,
  onClose,
  titleId,
  title,
  closeLabel = 'Close',
  closePlacement = 'row',
  className,
  headerClassName,
  children,
}: ModalShellProps) {
  const containerRef = useFocusTrap<HTMLDivElement>(isOpen, onClose);

  useEffect(() => {
    if (!isOpen) return;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const closeButton =
    closePlacement === 'overlay' ? (
      <Button
        variant="ghost"
        size="xs"
        type="button"
        className="modal-close text-2xl leading-none"
        onClick={onClose}
        aria-label={closeLabel}
      >
        &times;
      </Button>
    ) : (
      <div className={cn('flex items-center justify-between gap-4', headerClassName)}>
        {title}
        <Button variant="ghost" size="xs" type="button" className="ml-auto" onClick={onClose} aria-label={closeLabel}>
          <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </Button>
      </div>
    );

  return createPortal(
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- click-outside-to-close backdrop; Escape (handled by useFocusTrap on the dialog below) is the keyboard equivalent, not a key event on this div
    <div className="modal-overlay" onClick={onClose}>
      {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- only stops the backdrop's close click from bubbling, not a real interactive handler */}
      <div
        ref={containerRef}
        className={cn('modal-content', className)}
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        {closeButton}
        {children}
      </div>
    </div>,
    document.body
  );
}

'use client';

import { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

/**
 * Inside a closed <details> (other than its own <summary>), so not shown and
 * not in the Tab order: the games' collapsible rules sections. Checks every
 * enclosing <details>, since a summary of an open section inside a closed one
 * is hidden too.
 */
function isInClosedDetails(element: HTMLElement): boolean {
  for (let details = element.closest('details'); details; details = details.parentElement?.closest('details') ?? null) {
    const ownSummary = element.tagName === 'SUMMARY' && element.parentElement === details;
    if (!details.open && !ownSummary) return true;
  }
  return false;
}

const focusableIn = (container: HTMLElement): HTMLElement[] =>
  Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => !isInClosedDetails(el));

/**
 * Standard dialog focus behaviour: moves focus into the container when it
 * opens, traps Tab/Shift+Tab inside it, closes on Escape, and restores focus
 * to whatever was focused before it opened when it closes/unmounts. Pass a
 * constant `true` for `isOpen` from components that are only ever mounted
 * while open (e.g. modals rendered via `{show && <Modal />}`).
 *
 * `onClose` is read through a ref, so callers can pass an inline arrow: if it
 * were an effect dependency, every parent re-render would re-run the effect,
 * pulling focus back to the first control and losing the element to restore.
 */
export function useFocusTrap<T extends HTMLElement>(isOpen: boolean, onClose: () => void) {
  const containerRef = useRef<T>(null);
  const previouslyFocusedRef = useRef<HTMLElement | null>(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!isOpen) return;

    previouslyFocusedRef.current = document.activeElement as HTMLElement | null;

    const container = containerRef.current;
    const initialFocusable = container ? focusableIn(container) : [];
    (initialFocusable[0] ?? container)?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
        return;
      }

      if (event.key !== 'Tab' || !container) return;

      const focusableElements = focusableIn(container);
      if (focusableElements.length === 0) {
        event.preventDefault();
        return;
      }

      const first = focusableElements[0];
      const last = focusableElements[focusableElements.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      previouslyFocusedRef.current?.focus();
    };
  }, [isOpen]);

  return containerRef;
}

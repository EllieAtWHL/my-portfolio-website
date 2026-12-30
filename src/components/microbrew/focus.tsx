'use client';

import { useEffect, useRef, type ReactNode } from 'react';
import { cn } from '@/lib/utils';

// Keyboard focus in Microbrew (WEB-186). Many controls take themselves away
// when used: a "Show my cards" gate, a Brewery space once taken, End brew.
// The browser then drops focus back to the top of the page, so the next Tab
// starts from the navbar. These catch it on something nearby instead.

/** True when nothing useful has focus: the page itself, a removed element, or a disabled button. */
export function focusIsLost(): boolean {
  const focused = document.activeElement;
  return !focused || focused === document.body || !focused.isConnected || (focused as HTMLButtonElement).disabled;
}

/**
 * A ref for an element (give it tabIndex={-1}) that takes the focus when it
 * appears, if the focus was lost: e.g. the instructions a "Show my cards"
 * button reveals as it disappears.
 */
export function useCatchFocus<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  useEffect(() => {
    if (focusIsLost()) ref.current?.focus({ preventScroll: true });
  }, []);
  return ref;
}

/** Wraps content a button reveals as it disappears, so the focus lands on it (see useCatchFocus). */
export function FocusCatcher({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useCatchFocus<HTMLDivElement>();
  return (
    <div ref={ref} tabIndex={-1} className={cn('outline-none', className)}>
      {children}
    </div>
  );
}

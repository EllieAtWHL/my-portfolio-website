import type { Metadata } from 'next';
import { notFound } from 'next/navigation';

// Next.js only renders a nested not-found.tsx for notFound() calls, so an
// unmatched URL would otherwise fall through to the root 404, outside the
// Spurs Women layout. Every more specific /spurs-women route wins over this
// catch-all, so it only ever sees unknown paths (WEB-364).
export const metadata: Metadata = {
  title: 'Page Not Found - Tottenham Hotspur Women',
};

export default function SpursWomenUnknownPath() {
  notFound();
}

import Link from 'next/link';
import { Button } from '@/components/Button';
import { GoalpostGame } from '@/components/GoalpostGame';

// Renders inside the Spurs Women layout (navbar, footer, navy theme) both for
// a Spurs page that calls notFound() and, via the [...missing] catch-all, for
// any unknown /spurs-women/* path. Everything else keeps the main site's 404
// in src/app/not-found.tsx (WEB-364). Both share GoalpostGame, which takes
// the Spurs colours inside .spurs-wrapper (WEB-101).
export default function SpursWomenNotFound() {
  return (
    <main id="main-content" className="p-8 pb-footer-clearance">
      <div className="not-found-page">
        <p className="not-found-code">404</p>
        <h1 className="spurs-text font-bold mb-4 text-2xl">Page not found</h1>
        <p className="not-found-message">
          We couldn&apos;t find that page. It may have moved, or the link may be wrong. Fancy a few shots while
          you&apos;re here?
        </p>
        <GoalpostGame />
        <div className="not-found-actions">
          <Button variant="primary" asChild>
            <Link href="/spurs-women">Back to Spurs Women home</Link>
          </Button>
          <Button variant="secondary" asChild>
            <Link href="/spurs-women/matches">View matches</Link>
          </Button>
        </div>
      </div>
    </main>
  );
}

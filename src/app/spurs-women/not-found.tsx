import Link from 'next/link';
import { Button } from '@/components/Button';
import { Card } from '@/components/Card';

// Renders inside the Spurs Women layout (navbar, footer, navy theme) both for
// a Spurs page that calls notFound() and, via the [...missing] catch-all, for
// any unknown /spurs-women/* path. Everything else keeps the main site's 404
// in src/app/not-found.tsx (WEB-364).
export default function SpursWomenNotFound() {
  return (
    <main id="main-content" className="p-8 pb-footer-clearance">
      <div className="max-w-2xl mx-auto text-center">
        <Card variant="spursAccent" padding="lg">
          <p className="spurs-text font-bold mb-2 text-4xl">404</p>
          <h1 className="spurs-text font-bold mb-4 text-2xl">Page not found</h1>
          <p className="spurs-text mb-6">
            We couldn&apos;t find that page. It may have moved, or the link may be wrong.
          </p>
          <div className="flex flex-wrap justify-center gap-4">
            <Button variant="primary" asChild>
              <Link href="/spurs-women">Back to Spurs Women home</Link>
            </Button>
            <Button variant="secondary" asChild>
              <Link href="/spurs-women/matches">View matches</Link>
            </Button>
          </div>
        </Card>
      </div>
    </main>
  );
}

import Link from 'next/link';
import MainSitePage from '@/components/MainSitePage';
import { Button } from '@/components/Button';
import { GoalpostGame } from '@/components/GoalpostGame';

// The 404 for every path outside /spurs-women, which has its own in
// src/app/spurs-women/not-found.tsx. Both share GoalpostGame (WEB-101).
export default function NotFound() {
  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <div className="not-found-page">
            <p className="not-found-code">404</p>
            <h1 className="heading-1">Page not found</h1>
            <p className="not-found-message">Looks like the ball hit the post! This page doesn&apos;t exist.</p>
            <GoalpostGame />
            <div className="not-found-actions">
              <Button variant="primary" size="lg" asChild>
                <Link href="/">Back to Home</Link>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </MainSitePage>
  );
}

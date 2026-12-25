import Link from 'next/link';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Card } from '@/components/Card';
import { CoSpeaker } from '@/components/CoSpeaker';
import MainSitePage from '@/components/MainSitePage';
import { SITE_IMAGE } from '@/lib/site';
import {
  ARTICLES,
  FEATURED_IN,
  SPEAKING_BREADCRUMBS,
  TALKS,
  VIDEOS_AND_PODCASTS,
  formatDate,
  splitTalks,
  talkPath,
  userGroupTalksAsTalks,
  type MediaItem,
  type Talk,
} from '@/lib/speaking';

const DESCRIPTION =
  "Ellie Matthewman's conference talks, user group sessions, panels, videos, podcasts and articles from the Salesforce community.";

export const metadata = {
  alternates: { canonical: '/speaking' },
  title: 'Speaking & Media',
  description: DESCRIPTION,
  openGraph: {
    title: 'Speaking & Media | Ellie Matthewman',
    description: DESCRIPTION,
    url: '/speaking',
    type: 'website',
    images: [SITE_IMAGE],
  },
  twitter: {
    card: 'summary',
    title: 'Speaking & Media | Ellie Matthewman',
    description: DESCRIPTION,
    images: [SITE_IMAGE],
  },
};

// Rebuild daily so upcoming talks move to "past" without a redeploy.
export const revalidate = 86400;

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="highlight-link">
      {children}
    </a>
  );
}

function TalkItem({ talk }: { talk: Talk }) {
  const details = [talk.event, talk.location, talk.format].filter(Boolean).join(' · ');
  return (
    <li className="speaking-item">
      <time className="speaking-date" dateTime={talk.date}>
        {formatDate(talk.date)}
      </time>
      <div>
        <p className="speaking-title">
          {talk.slug ? (
            <Link href={talkPath(talk.slug)} className="highlight-link">
              {talk.title}
            </Link>
          ) : (
            talk.title
          )}
        </p>
        <p className="speaking-meta">
          {details}
          {talk.coSpeaker && (
            <>
              {' · with '}
              <CoSpeaker name={talk.coSpeaker} />
            </>
          )}
          {/* A talk with its own page keeps its link there, among its resources (WEB-310). */}
          {talk.link && !talk.slug && (
            <>
              {' · '}
              <ExternalLink href={talk.link.href}>{talk.link.label}</ExternalLink>
            </>
          )}
        </p>
      </div>
    </li>
  );
}

function MediaList({ items }: { items: MediaItem[] }) {
  return (
    <ul className="speaking-list">
      {items.map((item) => (
        <li key={item.href} className="speaking-item">
          <time className="speaking-date" dateTime={item.date}>
            {formatDate(item.date)}
          </time>
          <div>
            <p className="speaking-title">
              <ExternalLink href={item.href}>{item.title}</ExternalLink>
            </p>
            <p className="speaking-meta">
              {item.outlet}
              {item.note && <> · {item.note}</>}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export default function Speaking() {
  const conferences = splitTalks(TALKS);
  const userGroups = splitTalks(userGroupTalksAsTalks());
  // Upcoming user group sessions sit with upcoming conference talks.
  const upcoming = splitTalks([...conferences.upcoming, ...userGroups.upcoming]).upcoming;
  const past = conferences.past;

  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <div className="speaking-container">
            <Breadcrumbs items={SPEAKING_BREADCRUMBS} />
            <div className="page-header">
              <h1 className="page-title">Speaking &amp; Media</h1>
              <div className="page-subtitle">Talks, panels, videos and articles</div>
            </div>

            {upcoming.length > 0 && (
              <Card variant="accent" padding="md" className="mb-6 speaking-upcoming">
                <h2 id="upcoming" className="speaking-heading">
                  Upcoming Talks
                </h2>
                <ul className="speaking-list">
                  {upcoming.map((talk) => (
                    <TalkItem key={`${talk.date}-${talk.event}-${talk.title}`} talk={talk} />
                  ))}
                </ul>
              </Card>
            )}

            <Card variant="accent" padding="md" className="mb-6">
              <h2 id="conference-talks" className="speaking-heading">
                Conference Talks &amp; Panels
              </h2>
              <ul className="speaking-list">
                {past.map((talk) => (
                  <TalkItem key={`${talk.date}-${talk.event}-${talk.title}`} talk={talk} />
                ))}
              </ul>
            </Card>

            <Card variant="accent" padding="md" className="mb-6">
              <h2 id="user-groups" className="speaking-heading">
                User Groups
              </h2>
              <ul className="speaking-list">
                {userGroups.past.map((talk) => (
                  <TalkItem key={`${talk.date}-${talk.event}-${talk.title}`} talk={talk} />
                ))}
              </ul>
            </Card>

            <Card variant="accent" padding="md" className="mb-6">
              <h2 id="featured-in" className="speaking-heading">
                Featured In
              </h2>
              <p className="speaking-intro">Articles where Salesforce Ben asked me for expert input and quotes.</p>
              <MediaList items={FEATURED_IN} />
            </Card>

            <Card variant="accent" padding="md" className="mb-6">
              <h2 id="videos-and-podcasts" className="speaking-heading">
                Videos &amp; Podcasts
              </h2>
              <MediaList items={VIDEOS_AND_PODCASTS} />
            </Card>

            <Card variant="accent" padding="md" className="mb-6">
              <h2 id="articles" className="speaking-heading">
                Articles
              </h2>
              <MediaList items={ARTICLES} />
              <p className="speaking-intro">
                I also wrote a three-part series on moving from Salesforce Classic to Lightning:{' '}
                <Link href="/salesforce/lightning-rollout" className="highlight-link">
                  Lightning Rollout
                </Link>
                .
              </p>
            </Card>
          </div>
        </div>
      </div>
    </MainSitePage>
  );
}

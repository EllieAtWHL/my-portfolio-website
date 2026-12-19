import { Fragment } from 'react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Card } from '@/components/Card';
import { CoSpeaker } from '@/components/CoSpeaker';
import { ConsentGatedEmbed } from '@/components/ConsentGatedEmbed';
import MainSitePage from '@/components/MainSitePage';
import { SITE_IMAGE } from '@/lib/site';
import { ShareLinks } from '@/components/ShareLinks';
import {
  formatDate,
  getTalkPage,
  groupResources,
  isGoogleSlidesEmbed,
  SPEAKING_BREADCRUMBS,
  splitTalks,
  talkPath,
  talkQrFileName,
  talkQrPath,
  talkUrl,
  talksWithPages,
  type Talk,
  type TalkPage as TalkPageData,
} from '@/lib/speaking';

interface TalkPageProps {
  params: Promise<{ slug: string }>;
}

// Only talks with a slug have a page; anything else 404s rather than rendering on demand.
export const dynamicParams = false;

// Rebuild daily, like /speaking, so the slides placeholder changes once a talk's last event has happened.
export const revalidate = 86400;

export function generateStaticParams() {
  return talksWithPages().map(({ slug }) => ({ slug }));
}

const LIST_FORMAT = new Intl.ListFormat('en-GB', { type: 'conjunction' });

function talkDescription(talk: TalkPageData): string {
  const events = LIST_FORMAT.format(new Set(talk.deliveries.map((d) => d.event)));
  return talk.summary ?? `Slides and resources for "${talk.title}", Ellie Matthewman's talk at ${events}.`;
}

export async function generateMetadata({ params }: TalkPageProps): Promise<Metadata> {
  const { slug } = await params;
  const talk = getTalkPage(slug);
  if (!talk) return {};

  const path = talkPath(slug);
  const description = talkDescription(talk);
  return {
    alternates: { canonical: path },
    title: talk.title,
    description,
    openGraph: {
      title: `${talk.title} | Ellie Matthewman`,
      description,
      url: path,
      type: 'website',
      images: [SITE_IMAGE],
    },
    twitter: {
      card: 'summary',
      title: `${talk.title} | Ellie Matthewman`,
      description,
      images: [SITE_IMAGE],
    },
  };
}

function ExternalLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="highlight-link">
      {children}
    </a>
  );
}

/** The embed URL's /pubembed (or /embed) swapped for /pub: the same published deck, full-page in a new tab. */
function slidesPageUrl(embedUrl: string): string {
  return embedUrl.replace(/\/(pub)?embed(\?|$)/, '/pub$2');
}

function validSlides(delivery: Talk): string | undefined {
  return delivery.slides && isGoogleSlidesEmbed(delivery.slides) ? delivery.slides : undefined;
}

function eventDetails(delivery: Talk): string {
  return [delivery.event, delivery.location, delivery.format].filter(Boolean).join(' · ');
}

/** A single event's details, as the subtitle under the title. */
function SingleEventSubtitle({ delivery }: { delivery: Talk }) {
  return (
    <div className="page-subtitle">
      {eventDetails(delivery)} · <time dateTime={delivery.date}>{formatDate(delivery.date)}</time>
      {delivery.coSpeaker && (
        <>
          {' · with '}
          <CoSpeaker name={delivery.coSpeaker} />
        </>
      )}
    </div>
  );
}

/**
 * A talk given at several events (WEB-308): one row per event, newest first, in the /speaking list style.
 * An event that used a different title from the page's (an earlier version of the talk, WEB-310) shows it.
 * No event links: each event's deck is embedded below, and its `link` is one of the talk's resources (a test checks).
 * The only link is a co-speaker's name, to their profile (WEB-311).
 */
function EventsCard({ title, deliveries }: { title: string; deliveries: Talk[] }) {
  return (
    <Card variant="accent" padding="md" className="mb-6">
      <h2 id="events" className="speaking-heading">Events</h2>
      <ul className="speaking-list">
        {deliveries.map((delivery) => {
          const details = [delivery.location, delivery.format].filter(Boolean).join(' · ');
          return (
            <li key={`${delivery.date}-${delivery.event}`} className="speaking-item">
              <time className="speaking-date" dateTime={delivery.date}>
                {formatDate(delivery.date)}
              </time>
              <div>
                <p className="speaking-title">{delivery.event}</p>
                {delivery.title !== title && <p className="speaking-meta">As “{delivery.title}”</p>}
                {(details || delivery.coSpeaker) && (
                  <p className="speaking-meta">
                    {details}
                    {details && delivery.coSpeaker && ' · '}
                    {delivery.coSpeaker && (
                      <>
                        with <CoSpeaker name={delivery.coSpeaker} />
                      </>
                    )}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

export default async function TalkPage({ params }: TalkPageProps) {
  const { slug } = await params;
  const talk = getTalkPage(slug);
  if (!talk) notFound();

  const { deliveries } = talk;
  const repeated = deliveries.length > 1;
  // Every event's deck, newest first (WEB-310); an event reusing an earlier event's deck doesn't embed it twice.
  const decks: Array<{ from: Talk; slides: string }> = [];
  for (const delivery of deliveries) {
    const slides = validSlides(delivery);
    if (slides && !decks.some((deck) => deck.slides === slides)) decks.push({ from: delivery, slides });
  }
  const allPast = splitTalks(deliveries).upcoming.length === 0;

  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <div className="speaking-container">
            <Breadcrumbs items={[...SPEAKING_BREADCRUMBS, { label: talk.title, href: talkPath(slug) }]} />
            <div className="page-header">
              <h1 className="page-title">{talk.title}</h1>
              {repeated ? (
                <div className="page-subtitle">
                  {deliveries.length} events ·{' '}
                  <time dateTime={deliveries[deliveries.length - 1].date}>
                    {formatDate(deliveries[deliveries.length - 1].date)}
                  </time>
                  {' to '}
                  <time dateTime={deliveries[0].date}>{formatDate(deliveries[0].date)}</time>
                </div>
              ) : (
                <SingleEventSubtitle delivery={deliveries[0]} />
              )}
            </div>

            {talk.summary && <p className="speaking-intro talk-summary">{talk.summary}</p>}

            {repeated && <EventsCard title={talk.title} deliveries={deliveries} />}

            <Card variant="accent" padding="md" className="mb-6">
              <h2 id="slides" className="speaking-heading">Slides</h2>
              {decks.length > 0 ? (
                decks.map(({ from, slides }) => {
                  // A talk given at several events names which event each deck is from, even if only one has a deck.
                  const labelled = repeated;
                  return (
                    <div key={slides} className="talk-deck">
                      {labelled && (
                        <h3 className="talk-subheading">
                          {from.event} · {formatDate(from.date)}
                        </h3>
                      )}
                      {/* Google sets cookies from the embed, so it waits for "Embedded content" consent like YouTube does. */}
                      <ConsentGatedEmbed
                        service="Google Slides"
                        href={slidesPageUrl(slides)}
                        linkLabel={labelled ? `View the ${from.event} slides on Google Slides` : 'View the slides on Google Slides'}
                      >
                        <div className="talk-slides">
                          <iframe
                            src={slides}
                            title={labelled ? `Slides from ${from.event}: ${from.title}` : `Slides: ${talk.title}`}
                            loading="lazy"
                            allowFullScreen
                          />
                        </div>
                        <p className="speaking-meta talk-slides-link">
                          <ExternalLink href={slidesPageUrl(slides)}>Open the slides in a new tab</ExternalLink>
                        </p>
                      </ConsentGatedEmbed>
                    </div>
                  );
                })
              ) : (
                <p className="speaking-intro">
                  {allPast ? 'The slides will be shared here soon.' : 'The slides will be shared here after the talk.'}
                </p>
              )}
            </Card>

            {talk.resources && talk.resources.length > 0 && (
              <Card variant="accent" padding="md" className="mb-6">
                <h2 id="resources" className="speaking-heading">Resources</h2>
                {groupResources(talk.resources).map(({ group, resources }) => (
                  <Fragment key={group ?? ''}>
                    {group && <h3 className="talk-subheading">{group}</h3>}
                    <ul className="speaking-list talk-resource-list">
                      {resources.map((resource) => (
                        <li key={resource.href} className="talk-resource">
                          <span className="speaking-title">
                            <ExternalLink href={resource.href}>{resource.label}</ExternalLink>
                          </span>
                          {resource.description && <span className="talk-resource-source">{resource.description}</span>}
                        </li>
                      ))}
                    </ul>
                  </Fragment>
                ))}
              </Card>
            )}

            <Card variant="accent" padding="md" className="mb-6">
              <h2 id="share" className="speaking-heading">Share this talk</h2>
              <ShareLinks url={talkUrl(slug)} title={talk.title} />
              {/* The branded QR code (WEB-306) is built per talk by the qr.svg/qr.png routes. */}
              <details className="talk-qr">
                <summary>QR code</summary>
                {/* A plain img: it's a small static SVG from this site, so next/image has nothing to optimise. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={talkQrPath(slug, 'svg')}
                  alt={`QR code linking to ${talkUrl(slug)}`}
                  width={200}
                  height={200}
                  loading="lazy"
                />
                <p className="speaking-meta">
                  Download:{' '}
                  <a href={talkQrPath(slug, 'svg')} download={talkQrFileName(slug, 'svg')} className="highlight-link">
                    SVG
                  </a>
                  {' · '}
                  <a href={talkQrPath(slug, 'png')} download={talkQrFileName(slug, 'png')} className="highlight-link">
                    PNG
                  </a>
                </p>
              </details>
            </Card>
          </div>
        </div>
      </div>
    </MainSitePage>
  );
}

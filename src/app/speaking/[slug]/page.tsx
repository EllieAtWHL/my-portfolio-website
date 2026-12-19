import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { Card } from '@/components/Card';
import { ConsentGatedEmbed } from '@/components/ConsentGatedEmbed';
import MainSitePage from '@/components/MainSitePage';
import { SITE_IMAGE } from '@/lib/site';
import { ShareLinks } from '@/components/ShareLinks';
import {
  formatDate,
  getTalkBySlug,
  isGoogleSlidesEmbed,
  talkPath,
  talkQrFileName,
  talkQrPath,
  talkUrl,
  talksWithPages,
  type Talk,
} from '@/lib/speaking';

interface TalkPageProps {
  params: Promise<{ slug: string }>;
}

// Only talks with a slug have a page; anything else 404s rather than rendering on demand.
export const dynamicParams = false;

export function generateStaticParams() {
  return talksWithPages().map(({ slug }) => ({ slug }));
}

function talkDescription(talk: Talk): string {
  return talk.summary ?? `Slides and resources for "${talk.title}", Ellie Matthewman's talk at ${talk.event}.`;
}

export async function generateMetadata({ params }: TalkPageProps): Promise<Metadata> {
  const { slug } = await params;
  const talk = getTalkBySlug(slug);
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

export default async function TalkPage({ params }: TalkPageProps) {
  const { slug } = await params;
  const talk = getTalkBySlug(slug);
  if (!talk) notFound();

  const details = [talk.event, talk.location, talk.format].filter(Boolean).join(' · ');
  const slides = talk.slides && isGoogleSlidesEmbed(talk.slides) ? talk.slides : undefined;

  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <div className="speaking-container">
            <Breadcrumbs
              items={[
                { label: 'Home', href: '/' },
                { label: 'Speaking & Media', href: '/speaking' },
                { label: talk.title, href: talkPath(slug) },
              ]}
            />
            <div className="page-header">
              <h1 className="page-title">{talk.title}</h1>
              <div className="page-subtitle">
                {details} · <time dateTime={talk.date}>{formatDate(talk.date)}</time>
                {talk.coSpeaker && <> · with {talk.coSpeaker}</>}
              </div>
            </div>

            {talk.summary && <p className="speaking-intro talk-summary">{talk.summary}</p>}

            <Card variant="accent" padding="md" className="mb-6">
              <h2 id="slides" className="speaking-heading">Slides</h2>
              {slides ? (
                // Google sets cookies from the embed, so it waits for "Embedded content" consent like YouTube does.
                <ConsentGatedEmbed service="Google Slides" href={slidesPageUrl(slides)} linkLabel="View the slides on Google Slides">
                  <div className="talk-slides">
                    <iframe
                      src={slides}
                      title={`Slides: ${talk.title}`}
                      loading="lazy"
                      allowFullScreen
                    />
                  </div>
                  <p className="speaking-meta talk-slides-link">
                    <ExternalLink href={slidesPageUrl(slides)}>Open the slides in a new tab</ExternalLink>
                  </p>
                </ConsentGatedEmbed>
              ) : (
                <p className="speaking-intro">The slides will be shared here after the talk.</p>
              )}
            </Card>

            {talk.resources && talk.resources.length > 0 && (
              <Card variant="accent" padding="md" className="mb-6">
                <h2 id="resources" className="speaking-heading">Resources</h2>
                <ul className="speaking-list">
                  {talk.resources.map((resource) => (
                    <li key={resource.href} className="talk-resource">
                      <p className="speaking-title">
                        <ExternalLink href={resource.href}>{resource.label}</ExternalLink>
                      </p>
                      {resource.description && <p className="speaking-meta">{resource.description}</p>}
                    </li>
                  ))}
                </ul>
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

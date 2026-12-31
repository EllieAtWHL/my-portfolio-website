import Image from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/Button';
import MainSitePage from '@/components/MainSitePage';
import {
  LONDON_DEVELOPER_GROUP_LINKS,
  PROFILES,
  SALESFORCE_CERTIFICATIONS,
  SALESFORCE_YEARS,
  SITE_IMAGE,
} from '@/lib/site';
import { latestTalkPages, talkPath } from '@/lib/speaking';

const DESCRIPTION =
  'All of Ellie Matthewman (EllieAtWHL)’s links in one place: profiles, talks, the London Salesforce Developer Group and more.';

export const metadata = {
  title: 'Links',
  description: DESCRIPTION,
  alternates: { canonical: '/links' },
  openGraph: {
    title: 'Links | Ellie Matthewman',
    description: DESCRIPTION,
    url: '/links',
    images: [SITE_IMAGE],
  },
  twitter: {
    card: 'summary',
    title: 'Links | Ellie Matthewman',
    description: DESCRIPTION,
    images: [SITE_IMAGE],
  },
};

const TALKS_SHOWN = 4;

type PageLink = { label: string; url: string };

const SECTIONS: ReadonlyArray<{ id: string; title: string; links: readonly PageLink[]; rel?: string }> = [
  // rel="me" tells search engines these profiles are Ellie's own (WEB-269).
  { id: 'find-me', title: 'Find me', links: PROFILES, rel: 'me noopener noreferrer' },
  { id: 'developer-group', title: 'London Salesforce Developer Group', links: LONDON_DEVELOPER_GROUP_LINKS },
  {
    id: 'talks',
    title: 'Talks',
    links: [
      ...latestTalkPages(TALKS_SHOWN).map(({ title, slug }) => ({ label: title, url: talkPath(slug) })),
      { label: 'All talks and media', url: '/speaking' },
    ],
  },
  {
    id: 'more',
    title: 'More from this site',
    links: [
      { label: 'Projects', url: '/projects' },
      { label: 'Spurs Women fan site', url: '/spurs-women' },
    ],
  },
];

/** Replaces Ellie's Linktree (WEB-398). The footer links here from every core-site page. */
export default function Links() {
  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <div className="max-w-xl mx-auto">
            <div className="page-header">
              <Image
                src="/img/EllieProfile.jpg"
                alt=""
                width={128}
                height={128}
                priority
                className="mx-auto mb-4 h-32 w-32 rounded-full border-4 border-brand-dark object-cover dark:border-dark-accent"
              />
              <h1 className="page-title">Ellie Matthewman</h1>
              <p className="page-subtitle text-balance">
                {SALESFORCE_CERTIFICATIONS}x certified Salesforce technical leader with {SALESFORCE_YEARS}+ years in the
                ecosystem
              </p>
            </div>

            <Button variant="primary" size="lg" fullWidth asChild>
              <Link href="/contact-me">Get in touch</Link>
            </Button>

            {SECTIONS.map(({ id, title, links, rel = 'noopener noreferrer' }) => (
              <section key={id} aria-labelledby={id} className="mt-8">
                <h2 id={id} className="heading-4 mb-3 text-center">
                  {title}
                </h2>
                <ul className="m-0 flex list-none flex-col gap-3 p-0">
                  {links.map(({ label, url }) => (
                    <li key={url}>
                      <Button variant="secondary" size="lg" fullWidth asChild>
                        {url.startsWith('/') ? (
                          <Link href={url}>{label}</Link>
                        ) : (
                          <a href={url} target="_blank" rel={rel}>
                            {label}
                          </a>
                        )}
                      </Button>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        </div>
      </div>
    </MainSitePage>
  );
}

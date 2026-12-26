import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import Image from 'next/image';
import Link from 'next/link';
import MainSitePage from '@/components/MainSitePage';
import {
  JOB_TITLE,
  LINKTREE_URL,
  LONDON_DEVELOPER_GROUP_URL,
  PROFILES,
  SALESFORCE_CERTIFICATIONS,
  SALESFORCE_YEARS,
  SITE_IMAGE,
} from '@/lib/site';

// Linktree is already linked (rel="me") from the footer on every page, so it
// stays in the JSON-LD sameAs but isn't repeated here.
const VISIBLE_PROFILES = PROFILES.filter((profile) => profile.url !== LINKTREE_URL);

const DESCRIPTION =
  'About Ellie Matthewman - Salesforce developer, community group leader, mentor, London 2012 volunteer and Green Party candidate in Basildon.';

export const metadata = {
  title: 'About Me',
  description: DESCRIPTION,
  alternates: { canonical: '/about-me' },
  openGraph: {
    title: 'About Me | Ellie Matthewman',
    description: DESCRIPTION,
    url: '/about-me',
    images: [SITE_IMAGE],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'About Me | Ellie Matthewman',
    description: DESCRIPTION,
    images: [SITE_IMAGE],
  },
};

export default function AboutMe() {
  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <div className="about-container">
            <div className="page-header">
              <h1 className="page-title">About Me</h1>
              <div className="page-subtitle">Leader. Mentor. Advocate.</div>
            </div>

            <section className="intro">
              <div className="profile-container">
                <Image
                  className="profile"
                  src="/img/EllieProfile.jpg"
                  alt="Ellie Matthewman"
                  width={200}
                  height={200}
                  priority
                />
                <div className="profile-badge">
                  <span className="badge-text">{SALESFORCE_YEARS}+ Years</span>
                  <span className="badge-subtext">Salesforce Experience</span>
                </div>
              </div>

              <article className="intro-text">
                <Card variant="highlight" padding="md" className="mb-6">
                  <h2 className="heading-2">Hi there! I&apos;m Ellie Matthewman</h2>
                  <p>
                    I&apos;m a {JOB_TITLE} at Collinson Group, with over {SALESFORCE_YEARS} years in the Salesforce
                    ecosystem. Outside the day job I co-organise the London Salesforce Developer Group, speak at
                    community conferences across the UK, Ireland and France, and coach women into Salesforce
                    development. I&apos;m always looking for new challenges and ways to grow, both personally and
                    professionally.
                  </p>
                  <h3 className="profile-links-title">Find me elsewhere</h3>
                  <ul className="profile-links">
                    {VISIBLE_PROFILES.map((profile) => (
                      <li key={profile.url}>
                        <a href={profile.url} target="_blank" rel="me noopener noreferrer" className="highlight-link">
                          {profile.label}
                        </a>
                      </li>
                    ))}
                  </ul>
                </Card>

                <Card variant="accent" padding="md" className="mb-6">
                  <h3 className="heading-3">What I Do</h3>
                  <p>
                    At Collinson I lead all of our Salesforce developers across multiple global squads, working across
                    Sales Cloud, Service Cloud, Agentforce, Data 360, Loyalty Management and Revenue Cloud. I&apos;ve
                    been leading development teams since 2019, and completed a Level 3 Team Leader apprenticeship along
                    the way.
                  </p>
                  <p>
                    I hold {SALESFORCE_CERTIFICATIONS} Salesforce certifications, including the Application Architect
                    credential, and I&apos;m an All-Star Trailhead Ranger with 50 superbadges. I&apos;ve also worked
                    with Salesforce&apos;s credentials team as a subject matter expert, reviewing the Platform Developer
                    I exam and testing new superbadges before release.
                  </p>
                </Card>

                <Card variant="accent" padding="md" className="mb-6">
                  <h3 className="heading-3">Community &amp; Mentoring</h3>
                  <p>
                    Since November 2024 I&apos;ve co-organised the{' '}
                    <a
                      href={LONDON_DEVELOPER_GROUP_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="highlight-link"
                    >
                      London Salesforce Developer Group
                    </a>
                    , running a meetup every month and lining up its speakers - many of them first-timers I&apos;ve
                    helped prepare for their first talk.
                  </p>
                  <p>
                    I was selected for the inaugural Salesforce Community Advisory Board, one of 28 community leaders
                    worldwide and representing the UK. In October 2026 I was proud to receive a Salesforce Golden Hoodie
                    at the AIForce World Tour London, recognising my contributions to the Developer and Women in
                    Technology communities.
                  </p>
                  <p>
                    Mentoring matters a lot to me. I coach learners on RAD Women&apos;s Admin-to-Apex programme, and
                    I&apos;m always happy to help others across the community - including one person I&apos;ve mentored
                    ever since we were paired through Supermums.
                  </p>
                  <p>
                    Back in 2020-21 I was a Salesforce Lightning Champion, which is where my{' '}
                    <Link href="/salesforce/lightning-rollout" className="highlight-link">
                      Classic to Lightning blog series
                    </Link>{' '}
                    came from.
                  </p>
                </Card>

                <Card variant="accent" padding="md" className="mb-6">
                  <h3 className="heading-3">Speaking &amp; Media</h3>
                  <p>
                    I gave my first talk at the London Women in Tech group in 2023, and since then I&apos;ve spoken at
                    community conferences including London&apos;s Calling, Irish Dreamin&apos;, French Touch
                    Dreamin&apos;, TDX London and DevOps Dreamin&apos;, on topics from Lightning Message Channels to
                    observability and debugging. I&apos;ve spoken at every edition of Irish Dreamin&apos; since it
                    began.
                  </p>
                  <p>
                    Salesforce Ben also comes to me as a subject matter expert, asking for my input and quotes for its
                    articles on developer careers, DevOps and women in technical roles. You can find my talks,
                    recordings and media features on my{' '}
                    <Link href="/speaking" className="highlight-link">
                      Speaking &amp; Media
                    </Link>{' '}
                    page.
                  </p>
                </Card>

                <Card variant="accent" padding="md" className="mb-6">
                  <h3 className="heading-3">Closer to Home</h3>
                  <p>
                    I&apos;m involved in my local community in Basildon. I&apos;ve stood three times as the Green Party
                    candidate for St Martin&apos;s ward on Basildon Borough Council - in the 2024 and 2026 local
                    elections and a 2025 by-election - making sure residents always had the chance to vote Green. From
                    June to December 2025 I was also treasurer of South West Essex Green Party.
                  </p>
                  <p>
                    One of my proudest accomplishments is volunteering at the London 2012 Olympic Ceremonies. I am
                    working my way through updating{' '}
                    <Link href="/london-2012" className="highlight-link">
                      my blog
                    </Link>{' '}
                    with my experiences.
                  </p>
                  <p>
                    I also love playing games and spending time with my family. That love of games has turned into side
                    projects, including a digital version of the card game{' '}
                    <Link href="/regicide" className="highlight-link">
                      Regicide
                    </Link>{' '}
                    - you can find it and more on my{' '}
                    <Link href="/projects" className="highlight-link">
                      Projects
                    </Link>{' '}
                    page.
                  </p>
                </Card>

                <div className="cta-section">
                  <Button variant="primary" asChild>
                    <a href="/contact-me">Get In Touch</a>
                  </Button>
                  <Button variant="secondary" asChild>
                    <a href="/experience">View My Experience</a>
                  </Button>
                </div>
              </article>
            </section>
          </div>
        </div>
      </div>
    </MainSitePage>
  );
}

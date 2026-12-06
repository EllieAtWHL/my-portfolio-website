import { Card } from '@/components/Card';
import { Button } from '@/components/Button';
import Image from 'next/image';
import MainSitePage from '@/components/MainSitePage';
import { LONDON_DEVELOPER_GROUP_URL, PROFILES, SITE_IMAGE, SITE_URL } from '@/lib/site';

const DESCRIPTION =
  'About Ellie Matthewman - Salesforce developer, community group leader, mentor, London 2012 volunteer and Green Party candidate in Basildon.';

export const metadata = {
  title: 'About Me',
  description: DESCRIPTION,
  alternates: { canonical: '/about-me' },
  openGraph: {
    title: 'About Me | Ellie Matthewman',
    description: DESCRIPTION,
    url: `${SITE_URL}/about-me`,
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
                <div className="page-subtitle">Trailblazer. Mentor. Champion.</div>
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
                    <span className="badge-text">14+ Years</span>
                    <span className="badge-subtext">Salesforce Experience</span>
                  </div>
                </div>
                
                <article className="intro-text">
                  <Card variant="highlight" padding="md" className="mb-6">
                    <h2 className="heading-2">Hi there! I&apos;m Ellie Matthewman</h2>
                    <p>
                      A highly skilled and experienced Salesforce professional with a passion for technology and helping businesses succeed.
                    </p>
                  </Card>
                  
                  <Card variant="accent" padding="md" className="mb-6">
                    <h3 className="heading-3">Professional Excellence</h3>
                    <p>
                      With over 14 years of experience in the Salesforce ecosystem, I have a proven track record of leading development teams and staying up to date with the latest industry developments. I am 11 times Salesforce certified and an All-Star Trailhead ranger.
                    </p>
                    <p>
                      I am also honored to be a member of the inaugural Salesforce Community Advisory Board, helping shape the future of the Salesforce community and ecosystem.
                    </p>
                  </Card>

                  <Card variant="accent" padding="md" className="mb-6">
                    <h3 className="heading-3">Community & Volunteering</h3>
                    <p>
                      In my free time, I volunteer both within the Salesforce community - including co-leading the{' '}
                      <a 
                        href={LONDON_DEVELOPER_GROUP_URL}
                        target="_blank" 
                        rel="noopener noreferrer"
                        className="highlight-link"
                      >
                        London Salesforce Developer Group
                      </a> - and at major sporting events.
                    </p>
                    <p>
                      I am also passionate about coaching and mentoring through RAD Women, helping empower and support women in their personal and professional development journeys.
                    </p>
                    <p>
                      In October 2026 I was proud to receive a Salesforce Golden Hoodie at the AIForce World Tour London, recognising my contributions to the Developer and Women in Technology communities.
                    </p>
                    <p>
                      I also enjoy playing games and spending time with my family. My passion of games led me to combine my passions by developing a digital version of the card game{' '}
                      <a href="/regicide" className="highlight-link">Regicide</a>.
                    </p>
                  </Card>

                  <Card variant="accent" padding="md" className="mb-6">
                    <h3 className="heading-3">Local Community</h3>
                    <p>
                      Closer to home, I&apos;m involved in my local community in Basildon. I&apos;ve stood three times as the Green Party candidate for St Martin&apos;s ward on Basildon Borough Council - in the 2024 and 2026 local elections and a 2025 by-election - making sure residents always had the chance to vote Green. From June to December 2025 I was also treasurer of South West Essex Green Party.
                    </p>
                  </Card>

                  <Card variant="accent" padding="md" className="mb-6">
                    <h3 className="heading-3">Olympic Pride</h3>
                    <p>
                      One of my proudest accomplishments is volunteering at the London 2012 Olympic Ceremonies. I am working my way through updating{' '}
                      <a href="/london-2012/" className="highlight-link">my blog</a> with my experiences.
                    </p>
                  </Card>

                  <Card variant="accent" padding="md" className="mb-6">
                    <h3 className="heading-3">Always Growing</h3>
                    <p>
                      I am always looking for new challenges and opportunities to grow both personally and professionally. Thank you for stopping by my &quot;About Me&quot; page!
                    </p>
                  </Card>

                  <Card variant="accent" padding="md" className="mb-6">
                    <h3 className="heading-3">Find Me Elsewhere</h3>
                    <ul className="profile-links" role="list">
                      {PROFILES.map((profile) => (
                        <li key={profile.url}>
                          <a
                            href={profile.url}
                            target="_blank"
                            rel="me noopener noreferrer"
                            className="highlight-link"
                          >
                            {profile.label}
                          </a>
                        </li>
                      ))}
                    </ul>
                  </Card>

                  <div className="cta-section">
                    <Button variant="primary" asChild>
                      <a href="/contact-me">
                        Get In Touch
                      </a>
                    </Button>
                    <Button variant="primary" asChild>
                      <a href="/experience">
                        View My Experience
                      </a>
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

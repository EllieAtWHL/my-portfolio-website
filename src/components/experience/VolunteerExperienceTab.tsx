import Image from 'next/image';
import { Card } from '@/components/Card';

interface VolunteerRole {
  title: string;
  date: string;
  description: string[];
  link?: { href: string; label: string };
}

interface VolunteerOrg {
  id: string;
  company: string;
  logo: string;
  roles: VolunteerRole[];
}

const volunteerExperience: VolunteerOrg[] = [
  {
    id: 'champion',
    company: 'Salesforce',
    logo: '/img/salesforce-logo.svg',
    roles: [
      {
        title: 'Salesforce Community Advisory Board Member',
        date: 'July 2025 to present',
        description: [
          'One of 28 community leaders worldwide on the inaugural board, representing the UK, for an 18-month term',
          'Member of the Content & Learning subcommittee',
          'Providing feedback and guidance to Salesforce on community features and improvements'
        ]
      },
      {
        title: 'Trailblazer Community Group Leader for London Developer User Group',
        date: 'November 2024 to present',
        description: [
          'Working alongside co-leads to organise venues, sponsors and speakers for monthly events',
          'Coaching first-time speakers through their first talk',
          'Co-organise the annual Winter Megameet every December since 2024, bringing together the London Admin, Developer and Women in Tech groups for around 100 people',
          'Help organise a summer picnic in the park every August since 2025, together with the London Women in Tech group'
        ]
      },
      {
        title: 'Credential SME',
        date: 'January 2024 to present',
        description: [
          'Reviewed the exam design and blueprint for the Platform Developer I certification with the Salesforce Certification team (2025)',
          'Beta tested the Inbound Integration Specialist Superbadge (2024) and the Agentforce for Service Superbadge Unit (2024 - 2025)'
        ]
      },
      {
        title: 'Lightning/Platform Champion',
        date: 'January 2020 - July 2021',
        description: [
          'Wrote blog posts guiding users through Classic to Lightning transition',
          'Provided Salesforce Platform Quick Tips with published videos',
          'Participated in early feature viewing and provided UX feedback'
        ]
      }
    ]
  },
  {
    id: 'radWomen',
    company: 'RAD Women',
    logo: '/img/RADWomen.png',
    roles: [
      {
        title: 'Salesforce Trainer',
        date: 'October 2023 to present',
        description: [
          'Training Salesforce admins on introduction to Salesforce development',
          'Reviewing and commenting on homework completed by trainees'
        ]
      }
    ]
  },
  {
    id: 'supermums',
    company: 'Supermums',
    logo: '/img/Supermums.png',
    roles: [
      {
        title: 'Mentor',
        date: 'July 2019 - June 2021',
        description: [
          'Mentored trainees on the Supermums Salesforce programme',
          'Still meet regularly with one of my former mentees, years after the programme ended'
        ]
      }
    ]
  },
  {
    id: 'shirtforce',
    company: 'Shirtforce',
    logo: '/img/shirtforce.png',
    roles: [
      {
        title: 'Ambassador and T-shirt Designer',
        date: 'May 2025 to present',
        description: [
          'Designed or inspired three Shirtforce t-shirts: Mind the Gender Gap, Not Just a Pretty User Interface, and Requires No Validation',
          'Active in the Shirtforce community, giving feedback on other designs and informal guidance'
        ],
        link: { href: 'https://shirtforce.org/product-tag/ellie/', label: 'See my designs' }
      }
    ]
  },
  {
    id: 'pspa',
    company: 'PSPA',
    logo: '/img/pspa.png',
    roles: [
      {
        title: 'Salesforce Developer',
        date: 'September 2023 - Present',
        description: ['Converting Visualforce page to LWC']
      }
    ]
  },
  {
    id: 'swEssexGreenParty',
    company: 'South West Essex Green Party',
    logo: '/img/sw-essex-green-party.png',
    roles: [
      {
        title: "Green Party candidate for St Martin's ward, Basildon Borough Council",
        date: '2024 - 2026',
        description: [
          'Stood in the 2024 and 2026 local elections and a 2025 by-election',
          'Made sure residents always had the chance to vote Green'
        ]
      },
      {
        title: 'Treasurer',
        date: 'June 2025 - December 2025',
        description: [
          "Reported the local party's income and spending to the national party every quarter",
          'Built a finance tracker from scratch to support that reporting, where none existed before',
          'Kept the finances running and accountable through a period of change, while new banking arrangements were put in place'
        ]
      }
    ]
  }
];

export function VolunteerExperienceTab() {
  return (
    <div className="experience-grid">
      {volunteerExperience.map((vol) => (
        <Card key={vol.id} variant="accent" padding="md">
          <div className="card-header">
            <Image
              src={vol.logo}
              alt={vol.company}
              width={60}
              height={60}
              className="company-logo"
            />
            <div className="company-info">
              <h3 className="company-name">{vol.company}</h3>
            </div>
          </div>
          <div className="card-content">
            {vol.roles.map((role) => (
              <div key={role.title} className="role-section">
                <h4 className="role-title">{role.title}</h4>
                <p className="role-date">{role.date}</p>
                <ul className="role-description">
                  {role.description.map((desc, descIndex) => (
                    <li key={descIndex}>{desc}</li>
                  ))}
                </ul>
                {role.link && (
                  <p className="role-link">
                    <a href={role.link.href} target="_blank" rel="noopener noreferrer" className="highlight-link">
                      {role.link.label}
                    </a>
                  </p>
                )}
              </div>
            ))}
          </div>
        </Card>
      ))}
    </div>
  );
}

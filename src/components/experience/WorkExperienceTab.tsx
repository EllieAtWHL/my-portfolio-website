import Image from 'next/image';
import { Card } from '@/components/Card';
import { JOB_TITLE } from '@/lib/site';

const workExperience = [
  {
    id: 'collinson',
    company: 'Collinson Group',
    logo: '/img/collinson.png',
    title: JOB_TITLE,
    date: 'January 2026 to present',
    description: [
      'Lead all Salesforce developers across multiple global squads, providing hands-on technical leadership through guidance, pairing and coaching',
      'Lead multi-cloud delivery across Sales Cloud, Service Cloud, Agentforce, Data 360, Loyalty Management and Revenue Cloud',
      'Drive development standards, CI/CD maturity, secure coding practices and technical governance across the Salesforce Centre of Excellence',
      'Partner with Functional Consultants, Delivery Managers, Solution Architects and the Platform Manager to shape solutions, refine stories and unblock technical challenges',
      'Contribute to governance forums including the Architecture Round Table, Salesforce Round Table and Scrum of Scrums',
      'Troubleshoot complex cross-cloud issues and guide squads towards scalable patterns and reusable components'
    ]
  },
  {
    id: 'lendinvest',
    company: 'LendInvest',
    logo: '/img/lendinvest.png',
    title: 'Lead Salesforce Engineer',
    date: 'October 2022 to December 2025',
    description: [
      'Oversaw a large, remote team of developers and administrators across Salesforce and NetSuite, driving effective collaboration and operational excellence',
      'Improved cycle time by introducing tools to make the team more efficient, including an optimised CI/CD process and a robust new logging framework',
      'Championed diversity, equality and inclusion as a member of the DE&I committee, speaking on panels and webinars',
      'Collaborated closely with Product, Salesforce, Backend and Data teams to validate and shape the Product Roadmap, setting clear and realistic expectations',
      'Fostered a culture of growth by supporting upskilling and encouraging hands-on use of new skills'
    ]
  },
  {
    id: 'smoove',
    company: 'Smoove (formerly ULS Technology)',
    logo: '/img/smoovelogo.png',
    title: 'Senior Salesforce Developer',
    date: 'September 2021 to September 2022',
    description: [
      'Oversaw a team of three developers, ensuring appropriate story assignments',
      'Resolved issues and provided solutions quickly for team members',
      'Managed performance issues to ensure effective team delivery',
      'Architected and documented the forms framework for Experience Cloud',
      'Mentored junior team members transitioning to Salesforce',
      'Coordinated with Release Manager for consistent Production delivery',
      'Collaborated with Product team to validate and influence Product Roadmap',
      'Utilised Clayton to ensure code meets best practices and security standards'
    ]
  },
  {
    id: 'gld',
    company: 'Global Life Distribution',
    logo: '/img/gld.jpg',
    title: 'Senior Salesforce Developer',
    date: 'October 2019 to September 2021',
    description: [
      'Controlled all changes to ensure Salesforce org health',
      'Owned Salesforce Marketing Cloud, providing technical guidance',
      'Managed project to convert Sales application from Visualforce to LWCs',
      'Provided analytics on email tracking by integrating Marketing Cloud data',
      'Enriched Salesforce data via multiple API integrations',
      'Implemented automated Lead Rejection process using Platform Events',
      'Designed and built new application for Business Manager agent logging',
      'Delivered training on Lightning transition and Reporting'
    ]
  },
  {
    id: 'economist',
    company: 'The Economist Group',
    logo: '/img/economist.webp',
    title: 'Senior Salesforce Developer',
    date: 'May 2016 to October 2019',
    description: [
      'Led transition of entire Salesforce Platform from Classic to Lightning',
      'Established new delivery process with Git and DX for increased speed',
      'Reduced data loss risk by moving to criteria-based sharing',
      'Decreased case resolution time by migrating to Lightning Service Console',
      'Reduced API calls from 8 to 1 for new orders via custom Rest API',
      'Developed weekly label run functionality using schedule and batch Apex'
    ]
  },
  {
    id: 'fca',
    company: 'Financial Conduct Authority',
    logo: '/img/fca-logo.jpg',
    title: 'Salesforce Analyst',
    date: 'November 2011 to May 2016',
    description: [
      'Revolutionised small firm supervision through Online Regulatory Review',
      'Developed and delivered training to improve user effectiveness and data quality',
      'Improved caseworker productivity with new functionality using processes/flows'
    ]
  }
];

export function WorkExperienceTab() {
  return (
    <div className="experience-grid">
      {workExperience.map((job) => (
        <Card key={job.id} variant="accent" padding="md">
          <div className="card-header">
            <Image
              src={job.logo}
              alt={job.company}
              width={60}
              height={60}
              className="company-logo"
            />
            <div className="company-info">
              <h3 className="company-name">{job.company}</h3>
            </div>
          </div>
          <div className="card-content">
            <div className="role-section">
              <h4 className="role-title">{job.title}</h4>
              <p className="role-date">{job.date}</p>
              <ul className="role-description">
                {job.description.map((desc, index) => (
                  <li key={index}>{desc}</li>
                ))}
              </ul>
            </div>
          </div>
        </Card>
      ))}
    </div>
  );
}

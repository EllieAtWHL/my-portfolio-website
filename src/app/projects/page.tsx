import ProjectsContent from '@/components/ProjectsContent';
import MainSitePage from '@/components/MainSitePage';
import { SITE_IMAGE } from '@/lib/site';

export const metadata = {
  alternates: { canonical: '/projects' },
  title: 'Projects',
  description:
    'Links to my various projects, from Salesforce and general web development, to blogs on some of my exciting volunteering experiences.',
  openGraph: {
    title: 'Projects | Ellie Matthewman',
    description:
      'Links to my various projects, from Salesforce and general web development, to blogs on some of my exciting volunteering experiences.',
    url: '/projects',
    type: 'website',
    images: [{ url: SITE_IMAGE, alt: 'EllieAtWHL Projects' }],
  },
  twitter: {
    card: 'summary',
    title: 'Projects | Ellie Matthewman',
    description:
      'Links to my various projects, from Salesforce and general web development, to blogs on some of my exciting volunteering experiences.',
    images: [SITE_IMAGE],
  },
};

export default function Projects() {
  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <ProjectsContent />
        </div>
      </div>
    </MainSitePage>
  );
}

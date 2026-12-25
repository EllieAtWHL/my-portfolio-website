import SalesforceContent from '@/components/SalesforceContent';
import MainSitePage from '@/components/MainSitePage';

export const metadata = {
  alternates: { canonical: '/salesforce' },
  title: 'Salesforce',
  description:
    'My Salesforce projects, guides and applications, from a Lightning migration series to a Fantasy Football draft app.',
  openGraph: {
    title: 'Salesforce | Ellie Matthewman',
    description:
      'My Salesforce projects, guides and applications, from a Lightning migration series to a Fantasy Football draft app.',
    url: '/salesforce',
    type: 'website',
    images: [
      {
        url: '/img/salesforce.png',
        width: 1134,
        height: 794,
        alt: 'Salesforce projects',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Salesforce | Ellie Matthewman',
    description:
      'My Salesforce projects, guides and applications, from a Lightning migration series to a Fantasy Football draft app.',
    images: ['/img/salesforce.png'],
  },
};

export default function Salesforce() {
  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <SalesforceContent />
        </div>
      </div>
    </MainSitePage>
  );
}

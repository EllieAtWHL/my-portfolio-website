import Footer from '@/components/Footer';
import SalesforceOrgsContent from '@/components/SalesforceOrgsContent';

export const metadata = {
  alternates: { canonical: '/salesforce/free-and-trial-orgs' },
  title: 'Salesforce Free and Trial Orgs',
  description: 'A table of the available free and trial orgs for Salesforce products.',
  openGraph: {
    title: 'Salesforce Free and Trial Orgs | Ellie Matthewman',
    description: 'A table of the available free and trial orgs for Salesforce products.',
    url: '/salesforce/free-and-trial-orgs',
    type: 'website',
    images: [
      {
        url: '/salesforce/free-and-trial-orgs/orgsPreview.png',
        width: 1221,
        height: 690,
        alt: 'Salesforce Free and Trial Orgs',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Salesforce Free and Trial Orgs | Ellie Matthewman',
    description: 'A table of the available free and trial orgs for Salesforce products.',
    images: ['/salesforce/free-and-trial-orgs/orgsPreview.png'],
  },
};

export default function SalesforceOrgs() {
  return (
    <div className="content">
      <div className="scrollable">
        <SalesforceOrgsContent />
      </div>
      <Footer />
    </div>
  );
}

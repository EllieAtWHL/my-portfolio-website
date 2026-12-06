import FantasyFootballContent from '@/components/FantasyFootballContent';
import MainSitePage from '@/components/MainSitePage';

export const metadata = {
  alternates: { canonical: '/salesforce/fantasy-football-draft' },
  title: 'Fantasy Football Draft Application',
  description: 'How I used Salesforce to create a draft application for our Fantasy Football league',
  openGraph: {
    title: 'Fantasy Football Draft Application | Ellie Matthewman',
    description: 'How I used Salesforce to create a draft application for our Fantasy Football league',
    url: '/salesforce/fantasy-football-draft',
    type: 'website',
    images: [
      {
        url: '/salesforce/fantasy-football-draft/GHLdataModel.png',
        width: 751,
        height: 685,
        alt: 'Fantasy Football Draft Application',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Fantasy Football Draft Application | Ellie Matthewman',
    description: 'How I used Salesforce to create a draft application for our Fantasy Football league',
    images: ['/salesforce/fantasy-football-draft/GHLdataModel.png'],
  },
};

export default function FantasyFootball() {
  return (
    <MainSitePage>
      <div className="content-with-footer">
        <FantasyFootballContent />
      </div>
    </MainSitePage>
  );
}

import LightningRolloutPart1 from '@/components/LightningRolloutPart1';
import MainSitePage from '@/components/MainSitePage';
import { SITE_IMAGE } from '@/lib/site';

export const metadata = {
  alternates: { canonical: '/salesforce/lightning-rollout/part-1' },
  title: 'Salesforce Lightning Rollout | Part 1',
  description:
    'How To Persuade Your Business To Let Lightning Strike. Before starting the Salesforce migration from Classic to Lightning, you need buy-in from all levels of the business.',
  openGraph: {
    title: 'Salesforce Lightning Rollout | Part 1 | Ellie Matthewman',
    description:
      'How To Persuade Your Business To Let Lightning Strike. Before starting the Salesforce migration from Classic to Lightning, you need buy-in from all levels of the business.',
    url: '/salesforce/lightning-rollout/part-1',
    type: 'website',
    images: [{ url: SITE_IMAGE, alt: 'Salesforce Lightning Rollout Part 1' }],
  },
  twitter: {
    card: 'summary',
    title: 'Salesforce Lightning Rollout | Part 1 | Ellie Matthewman',
    description:
      'How To Persuade Your Business To Let Lightning Strike. Before starting the Salesforce migration from Classic to Lightning, you need buy-in from all levels of the business.',
    images: [SITE_IMAGE],
  },
};

export default function LightningRolloutPart1Page() {
  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <LightningRolloutPart1 />
        </div>
      </div>
    </MainSitePage>
  );
}

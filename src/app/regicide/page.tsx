import MainSitePage from '@/components/MainSitePage';
import RegicideGame from '@/components/RegicideGame';

export const metadata = {
  alternates: { canonical: '/regicide' },
  title: 'Regicide',
  description: 'Regicide is a challenging, card game based on a standard 52 card deck.',
  openGraph: {
    title: 'Regicide | Ellie Matthewman',
    description: 'Regicide is a challenging, card game based on a standard 52 card deck.',
    url: '/regicide',
    type: 'website',
    images: [
      {
        url: '/regicide/regicide.png',
        width: 1200,
        height: 630,
        alt: 'Regicide Card Game',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Regicide | Ellie Matthewman',
    description: 'Regicide is a challenging, card game based on a standard 52 card deck.',
    images: ['/regicide/regicide.png'],
  },
};

export default function Regicide() {
  return (
    <MainSitePage>
      <div className="content-with-footer">
        <div className="scrollable">
          <RegicideGame />
        </div>
      </div>
    </MainSitePage>
  );
}

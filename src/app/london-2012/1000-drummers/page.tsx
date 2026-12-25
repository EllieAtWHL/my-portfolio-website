import MainSitePage from '@/components/MainSitePage';
import London2012Layout from '@/components/London2012Layout';
import { Metadata } from 'next';

export const metadata: Metadata = {
  alternates: { canonical: '/london-2012/1000-drummers' },
  title: '1,000 Drummers',
  description: 'The journey of a volunteer performer at the Olympic Ceremonies',
  openGraph: {
    title: 'My Olympic Journey | Ellie Matthewman',
    description: 'The journey of a volunteer performer at the Olympic Ceremonies',
    url: '/london-2012/1000-drummers',
    type: 'website',
  },
};

export default function OneThousandDrummersPage() {
  return (
    <MainSitePage>
      <London2012Layout date="26th May 2012" dateTime="2012-05-26">
        <article>
          <h1 className="heading-1">1,000 Drummers</h1>

          <div className="space-y-6 text-lg">
            <p>
              As the curtain rose on today&apos;s Olympic rehearsal at the 1:1 venue in Dagenham, excitement and nerves
              were high. Located in the former Ford plant, this state-of-the-art rehearsal space was designed to
              replicate the actual Olympic venue in every detail. But getting there was no easy feat. While organizers
              encouraged the use of public transportation, those of us who made the journey found ourselves disembarking
              at Dagenham East and embarking on a short walk to catch a specially-run bus service. With circus tents in
              sight, we couldn&apos;t help but wonder what awaited us at this mysterious location.
            </p>

            <p>
              Excitement was in the air as I checked in and collected my bib. Assigned to group 51B with bib number 020,
              I joined the ranks of the other 1000 drummers and marshals as we gathered for the first time in the circus
              tent. As I waited for the rehearsal to begin, I took the opportunity to chat with my fellow volunteers and
              learn more about the other segments. I discovered that the NHS segment was also rehearsing, and learned
              about their plans to spell out the letters NHS and GOSH. When the time finally came, we were treated to a
              big screen presentation introducing us to the venue and providing health and safety instructions.
            </p>

            <p>
              As we gathered in the circus tent at the Olympic rehearsal venue in Dagenham, Steve Boyd welcomed us with
              a playful remark about the similarity between drummers and marshals. Today&apos;s rehearsal was all about
              marshalling, and we were split into five groups of 200, each with a warrior name - I was a Samurai. The
              groups rotated through different stations, starting with military moves, dance routines, flippers, and
              cannons. We learned four dance routines inspired by London landmarks, including Big Ben, Rocking the
              Thames, Union Jack, and Buckingham Palace (which ended with the memorable line &apos;Ooo, Eee, Cup of
              Tea&apos;). We also mastered nine cannons, including Usain Bolt, John Travolta, Freddie Mercury, Changing
              the Guard, Lambeth Walk, Union Jack, London Eye, Passing the Clap, and Jack in the Box.
            </p>

            <p>
              As the Olympic rehearsal drew to a close, we were treated to a game that tested our skills and endurance.
              All 1000 marshals lined up and were given instructions based on what we had learned at the four stations.
              If we made a mistake, we were eliminated until only one person remained. The instructions started off
              simple, but grew increasingly complex as the game went on. Despite my best efforts, I made a mistake and
              was eliminated about halfway through. It was exciting to watch the game play out, with the number of
              participants slowly dwindling until only five, then four, then three, two, and finally one were left
              standing. We had a winner! Overall, it was a very different rehearsal from the drumming, but just as much
              fun. I was looking forward to the coming months as we prepared for the Olympic Games.
            </p>
          </div>
        </article>
      </London2012Layout>
    </MainSitePage>
  );
}

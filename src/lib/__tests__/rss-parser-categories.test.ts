// Runs the real rss-parser (rss.test.ts mocks it) with the options rss.ts
// uses, so a change to those options that loses categories is caught. The
// fixtures mirror the live feeds' <category> markup: Cartilage Free Captain
// is Atom (<category term="..."/>), Spurs Across the Pond is RSS 2.0 (CDATA).
import Parser from 'rss-parser';
import { normaliseCategories, rssParserOptions } from '../rss';

const parser = new Parser(rssParserOptions);

const atomFeed = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>Cartilage Free Captain</title>
  <entry>
    <title>Tottenham Hotspur Women 1 - 0 Charlton Athletic</title>
    <link href="https://cartilagefreecaptain.sbnation.com/a"/>
    <id>a</id>
    <updated>2026-12-14T00:00:00Z</updated>
    <category scheme="https://cartilagefreecaptain.sbnation.com" term="Tottenham Hotspur Women" />
  </entry>
</feed>`;

const rssFeed = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0">
  <channel>
    <title>Spurs Across the Pond</title>
    <item>
      <title>Respectable Again</title>
      <link>https://spurs-across-the-pond.ghost.io/a</link>
      <category><![CDATA[Men's Team]]></category>
      <category><![CDATA[Women's Team]]></category>
    </item>
  </channel>
</rss>`;

describe('rss-parser categories with rss.ts options', () => {
  it('extracts Atom <category term> tags', async () => {
    const feed = await parser.parseString(atomFeed);
    const item = feed.items[0] as Record<string, unknown>;

    expect(normaliseCategories(item.categories, item.categoryTags)).toEqual(['Tottenham Hotspur Women']);
  });

  it('extracts RSS 2.0 <category> text without duplicating it', async () => {
    const feed = await parser.parseString(rssFeed);
    const item = feed.items[0] as Record<string, unknown>;

    expect(normaliseCategories(item.categories, item.categoryTags)).toEqual(["Men's Team", "Women's Team"]);
  });
});

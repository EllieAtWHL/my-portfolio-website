import {
  ARTICLES,
  CO_SPEAKER_PROFILES,
  FEATURED_IN,
  TALKS,
  USER_GROUP_TALKS,
  VIDEOS_AND_PODCASTS,
  formatDate,
  getTalkPage,
  groupResources,
  isGoogleSlidesEmbed,
  latestTalkPages,
  splitTalks,
  talkPath,
  talkQrFileName,
  talkQrPath,
  talkUrl,
  talksWithPages,
  userGroupTalksAsTalks,
  type Talk,
} from '../speaking';

const talk = (date: string, title = date): Talk => ({ date, event: 'Event', title });

describe('formatDate', () => {
  it('formats day, month and year-only dates', () => {
    expect(formatDate('2027-01-28')).toBe('28 January 2027');
    expect(formatDate('2026-06')).toBe('June 2026');
    expect(formatDate('2021')).toBe('2021');
  });
});

describe('splitTalks', () => {
  it('puts future talks in upcoming (soonest first) and past talks in past (newest first)', () => {
    const { upcoming, past } = splitTalks(
      [talk('2027-03-19'), talk('2025-06'), talk('2027-01-28'), talk('2026-06')],
      new Date('2026-12-06T12:00:00Z')
    );
    expect(upcoming.map((t) => t.date)).toEqual(['2027-01-28', '2027-03-19']);
    expect(past.map((t) => t.date)).toEqual(['2026-06', '2025-06']);
  });

  it('moves a talk to past the day after it happens', () => {
    const talks = [talk('2027-01-28')];
    expect(splitTalks(talks, new Date('2027-01-28T20:00:00Z')).upcoming).toHaveLength(1);
    expect(splitTalks(talks, new Date('2027-01-29T08:00:00Z')).past).toHaveLength(1);
  });

  it('treats a year-only date as lasting until the end of that year', () => {
    const talks = [talk('2027')];
    expect(splitTalks(talks, new Date('2027-12-31T12:00:00Z')).upcoming).toHaveLength(1);
    expect(splitTalks(talks, new Date('2028-01-01T12:00:00Z')).past).toHaveLength(1);
  });

  it('keeps a month-only talk upcoming until that month ends', () => {
    const talks = [talk('2027-02')];
    expect(splitTalks(talks, new Date('2027-02-28T12:00:00Z')).upcoming).toHaveLength(1);
    expect(splitTalks(talks, new Date('2027-03-01T12:00:00Z')).past).toHaveLength(1);
  });
});

describe('userGroupTalksAsTalks', () => {
  it('maps a group session onto the talk shape so it can be split by date', () => {
    expect(userGroupTalksAsTalks([{ date: '2027-02', group: 'London Developer Group', title: 'Talk' }])).toEqual([
      { date: '2027-02', event: 'London Developer Group', title: 'Talk' },
    ]);
  });

  it("carries a session's slug and slides, so it joins that talk's page (WEB-314)", () => {
    const slides = 'https://docs.google.com/presentation/d/e/2PACX-x/pubembed';
    expect(
      userGroupTalksAsTalks([{ date: '2024-06', group: 'London Developer Group', title: 'Talk', slug: 'talk', slides }])
    ).toEqual([{ date: '2024-06', event: 'London Developer Group', title: 'Talk', slug: 'talk', slides }]);
  });

  it('lists user group sessions on their talk pages in the real data (WEB-314)', () => {
    const events = (slug: string) => getTalkPage(slug)?.deliveries.map((d) => d.event);
    expect(events('lightning-message-channels')).toContain('London Developer Group');
    expect(events('mastering-observability')).toContain('Denver Developer Group');
  });
});

describe('speaking data', () => {
  const allDates = [...TALKS, ...USER_GROUP_TALKS, ...FEATURED_IN, ...VIDEOS_AND_PODCASTS, ...ARTICLES].map(
    (item) => item.date
  );

  it('uses YYYY, YYYY-MM or YYYY-MM-DD dates', () => {
    for (const date of allDates) {
      expect(date).toMatch(/^\d{4}(-(0[1-9]|1[0-2])(-\d{2})?)?$/);
    }
  });

  it('only links to https URLs', () => {
    const hrefs = [
      ...TALKS.flatMap((t) => (t.link ? [t.link.href] : [])),
      ...[...FEATURED_IN, ...VIDEOS_AND_PODCASTS, ...ARTICLES].map((m) => m.href),
    ];
    for (const href of hrefs) {
      expect(href).toMatch(/^https:\/\//);
    }
  });

  it('has no duplicate media links', () => {
    const hrefs = [...FEATURED_IN, ...VIDEOS_AND_PODCASTS, ...ARTICLES].map((m) => m.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
  });
});

describe('talk pages (WEB-304)', () => {
  it('only gives talks with a slug a page', () => {
    const talks: Talk[] = [{ ...talk('2027-01-28'), slug: 'a' }, talk('2026-06')];
    expect(talksWithPages(talks).map((t) => t.slug)).toEqual(['a']);
    expect(getTalkPage('a', talks)?.deliveries.map((d) => d.date)).toEqual(['2027-01-28']);
    expect(getTalkPage('missing', talks)).toBeUndefined();
    expect(talkPath('a')).toBe('/speaking/a');
  });

  it('lists the pages with the newest deliveries first, up to a limit (WEB-398)', () => {
    const talks: Talk[] = [
      { ...talk('2024-07'), slug: 'old' },
      { ...talk('2025-03'), slug: 'middle' },
      { ...talk('2023-01'), slug: 'repeated' },
      { ...talk('2026-01'), slug: 'repeated' },
      talk('2027-01'),
    ];
    expect(latestTalkPages(2, talks).map((page) => page.slug)).toEqual(['repeated', 'middle']);
  });

  it('groups entries sharing a slug into one page, newest delivery first (WEB-308)', () => {
    const resources = [{ label: 'Repo', href: 'https://example.com/repo' }];
    const talks: Talk[] = [
      // Given under an earlier title (WEB-310): the page takes the newest one.
      { ...talk('2024-07', 'Earlier Title'), event: 'First', slug: 'r' },
      { ...talk('2026-01', 'Single'), slug: 's' },
      { ...talk('2025-03', 'Repeated'), event: 'Latest', slug: 'r' },
      { ...talk('2024-12', 'Repeated'), event: 'Middle', slug: 'r', summary: 'About it.', resources },
    ];
    const pages = talksWithPages(talks);

    expect(pages.map((p) => p.slug)).toEqual(['r', 's']);
    const repeated = getTalkPage('r', talks)!;
    expect(repeated.title).toBe('Repeated');
    expect(repeated.deliveries.map((d) => d.event)).toEqual(['Latest', 'Middle', 'First']);
    // Talk-level fields come from whichever entry sets them, not only the newest.
    expect(repeated.summary).toBe('About it.');
    expect(repeated.resources).toBe(resources);
    expect(getTalkPage('s', talks)?.summary).toBeUndefined();
  });

  it('builds the full URL and QR code paths for a talk (WEB-306)', () => {
    expect(talkUrl('a')).toBe('https://ellieatwhl.co.uk/speaking/a');
    expect(talkQrPath('a', 'svg')).toBe('/speaking/a/qr.svg');
    expect(talkQrPath('a', 'png')).toBe('/speaking/a/qr.png');
    expect(talkQrFileName('a', 'png')).toBe('ellieatwhl-qr-a.png');
  });

  it('groups resources, ungrouped first, then groups in the order they first appear (WEB-310)', () => {
    const r = (label: string, group?: string) => ({ label, href: `https://example.com/${label}`, group });
    const grouped = groupResources([r('a', 'Logs'), r('b'), r('c', 'Traces'), r('d', 'Logs')]);
    expect(grouped.map(({ group, resources }) => [group, resources.map((x) => x.label)])).toEqual([
      [undefined, ['b']],
      ['Logs', ['a', 'd']],
      ['Traces', ['c']],
    ]);
    expect(groupResources([r('a', 'Logs')]).map(({ group }) => group)).toEqual(['Logs']);
    expect(groupResources([])).toEqual([]);
  });

  it('accepts only Google Slides "Publish to web" embed URLs', () => {
    expect(isGoogleSlidesEmbed('https://docs.google.com/presentation/d/e/2PACX-1vT_abc-123/embed')).toBe(true);
    expect(isGoogleSlidesEmbed('https://docs.google.com/presentation/d/e/2PACX-1vT_abc-123/pubembed?start=false')).toBe(
      true
    );
    expect(
      isGoogleSlidesEmbed(
        'https://docs.google.com/presentation/d/e/2PACX-1vT_abc/embed?start=false&loop=false&delayms=3000'
      )
    ).toBe(true);
    // The editor link, not the published embed - would need sign-in and isn't public.
    expect(isGoogleSlidesEmbed('https://docs.google.com/presentation/d/1abc/edit')).toBe(false);
    expect(isGoogleSlidesEmbed('https://evil.example/presentation/d/e/abc/embed')).toBe(false);
    expect(isGoogleSlidesEmbed('http://docs.google.com/presentation/d/e/abc/embed')).toBe(false);
  });

  it('has valid slugs, slides URLs and https resource links in the real data', () => {
    for (const page of talksWithPages()) {
      expect(page.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
      for (const d of page.deliveries) if (d.slides) expect(isGoogleSlidesEmbed(d.slides)).toBe(true);
      for (const r of page.resources ?? []) expect(r.href).toMatch(/^https:\/\//);
    }
  });

  it("lists each event's link among the talk's resources, since talk pages and /speaking don't show it (WEB-310)", () => {
    for (const { slug, resources, deliveries } of talksWithPages()) {
      const hrefs = new Set((resources ?? []).map((r) => r.href));
      for (const { link } of deliveries) {
        // Keyed by slug so a failure names the talk.
        if (link) expect({ [slug]: hrefs.has(link.href) }).toEqual({ [slug]: true });
      }
    }
  });

  it('links every co-speaker profile over https, keyed by a name some talk actually uses (WEB-311)', () => {
    const coSpeakers = new Set(TALKS.map((t) => t.coSpeaker));
    for (const [name, href] of Object.entries(CO_SPEAKER_PROFILES)) {
      expect(href).toMatch(/^https:\/\//);
      expect({ [name]: coSpeakers.has(name) }).toEqual({ [name]: true });
    }
  });

  it('sets summary and resources once per slug (WEB-308)', () => {
    for (const { deliveries } of talksWithPages()) {
      expect(deliveries.filter((d) => d.summary).length).toBeLessThanOrEqual(1);
      expect(deliveries.filter((d) => d.resources).length).toBeLessThanOrEqual(1);
    }
  });
});

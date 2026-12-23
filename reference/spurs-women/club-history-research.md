# Researching and recording player club history

How each player's club history (`player_history`) is researched and written: her
senior clubs before and after Tottenham, her loans, and her Tottenham spell. It
sets out the process, the date and loan rules, the sources and their quirks,
and how to write and verify the rows.

The rules were agreed with Ellie during the first backfill,
[WEB-337](https://eleanormatthewman.atlassian.net/browse/WEB-337) (December
2026). That backfill covered 102 of the 197 players and added about 560 rows
across about 180 clubs.
[WEB-345](https://eleanormatthewman.atlassian.net/browse/WEB-345) continues it
for the 95 players who still have none, and lists the loose ends.

The schema and tools are documented elsewhere: the `player_history` table in
[`admin/ADMIN_SYSTEM_DOCUMENTATION.md`](./admin/ADMIN_SYSTEM_DOCUMENTATION.md),
and `add_player_history` / `update_player_history` in
[`mcp/README.md`](./mcp/README.md). This doc covers the research and the data
conventions on top of them.

## Process

The tools write straight to production, so a human approves every batch.

1. **Research about 10 players at a time.** The players with known Soccerdonna
   IDs (see "Sources") are the quickest. One web-fetch agent per five players
   works well. Ask each agent for:
   - every senior spell, with its dates and the source for each date
   - loans and their parent club
   - youth, academy and college spells, listed separately
   - her current club, or her retirement and its announcement date
   - any conflicts between the sources
2. **Follow up before proposing.** Send a second, targeted round for anything
   left open: a current club that may be stale, a retirement date, an exact
   announcement date. It usually turns up a few dates the first pass missed.
3. **Show Ellie a proposal and wait for approval.** It lists:
   - each player's proposed rows: club, joined, left, loan parent, source
   - the spells skipped, and why
   - the new teams needed
   - numbered questions, each with a recommendation

   Write nothing until she approves.
4. **Write, then verify** (see "Writing and verifying").
5. **Post a Jira comment** on the ticket. Cover:
   - the new teams, with their ids
   - the rows per player and any retirements set
   - each decision taken and each spell skipped
   - the checks run

   Save the plan as you go, so a write interrupted halfway can be resumed
   without guessing.

## Recording rules

These are Ellie's rules. She's fine with approximate dates as long as they
follow a stated rule and nothing is guessed. Any exception she approves goes in
the ticket.

### Which spells count

- **Senior spells only.** A club's reserve or B side counts only where the
  sources list it as part of her senior career. A B team is a separate team
  from its first team (e.g. `Bayern Munich II`, `Athletic Club B`).
- **Leave out youth, academy, development squads and US college.** A first
  senior spell at a very young age still counts. US summer-league sides that
  sources list as clubs (Pensacola FC, FC Indiana, California Storm) count.
- **A spell needs a start date at least as precise as a month.** A spell
  known only by years is skipped and listed in the ticket. Before skipping
  one, check Soccerdonna, which often has the month or day when Wikipedia only
  gives years.
- **A spell for a club she has left needs an end date.** If the end is
  unknown, skip the spell. Don't leave it open, because an open row would
  become her current club.

### Dates

- **Exact date** when a source gives one. **Month only:** use the 1st of the
  month. **Year only:** skip the spell (see above).
- **Prefer the announcement date**, a club article or a dated press report,
  over vaguer or placeholder dates. This applies to new signings too: Lauren
  Davidson's Spurs spell starts on the day Spurs announced it, although the
  move took effect in January.
- **A direct move:** `left_on` of the old club equals `joined_on` of the new
  one. Where the two clubs announced on different days, pick one date for
  both so the spells meet.
- **A released player** (contract not renewed): her spell ends on the release
  announcement date, e.g. Spurs' release list of 25 May 2021. It doesn't wait
  until she joins her next club.
- **Retirement:** set `retired_on` on the player, using the announcement date,
  and end her last spell on or before it. Otherwise the site keeps showing
  that club (see decision
  [0015](../decisions/0015-player-retirement-as-a-players-column.md)).
  Soccerdonna's "Retired" row is a fallback when nothing better exists.
- **Soccerdonna dates of 01.07.YYYY and 30.06.YYYY are often placeholders**
  for "summer". Treat them as month-only (July), and say so in the proposal.

### Loans

- **One row for the loan**, with `team_id` set to the club she went to and
  `on_loan_from_team_id` to her parent club. The parent club's own spell
  carries on unbroken: don't split it around the loan.
- **A loan "to the end of the season"** ends on that season's
  `seasons.end_date`: 31 May for 2022/23 to 2025/26, and 31 July for 2026/27.
  For seasons not in the table, use 31 May. Use the source's own date only
  when it's a real return date, not a 30 June placeholder.
- A loan from another club to Tottenham is a Tottenham row with
  `on_loan_from_team_id` set (e.g. Alex Morgan, Kennedy, Furness).

### Current club, squad numbers

- **`left_on` is null only for her current club.** The site's current club is
  the most recently joined open row (`getCurrentClubFromHistory`).
- **One row per spell**, plus a new row whenever her squad number changes
  within a spell, with adjoining dates (WEB-335).
- If the latest evidence for her current club is weak (only Soccerdonna, or a
  squad list that might be stale), say so in the proposal and the Jira
  comment.

## Sources

In rough order of usefulness for club moves:

1. **Soccerdonna** (`soccerdonna.de`, the women's Transfermarkt). Its transfer
   tables give exact or month dates for most moves since about 2010.
   - **Finding IDs.** The quick-search URL 404s. Take player IDs from
     Tottenham's all-time list,
     <https://www.soccerdonna.de/en/tottenham-hotspur/spieler-historie/verein_1439.html>,
     or search the web for "<name> soccerdonna".
   - **URLs.** Transfer table: `https://www.soccerdonna.de/en/x/transfers/spieler_<ID>.html`
     (any slug works). Profile, with date of birth, position, nationality
     and "Name in native country": `/en/x/profil/spieler_<ID>.html`.
     Appearances per season: `/en/<slug>/leistungsdaten/spieler_<ID>.html`.
   - **Loan column.** "is on loan" marks the start of a loan and "was on
     loan" its return.
   - **Known errors.**
     - Placeholder 01.07 dates.
     - Old club names: "Barnet FC Ladies" for London Bees.
     - Wrong first names: "Anna" for Emma Gibbon.
     - Spurs moves logged as "U21 to senior", sometimes years after her first
       senior games.
     - Occasionally a row that conflicts with Wikipedia.
     - A placeholder origin club ("Legenda Chernigiv").

     Skip a Soccerdonna-only row that Wikipedia contradicts, and list it.
2. **English Wikipedia.** Infobox years, prose dates, and the publication
   dates of the cited announcements. A citation's date is a usable
   announcement date even when the article itself can't be fetched, but say
   that's what it is.
3. **Club announcements.** tottenhamhotspur.com news, including the summer
   "Arrivals and departures" and "Introducing our players" articles and the
   release lists. Also other clubs' sites, and WSL Full-Time
   (`fawslfulltime.co.uk`). Spurs' 2016-era articles live under
   `/news-archive-1/`.
4. **THFCDB** (<https://thfcdb.com/womens/>). Spurs line-ups and player pages
   with dates of birth. Useful for the older players' first and last Spurs
   matches. Pre-2018 records are "a guide", see
   [`player-stats-research-job.md`](./player-stats-research-job.md#thfcdb).

**Sites that don't work with automated fetches:**
- bbc.co.uk / bbc.com and shekicks.net refuse outright.
- Watford, Fulham and Ipswich return a page shell with no article text.
- The Belfast Telegraph and News Letter refuse.

Use the Wikipedia citation date for any of these instead.

**A tweet's date can be read from its ID.** Where the only source for a date is
a tweet URL (e.g. a retirement announcement), the ID is a snowflake:
`(id >> 22) + 1288834974657` is the posting time in Unix milliseconds. Chloe
Morgan's retirement date came from this.

## Checking identity

- **Search before creating a player.** Try the surname, accent-free spellings,
  and maiden or native names. The "missing" Emma Mukandi was already on the
  site as Emma Mitchell, the name she played under at Spurs, which Soccerdonna
  gives as her "Name in native country". Keep the name she had at Spurs unless
  Ellie says otherwise. Bizet's name is kept as is, on Ellie's call.
- **Check first names against a Spurs source.** Meiwald is Anne, not Anna, and
  was corrected. Gibbon is Emma, which Soccerdonna gets wrong.
- **Legacy numbers roughly follow debut order** from about #83 (Josie Green,
  Feb 2016) onwards. A number between two known players dates her debut (#120
  sits between Peplow #115 and Kennedy #123, so early 2020). Below that they
  aren't chronological: Baptiste is #2 and Schillaci #10.
- **Always she/her** for players, or her name.

## Clubs (teams)

- **Search before creating a club** (`search_teams`, with the short name too).
  New clubs get the default gray/white colours. There's no `update_team` tool
  yet ([WEB-339](https://eleanormatthewman.atlassian.net/browse/WEB-339)), so
  colours and a stray trailing space in Brighton's name wait for that ticket.
  A club with no matches against Spurs doesn't appear on the Teams page.
- **A renamed club is one team, under its current name.** Renames found so
  far:

  | Name in the sources | Recorded as |
  |---|---|
  | Lincoln Ladies (before 2014) | Notts County (team 67) |
  | Barnet FC Ladies | London Bees |
  | Sky Blue FC | Gotham FC |
  | Buffalo Flash (2010) | Western New York Flash |
  | SG Essen-Schönebeck | SGS Essen |
  | Lyon | OL Lyonnes |

## Writing and verifying

1. Create any new teams first and note their ids.
2. Add the rows with `add_player_history`, in batches of about 15–20
   parallel calls. Larger batches have timed out before any call ran. Set
   `retired_on` with `update_player` after closing her last spell. If a call
   fails (e.g. ECONNRESET), check whether it saved before retrying.
   `add_player_history` refuses an exact duplicate anyway.
3. **Count the rows and check for duplicates** with a read-only REST query.
   Use the anon key from `.env.local`, filtered on `created_at` since the
   batch started. Group by player, team, `joined_on` and loan parent, and
   expect no group with more than one row. PostgREST caps a response at 1000
   rows, so page with `order=id` and `offset` for whole-table reads.
4. Run `refresh_cache` with the tags `players` and `teams`.
5. Spot-check one or two players with `get_player`: is the current club or
   retirement right, and are all the spells there?
6. Post the Jira comment (see "Process").

Database size isn't a concern: a history row is about 200 bytes with its
indexes, so the whole table is well under 1 MB.

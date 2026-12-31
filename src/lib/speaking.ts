/**
 * Talks, panels and media appearances for the Speaking & Media page (WEB-271).
 *
 * Talks carry a date and are split into upcoming/past at render time (the
 * page revalidates daily), so a talk moves to "past" on its own without an
 * edit. Dates are `YYYY-MM-DD` when the day is known, otherwise `YYYY-MM`
 * (or just `YYYY` for older media where only the year is known).
 *
 * Wording rules (from Ellie): Salesforce Ben pieces are articles she was
 * featured/quoted in, never ones she wrote. No vanity metrics (views,
 * impressions) - they go stale.
 *
 * Talk pages (WEB-304): a talk with a `slug` gets its own page at
 * /speaking/<slug> (embedded slides plus resources), replacing the
 * Linktree/bio.site hubs the QR codes on older decks point to. The URL never
 * changes, so a QR code for it can go on the slides before the deck is
 * finished. To add one: give the talk a `slug` (it must never change once the
 * QR code is printed), and add `slides` and `resources` when they're ready.
 * `slides` is the Google Slides "Publish to web" embed URL (File > Share >
 * Publish to web > Embed, the iframe's `src`: .../pubembed, or .../embed on
 * older decks); only those are accepted,
 * because the CSP's frame-src only allows docs.google.com/presentation/.
 *
 * A talk given at several events (WEB-308) keeps one entry per event, so each
 * still shows on /speaking, and every entry gets the same `slug`: they share
 * one page, which lists each event with its own date and co-speaker, and embeds
 * every event's deck, newest first, one tab per deck when there are several (WEB-314). Keep each event's `title` as it was given
 * there: the page is headed by the newest one, and an event that used a
 * different title shows it in the events list (WEB-310). To repeat a talk, copy its entry, change the
 * event details and keep the slug. `summary` and `resources` describe the talk
 * rather than one event, so set each on just one of the entries (a test
 * checks); `slides` belongs to each event.
 *
 * A talk with a page doesn't show its events' `link` (session page, recording)
 * on the page's events list or on /speaking, where its title links to the page
 * instead (WEB-310), so add each one to `resources` too (a test checks).
 *
 * Resources can be split into sections with `group` (WEB-310), shown as
 * subheadings in the order each group first appears, after any ungrouped ones.
 *
 * A user group session (`USER_GROUP_TALKS`) of a talk with a page gets the same `slug` (WEB-314), so the page
 * lists it among its events and its row on /speaking links there. If it reused a conference's deck, give it the
 * same `slides` URL: the page shows that deck once, noting the other events that used it.
 *
 * Co-speakers (WEB-311): add a co-speaker's profile to `CO_SPEAKER_PROFILES`
 * once, and their name links to it wherever it's shown, on /speaking and on
 * talk pages, rather than as a separate resource.
 */

import type { BreadcrumbItem } from '@/lib/breadcrumbs';
import { SITE_URL } from '@/lib/site';

export interface ExternalLink {
  href: string;
  label: string;
}

export interface TalkResource {
  href: string;
  label: string;
  description?: string;
  /**
   * A subheading on the talk page (WEB-310), e.g. one per section of the talk. Resources sharing a group are
   * listed together under it, groups in the order they first appear; ungrouped resources come first.
   */
  group?: string;
}

export interface Talk {
  date: string;
  event: string;
  title: string;
  location?: string;
  format?: 'Panel';
  coSpeaker?: string;
  link?: ExternalLink;
  /**
   * Gives the talk a page at /speaking/<slug>. Never change it once a QR code points at it.
   * Entries for the same talk at different events share it (WEB-308).
   */
  slug?: string;
  /** A short description for the talk page and its link previews. Set on one entry per slug. */
  summary?: string;
  /** Google Slides "Publish to web" embed URL (see the comment at the top of this file), for this event's deck. */
  slides?: string;
  /** Set on one entry per slug. */
  resources?: TalkResource[];
}

/** One talk page (WEB-304): every `TALKS` entry sharing a slug (WEB-308). */
export interface TalkPage {
  slug: string;
  title: string;
  summary?: string;
  resources?: TalkResource[];
  /** Every event the talk was (or will be) given at, newest first. */
  deliveries: Talk[];
}

export interface UserGroupTalk {
  date: string;
  group: string;
  title: string;
  /** The talk page it was given as, so it's listed among that page's events (WEB-314). See `Talk.slug`. */
  slug?: string;
  /** This session's deck, if it had one: often the same URL as a conference's, which the page shows once. */
  slides?: string;
}

export interface MediaItem {
  date: string;
  title: string;
  href: string;
  outlet: string;
  note?: string;
}

/** Co-speakers' profile links by name, matching `Talk.coSpeaker` exactly (WEB-311). */
export const CO_SPEAKER_PROFILES: Record<string, string> = {
  'Richard Ivan': 'https://www.linkedin.com/in/richard-ivan/',
};

export const TALKS: Talk[] = [
  {
    date: '2027-03-19',
    event: "Irish Dreamin' 2027",
    location: 'Dublin',
    title: 'Flow vs Apex vs Trigger Frameworks: The Benchmark Results',
  },
  {
    date: '2027-01-28',
    event: "DevOps Dreamin' 2027",
    location: 'London',
    title: 'Deploy Today, Release Tomorrow: Feature Flags in Salesforce',
    slug: 'feature-flags',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vSMMgepLbzXxZtPeXjvAB5VLq1Y9Uf5AG6W_p_NKTpDXGzZRzFrfDns3ewbaMqPTHiDQe-cwyeXlb1k/pubembed?start=false&loop=false&delayms=3000',
  },
  {
    date: '2026-06',
    event: "London's Calling",
    location: 'London',
    title: 'Seeing Everything: Mastering Observability in Salesforce',
    link: {
      href: 'https://www.londonscalling.net/sessions/seeing-everything-mastering-observability-in-salesforce/',
      label: 'Session page',
    },
    slug: 'mastering-observability',
    summary:
      "Observability means understanding what's happening inside a system without having to open it up. This talk works through its three pillars in Salesforce (traces, metrics and logs). It starts with the tools Salesforce already gives you: debug logs, the Apex Log Analyzer and Replay Debugger, org and transaction limits, and Event Monitoring. It then shows how to extend them with logging frameworks like Nebula Logger and platforms like Datadog. It closes with what changes when the thing you're observing is an AI agent.",
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vTcXariFlF6195ySyNfQs7WkIxUY94vdSz7AOxzFiHiByxSzjQxKI49n5pSxWhUfn4awrzJlbYzTjsp/pubembed?start=false&loop=false&delayms=3000',
    resources: [
      {
        label: "London's Calling 2026 session page",
        href: 'https://www.londonscalling.net/sessions/seeing-everything-mastering-observability-in-salesforce/',
      },
      {
        group: 'Traces',
        label: 'Developer Console Basics',
        href: 'https://trailhead.salesforce.com/content/learn/modules/developer_console',
        description: 'Trailhead module',
      },
      {
        group: 'Traces',
        label: 'Apex Log Analyzer',
        href: 'https://marketplace.visualstudio.com/items?itemName=financialforce.lana',
        description: 'VS Code extension',
      },
      {
        group: 'Traces',
        label: 'Find Problems Faster with the Apex Log Analyzer',
        href: 'https://developer.salesforce.com/blogs/2022/09/find-problems-faster-with-the-apex-log-analyzer-2',
        description: 'Salesforce Developers Blog',
      },
      {
        group: 'Traces',
        label: 'Apex Replay Debugger',
        href: 'https://developer.salesforce.com/docs/platform/sfvscode-extensions/guide/replay-debugger.html',
        description: 'Salesforce Extensions for VS Code docs',
      },
      {
        group: 'Metrics',
        label: 'Limits Dashboard',
        href: 'https://appexchange.salesforce.com/appxListingDetail?listingId=a0N3A00000FMiIfUAL',
        description: 'AppExchange',
      },
      {
        group: 'Logs',
        label: 'Nebula Logger',
        href: 'https://github.com/jongpie/NebulaLogger',
        description: 'GitHub',
      },
      {
        group: 'Logs',
        label: 'RFLIB',
        href: 'https://github.com/j-fischer/rflib',
        description: 'GitHub',
      },
      {
        group: 'Logs',
        label: 'Logging Utility',
        href: 'https://appexchange.salesforce.com/appxListingDetail?listingId=6d808675-ff25-4a00-aa64-248a72727a25&tab=d',
        description: 'AppExchange',
      },
      {
        group: 'Logs',
        label: 'Event Monitoring Insights for Salesforce Users',
        href: 'https://trailhead.salesforce.com/content/learn/modules/event_monitoring',
        description: 'Trailhead module',
      },
      {
        group: 'Logs',
        label: 'Set Up Cross-System Observability with Correlation IDs',
        href: 'https://developer.salesforce.com/blogs/2026/03/set-up-cross-system-observability-with-correlation-ids',
        description: 'Salesforce Developers Blog',
      },
      {
        group: 'Observability tools',
        label: 'Gearset Observability',
        href: 'https://gearset.com/solutions/observability',
      },
      {
        group: 'Observability tools',
        label: 'Datadog Learning Center',
        href: 'https://learn.datadoghq.com',
      },
      {
        group: 'Observability tools',
        label: 'Grafana',
        href: 'https://grafana.com',
      },
      {
        group: 'Agentforce',
        label: 'Agentforce Observability',
        href: 'https://www.salesforce.com/agentforce/observability',
        description: 'Salesforce',
      },
      {
        group: 'Agentforce',
        label: 'See What Your Agents Are Doing: Agentforce Observability in Action',
        href: 'https://invite.salesforce.com/agentforcedemoseries2',
        description: 'Salesforce demo series',
      },
      {
        group: 'Previous talks',
        label: "From Chaos to Clarity (London's Calling 2025, Irish Dreamin' 2026)",
        href: 'https://ellieatwhl.co.uk/speaking/chaos-to-clarity',
        description: 'Slides and resources',
      },
      {
        group: 'Previous talks',
        label: "Advanced Salesforce Logging and Monitoring with Nebula Logger (DevOps Dreamin' 2024)",
        href: 'https://ellieatwhl.co.uk/speaking/nebula-logger',
        description: 'Slides and resources',
      },
    ],
  },
  {
    date: '2026-03',
    event: "Irish Dreamin'",
    location: 'Dublin',
    title: 'From Chaos to Clarity: A Journey Through Salesforce Debugging and Monitoring',
    coSpeaker: 'Richard Ivan',
    slug: 'chaos-to-clarity',
    summary:
      "Discover how observability can revolutionise Salesforce debugging and monitoring. We'll share how admin-developer collaboration transformed fragmented error tracking into a unified, proactive system. By leveraging internal tools and external applications, we moved from reactive troubleshooting to real-time monitoring. Gain practical insights and strategies for improving collaboration, streamlining workflows, and establishing an effective observability framework.",
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vT9em8nwzNut_x6ABDqwd-ggtFDMdeBY3VPT_LcOxXOP--NbCVxY7oFriWAGRPF6960OidEzF4qIm29/pubembed?start=false&loop=false&delayms=3000',
    resources: [
      {
        label: "London's Calling 2025 session page",
        href: 'https://www.londonscalling.net/sessions/from-chaos-to-clarity-a-journey-through-salesforce-debugging-and-monitoring/',
      },
      {
        group: 'Further reading',
        label: 'What is Observability?',
        href: 'https://grafana.com/docs/grafana-cloud/introduction/what-is-observability/',
        description: 'Grafana docs',
      },
      {
        group: 'Further reading',
        label: 'Why You Need to Understand Observability in Salesforce',
        href: 'https://www.salesforceben.com/why-you-need-to-understand-observability-in-salesforce-logs-alerts-and-monitoring/',
        description: 'Salesforce Ben',
      },
      {
        group: 'Further reading',
        label: 'Easily Debug Salesforce Using Nebula Logger',
        href: 'https://www.salesforceben.com/easily-debug-salesforce-using-nebula-logger/',
        description: 'Salesforce Ben',
      },
      {
        group: 'Further reading',
        label: 'Create HTTP Callouts with Flow Builder',
        href: 'https://trailhead.salesforce.com/content/learn/projects/quick-start-create-http-callouts-with-flow-builder',
        description: 'Trailhead project',
      },
      {
        group: 'Further reading',
        label: 'Find Problems Faster with the Apex Log Analyzer',
        href: 'https://developer.salesforce.com/blogs/2022/09/find-problems-faster-with-the-apex-log-analyzer-2',
        description: 'Salesforce Developers Blog',
      },
      {
        group: 'Further reading',
        label: 'Error Console: The New Salesforce Debugging Tool',
        href: 'https://dev.to/tanweerislam/error-console-the-new-salesforce-debugging-tool-7fd',
        description: 'DEV Community',
      },
      {
        group: 'Tools mentioned',
        label: 'Nebula Logger',
        href: 'https://github.com/jongpie/NebulaLogger',
        description: 'GitHub',
      },
      {
        group: 'Tools mentioned',
        label: 'RFLIB',
        href: 'https://github.com/j-fischer/rflib',
        description: 'GitHub',
      },
      {
        group: 'Tools mentioned',
        label: 'Apex Log Analyzer',
        href: 'https://marketplace.visualstudio.com/items?itemName=financialforce.lana',
        description: 'VS Code extension',
      },
      {
        group: 'Tools mentioned',
        label: 'Datadog',
        href: 'https://www.datadoghq.com/',
      },
      {
        group: 'Tools mentioned',
        label: 'Fullstory',
        href: 'https://www.fullstory.com/',
      },
    ],
  },
  {
    date: '2025-11',
    event: "DevOps Dreamin'",
    location: 'London',
    title: 'Seeing Clearly: Introduction to Observability',
    // An earlier version of the London's Calling 2026 talk, so it shares that page (WEB-310).
    slug: 'mastering-observability',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vR-YURn9NE1I2gaVugm3AMAnKO5o36dFL5xvfBn0tT3CL6H1hQXMNP3HX2-2Ze42RBbX_-htXCAfOHv/pubembed?start=false&loop=false&delayms=3000',
  },
  {
    date: '2025-11',
    event: 'Salesforce Ben FinServ',
    title: 'AI at the Crossroads: Where Do We Go From Here?',
    format: 'Panel',
  },
  {
    date: '2025-06',
    event: "London's Calling",
    location: 'London',
    title: 'From Chaos to Clarity: A Journey Through Salesforce Debugging and Monitoring',
    coSpeaker: 'Richard Ivan',
    slug: 'chaos-to-clarity',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vSPqwlNxfgO-hpSLdstUaiCpXmaZ2ykn_v60CLmLY9FeKS7Z0A87enYnxvDPeXZU7V7MJHk9Wcw7CrR/pubembed?start=false&loop=false&delayms=3000',
    link: {
      href: 'https://www.londonscalling.net/sessions/from-chaos-to-clarity-a-journey-through-salesforce-debugging-and-monitoring/',
      label: 'Session page',
    },
  },
  {
    date: '2025-06',
    event: 'TDX London',
    location: 'London',
    title: 'Supercharge Apex & LWC Development with Agentforce',
    slug: 'agentforce-for-developers',
    summary:
      "Agentforce for Developers is Salesforce's AI assistant for Apex and LWC, built into VS Code. This talk starts with the everyday problems that slow Salesforce developers down: unfamiliar methods and APIs, constant tab-switching, undocumented codebases, unclear errors and writing good unit tests. It then works through the features that address each one. These are inline code completions that know your org, the Dev Assistant for explaining code to developers and non-developers alike, test case generation, and AI customisation rules that apply your team's coding standards every time code is generated. It closes with the benefits seen from using it on a real project.",
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vS5xKE-1QO0x4mBPCNU984t-EfOaUHKiNkUWpv9nyYDS5jdDCopHcDADdGP7mSBkTFB0IkXWRjE6TOp/pubembed?start=false&loop=false&delayms=3000',
    resources: [
      {
        label: 'Salesforce Extension Pack',
        href: 'https://marketplace.visualstudio.com/items?itemName=salesforce.salesforcedx-vscode',
        description: 'VS Code extension',
      },
      {
        label: 'Agentforce for Developers',
        href: 'https://trailhead.salesforce.com/content/learn/modules/einstein-for-developers',
        description: 'Trailhead module',
      },
      {
        group: 'Documentation',
        label: 'Introducing Agentforce for Developers: Now Generally Available',
        href: 'https://developer.salesforce.com/blogs/2024/09/introducing-agentforce-for-developers',
        description: 'Salesforce Developers Blog',
      },
      {
        group: 'Documentation',
        label: 'Agentforce for Developers Extension',
        href: 'https://developer.salesforce.com/docs/platform/einstein-for-devs/guide/einstein-overview.html',
        description: 'Salesforce Developers docs',
      },
      {
        group: 'Videos',
        label: 'Deep Dive into Agentforce for Developers',
        href: 'https://www.salesforce.com/plus/experience/tdx_2025/series/developers_at_tdx_2025/episode/episode-s1e24',
        description: 'Salesforce+, TDX 2025',
      },
      {
        group: 'Videos',
        label: 'Streamline AI Code Generation with Agentforce for Developers',
        href: 'https://www.youtube.com/watch?v=F0K1NjZPT6o',
        description: 'YouTube',
      },
    ],
  },
  {
    date: '2025-03',
    event: "Irish Dreamin'",
    location: 'Dublin',
    title: 'Unlocking Communication: Lightning Message Channels Demystified',
    slug: 'lightning-message-channels',
    summary:
      'Lightning Message Service lets Lightning web components, Aura components and Visualforce pages talk to each other, even when they sit in different parts of the page with no parent-child relationship between them. This talk explains how Lightning Message Channels work, walks through practical use cases, and covers best practices for building dynamic, interactive user interfaces with them, along with the limitations to know about before you start.',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vR9tNQ2Rmw_HpliXa6jLF9TuL2MbBSYRMKA_1d2RrW22Sjme2ArbcTH5ekX8rs3FgZ5mJqRJmWAyeoE/pubembed?start=false&loop=false&delayms=3000',
    link: { href: 'https://www.youtube.com/watch?v=vAstdvan3DM', label: 'Recording' },
    resources: [
      {
        label: "Irish Dreamin' 2025 recording",
        href: 'https://www.youtube.com/watch?v=vAstdvan3DM',
        description: 'YouTube',
      },
      {
        label: "London's Calling 2024 recording",
        href: 'https://youtu.be/7m0g9O-b8Y0',
        description: 'YouTube',
      },
      {
        label: "London's Calling 2024 session page",
        href: 'https://www.londonscalling.net/sessions/unlocking-communication-lightning-message-channels-demystified/',
      },
      {
        group: 'Code',
        label: 'lightningMessageChannel',
        href: 'https://github.com/EllieAtWHL/lightningMessageChannel',
        description: "This talk's demo code, GitHub",
      },
      {
        group: 'Code',
        label: 'lwc-recipes',
        href: 'https://github.com/trailheadapps/lwc-recipes',
        description: 'GitHub',
      },
      {
        group: 'Code',
        label: 'lms-scoped-messaging',
        href: 'https://github.com/pchittum/lms-scoped-messaging',
        description: 'GitHub',
      },
      {
        group: 'Documentation',
        label: 'Lightning Message Service',
        href: 'https://developer.salesforce.com/docs/platform/lwc/guide/use-message-channel.html',
        description: 'Salesforce Developers docs',
      },
      {
        group: 'Documentation',
        label: 'LightningMessageChannel',
        href: 'https://developer.salesforce.com/docs/atlas.en-us.api_meta.meta/api_meta/meta_lightningmessagechannel.htm',
        description: 'Metadata API Developer Guide',
      },
      {
        group: 'Documentation',
        label: 'lightning-message-service',
        href: 'https://developer.salesforce.com/docs/component-library/bundle/lightning-message-service/documentation',
        description: 'Component Library',
      },
      {
        group: 'Documentation',
        label: 'Lightning Message Service Limitations',
        href: 'https://developer.salesforce.com/docs/atlas.en-us.lightning.meta/lightning/message_channel_considerations.htm',
        description: 'Salesforce Developers docs',
      },
      {
        group: 'Documentation',
        label: 'Lightning Message Service in LWC and Aura',
        href: 'https://www.youtube.com/watch?v=TiTze4Qh4hc',
        description: 'Developer Quick Takes, YouTube',
      },
      {
        group: 'Documentation',
        label: 'Lightning Message Service in Visualforce',
        href: 'https://www.youtube.com/watch?v=nKxSdi58UF8',
        description: 'Developer Quick Takes, YouTube',
      },
      {
        group: 'Documentation',
        label: 'Window: postMessage() method',
        href: 'https://developer.mozilla.org/en-US/docs/Web/API/Window/postMessage',
        description: 'MDN Web Docs',
      },
      {
        group: 'Further reading',
        label: "Learn MOAR: Lightning Message Service Generally Available in Summer '20",
        href: 'https://developer.salesforce.com/blogs/2020/06/learn-moar-lightning-message-service-generally-available-in-summer-20',
        description: 'Salesforce Developers Blog',
      },
      {
        group: 'Further reading',
        label: 'Lightning Message Service',
        href: 'https://www.apexhours.com/lightning-message-service-lms-messagechannel/',
        description: 'Apex Hours',
      },
      {
        group: 'Further reading',
        label: 'What is Lightning Message Service?',
        href: 'https://www.salesforceben.com/lightning-message-service/',
        description: 'Salesforce Ben',
      },
      {
        group: 'Further reading',
        label: "Implementing Lightning Message Service, with Peter Chittum (London's Calling 2021)",
        href: 'https://www.youtube.com/watch?v=433u4miZLtk',
        description: 'YouTube',
      },
    ],
  },
  {
    date: '2024-12',
    event: "French Touch Dreamin'",
    location: 'Paris',
    title: 'Unlocking Communication: Lightning Message Channels Demystified',
    // No link: its Linktree (the deck's QR code) now points at this talk's page.
    slug: 'lightning-message-channels',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vTJbu55IZGIE3qx97UOdzmmZN9oYSJ24-3dPMJ1IIRLvxoFV6tWeiGIf6PUKDcECUiJk8tQAMis9AiL/pubembed?start=false&loop=false&delayms=3000',
  },
  {
    date: '2024-11',
    event: "DevOps Dreamin'",
    location: 'London',
    title: 'Advanced Salesforce Logging and Monitoring with Nebula Logger',
    // No link: its Linktree (the deck's QR code) should point at this talk's page.
    slug: 'nebula-logger',
    summary:
      'When something goes wrong in a Salesforce org, debug logs alone rarely tell you what happened. This talk shows how Nebula Logger, the open-source logging framework, gives you consistent, searchable logs across Apex, Flow and Lightning components, and how to add monitoring on top so you hear about problems before your users do.',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vSED3dvNwSJK8lmaVGSgfCn4A8ngOlTPb0fJIjjk8_b-wRPmaTiqCxNShmoSHiUcEU7CRFIzomMqlj6/pubembed?start=false&loop=false&delayms=3000',
    resources: [
      {
        group: 'Logging',
        label: 'Nebula Logger',
        href: 'https://github.com/jongpie/NebulaLogger',
        description: 'GitHub',
      },
      {
        group: 'Logging',
        label: 'Easily Debug Salesforce Using Nebula Logger',
        href: 'https://www.salesforceben.com/easily-debug-salesforce-using-nebula-logger/',
        description: 'Salesforce Ben',
      },
      {
        group: 'Logging',
        label: "Advanced Monitoring and Logging with Nebula Logger (DevOps Dreamin' Chicago 2024)",
        href: 'https://devopsdreamin.com/past-events/2024/chicago/?wvideo=76qfjdo96p',
        description: 'Recording',
      },
      {
        group: 'Logging',
        label: 'DevOps Quick Bites: Apex Error Handling',
        href: 'https://www.youtube.com/watch?v=s0CLfQ5ltz4',
        description: 'YouTube',
      },
      {
        group: 'Logging',
        label: 'Dive Deep into Advanced Apex Best Practices (Dreamforce 2024)',
        href: 'https://www.salesforce.com/plus/experience/dreamforce_2024/series/developers_at_dreamforce_2024/episode/episode-s1e4',
        description: 'Salesforce+',
      },
      {
        group: 'Monitoring',
        label: 'Datadog Learning Center',
        href: 'https://learn.datadoghq.com/',
        description: 'Datadog',
      },
      {
        group: 'Monitoring',
        label: 'Save the day by monitoring your Salesforce org with open source tools! (Dreamforce 2024)',
        href: 'https://www.youtube.com/watch?v=NxiLiYeo11A',
        description: 'YouTube',
      },
    ],
  },
  {
    date: '2024-07',
    event: "London's Calling",
    location: 'London',
    title: 'Unlocking Communication: Lightning Message Channels Demystified',
    slug: 'lightning-message-channels',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vQ8_RdJcqs_kNuu0SdiDfe1NKm8_B8TNdCkUveBZEpERVdpbQh3VyQw6gOsyVxQi_R2nkzaz_uEchBh/pubembed?start=false&loop=false&delayms=3000',
    link: {
      href: 'https://www.londonscalling.net/sessions/unlocking-communication-lightning-message-channels-demystified/',
      label: 'Session page',
    },
  },
  {
    date: '2023-12',
    event: 'Gearset DevOps Summit',
    title: 'Use Your Hobbies to Fuel Your Salesforce Learning',
    link: {
      href: 'https://gearset.com/video/use-your-hobbies-to-fuel-your-salesforce-learning/',
      label: 'Recording',
    },
    slug: 'hobbies-fuel-learning',
    summary:
      'How do you get Salesforce experience when nobody will hire you without it? This talk makes the case for personal projects built around a hobby you already care about. You have full control over the design, you work through the whole development lifecycle from requirements to testing, and you hit real problems you have to solve. It covers where to find project ideas, then demos three hobby projects: a portfolio site on Experience Cloud, an app for logging board game plays, and a draft app for a fantasy football league.',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vTjxvA51Ls0Jdavk3qOBi-R1gMMJICcmPaQEtUhaB9ogFN8OGjU7dFoiZq3c6NGk1m7zGgBzNB-ByAg/pubembed?start=false&loop=false&delayms=3000',
    // The deck's "Free Resources" QR code points to an out-of-date Google Doc of free orgs, so it isn't listed:
    // /salesforce/free-and-trial-orgs is added here once WEB-49 has refreshed it.
    resources: [
      {
        label: 'Gearset DevOps Summit 2023 recording',
        href: 'https://gearset.com/video/use-your-hobbies-to-fuel-your-salesforce-learning/',
        description: 'Gearset',
      },
      {
        group: 'Projects from the talk',
        label: 'Salesforce portfolio site',
        href: 'https://ellieatwhl-dev-ed.my.site.com/portfolio/s/',
        description: 'Experience Cloud',
      },
      {
        group: 'Projects from the talk',
        label: 'Fantasy Football Draft Application',
        href: `${SITE_URL}/salesforce/fantasy-football-draft`,
        description: 'How it was built',
      },
    ],
  },
  {
    date: '2023-11',
    event: "DevOps Dreamin'",
    location: 'London',
    title: 'Use Your Hobbies to Fuel Your Salesforce Learning',
    slug: 'hobbies-fuel-learning',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vRdTalnofE8_fcwaPyi8hkaE3e4-m7qto0kbcgGCRnEOOR3Tly9iVD_Ly2c0PTGET1Rk7WbuIGIUQ3e/pubembed?start=false&loop=false&delayms=3000',
  },
];

export const USER_GROUP_TALKS: UserGroupTalk[] = [
  {
    date: '2026-05',
    group: 'Denver Developer Group',
    title: 'Seeing Everything: Mastering Observability in Salesforce',
    slug: 'mastering-observability',
    // The London's Calling 2026 deck.
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vTcXariFlF6195ySyNfQs7WkIxUY94vdSz7AOxzFiHiByxSzjQxKI49n5pSxWhUfn4awrzJlbYzTjsp/pubembed?start=false&loop=false&delayms=3000',
  },
  { date: '2026-05', group: 'London Admin Group', title: 'Panel: Tackling Tech Debt' },
  { date: '2025-09', group: 'London Women in Tech', title: 'Conquering Your Inner Saboteurs!' },
  { date: '2025-01', group: 'London Admin Group', title: 'Panel: Agentforce & AI Certification Special' },
  {
    date: '2024-06',
    group: 'London Developer Group',
    title: 'Unlocking Communication: Lightning Message Channels Demystified',
    slug: 'lightning-message-channels',
    // The London's Calling 2024 deck.
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vQ8_RdJcqs_kNuu0SdiDfe1NKm8_B8TNdCkUveBZEpERVdpbQh3VyQw6gOsyVxQi_R2nkzaz_uEchBh/pubembed?start=false&loop=false&delayms=3000',
  },
  {
    date: '2024-04',
    group: 'Denver Women in Tech',
    title: 'Use Your Hobbies to Fuel Your Salesforce Learning',
    slug: 'hobbies-fuel-learning',
    // The Gearset DevOps Summit 2023 deck.
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vTjxvA51Ls0Jdavk3qOBi-R1gMMJICcmPaQEtUhaB9ogFN8OGjU7dFoiZq3c6NGk1m7zGgBzNB-ByAg/pubembed?start=false&loop=false&delayms=3000',
  },
  {
    date: '2023-05',
    group: 'London Women in Tech',
    title: 'Use Your Hobbies to Fuel Your Salesforce Learning',
    slug: 'hobbies-fuel-learning',
    slides:
      'https://docs.google.com/presentation/d/e/2PACX-1vTzukyhIbXzlZihpFtCBb1ECiRoMFriRC0mYpzCC0YXvCOC5Akk2WbV4aslw15czdq2AXV4o2IavCHz/pubembed?start=false&loop=false&delayms=3000',
  },
];

/** Salesforce Ben articles Ellie was asked to contribute expert input to. */
export const FEATURED_IN: MediaItem[] = [
  {
    date: '2026-07',
    outlet: 'Salesforce Ben',
    title: "Salesforce Developers Can't Show Their Best Work, So How Do They Get Hired?",
    href: 'https://www.salesforceben.com/salesforce-developers-cant-show-their-best-work-so-how-do-they-get-hired/',
  },
  {
    date: '2026-07',
    outlet: 'Salesforce Ben',
    title: 'The Definitive Guide to Salesforce Careers in 2026',
    href: 'https://www.salesforceben.com/the-definitive-guide-to-salesforce-careers-in-2026/',
  },
  {
    date: '2026-01',
    outlet: 'Salesforce Ben',
    title: 'The Real State of DevOps in Salesforce 2026',
    href: 'https://www.salesforceben.com/most-common-devops-struggles-across-the-salesforce-ecosystem/',
  },
  {
    date: '2026-01',
    outlet: 'Salesforce Ben',
    title: 'The Future of Women in Salesforce Technical Roles',
    href: 'https://www.salesforceben.com/the-future-of-women-in-salesforce-technical-roles-what-our-data-says/',
  },
  {
    date: '2025-10',
    outlet: 'Salesforce Ben',
    title: "Why It's Harder to Start as a Salesforce Admin or Developer Today",
    href: 'https://www.salesforceben.com/why-its-harder-to-start-as-a-salesforce-admin-or-developer-today-and-how-to-overcome-this/',
  },
];

export const VIDEOS_AND_PODCASTS: MediaItem[] = [
  {
    date: '2026-05',
    outlet: 'Salesforce Ben',
    title: 'Salesforce Observability - See Everything Happening in Your Org in Real Time (SF Ben Deep Dive)',
    href: 'https://www.youtube.com/watch?v=ZuzqT7p9Jdg',
  },
  {
    date: '2025-07',
    outlet: 'Livestream with Pei Mun Lim',
    title: 'Combatting your inner saboteurs (#24in24forSams charity fundraiser)',
    href: 'https://www.youtube.com/live/iw3FwaXZ9U4',
  },
  {
    date: '2023-04',
    outlet: 'Mason Frank International podcast',
    title: 'Salesforce Success #3 - ED&I in the Salesforce Community',
    href: 'https://www.youtube.com/watch?v=xQCK-rN1l3E',
  },
  {
    date: '2021',
    outlet: 'Salesforce Support YouTube',
    title: 'Platform Quick Tip: How to Make Key Information Easier to Find',
    href: 'https://www.youtube.com/watch?v=GWoZodkICew',
    note: 'Recorded as a Salesforce Lightning Champion',
  },
  {
    date: '2020',
    outlet: 'Salesforce Support YouTube',
    title: 'Platform Quick Tip: How to Access Popular Items in a Single Click',
    href: 'https://www.youtube.com/watch?v=CfDqOJrnVmc',
    note: 'Recorded as a Salesforce Lightning Champion',
  },
];

/** Long-form articles Ellie wrote herself (on LinkedIn). */
export const ARTICLES: MediaItem[] = [
  {
    date: '2026-02',
    outlet: 'LinkedIn',
    title: 'Challenging AI Bias, One Caricature at a Time',
    href: 'https://www.linkedin.com/pulse/challenging-ai-bias-one-caricature-time-ellie-matthewman-kniqe/',
  },
  {
    date: '2025-06',
    outlet: 'LinkedIn',
    title: 'London Salesforce "Week" - Part 2',
    href: 'https://www.linkedin.com/pulse/london-salesforce-week-part-2-ellie-matthewman-qm9ye/',
  },
  {
    date: '2025-06',
    outlet: 'LinkedIn',
    title: 'London Salesforce "Week" - Part 1',
    href: 'https://www.linkedin.com/pulse/london-salesforce-week-part-1-ellie-matthewman-6pyne/',
  },
  {
    date: '2025-05',
    outlet: 'LinkedIn',
    title: 'April 2025 Women in Tech - What Allyship Really Means',
    href: 'https://www.linkedin.com/pulse/april-2025-women-tech-what-allyship-really-means-ellie-matthewman-zxghe/',
  },
  {
    date: '2025-03',
    outlet: 'LinkedIn',
    title: 'March 2025 Women in Tech - Women in AI',
    href: 'https://www.linkedin.com/pulse/march-2025-women-tech-ai-breaking-barriers-shaping-ellie-matthewman-xmoie/',
  },
];

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "2026-06" -> "June 2026", "2027-01-28" -> "28 January 2027", "2021" -> "2021". */
export function formatDate(date: string): string {
  const [year, month, day] = date.split('-');
  if (!month) return year;
  const monthYear = `${MONTHS[Number(month) - 1]} ${year}`;
  return day ? `${Number(day)} ${monthYear}` : monthYear;
}

/** The last day a talk could have happened, as YYYY-MM-DD (end of month/year when only that is known). */
function lastPossibleDay(date: string): string {
  const [year, month, day] = date.split('-');
  if (day) return date;
  if (!month) return `${year}-12-31`;
  const lastDay = new Date(Date.UTC(Number(year), Number(month), 0)).getUTCDate();
  return `${year}-${month}-${String(lastDay).padStart(2, '0')}`;
}

/** User group sessions in the same shape as conference talks, so they can be split by date too. */
export function userGroupTalksAsTalks(talks: UserGroupTalk[] = USER_GROUP_TALKS): Talk[] {
  return talks.map(({ date, group, title, slug, slides }) => ({
    date,
    event: group,
    title,
    ...(slug && { slug }),
    ...(slides && { slides }),
  }));
}

/** Splits talks into upcoming (soonest first) and past (most recent first) relative to `now`. */
export function splitTalks(talks: Talk[], now: Date = new Date()): { upcoming: Talk[]; past: Talk[] } {
  const today = now.toISOString().slice(0, 10);
  const upcoming = talks
    .filter((talk) => lastPossibleDay(talk.date) >= today)
    .sort((a, b) => a.date.localeCompare(b.date));
  const past = talks.filter((talk) => lastPossibleDay(talk.date) < today).sort((a, b) => b.date.localeCompare(a.date));
  return { upcoming, past };
}

/** Google Slides "Publish to web" embed URLs, the only slides the CSP's frame-src allows. */
const GOOGLE_SLIDES_EMBED = /^https:\/\/docs\.google\.com\/presentation\/d\/e\/[\w-]+\/(pub)?embed(\?.*)?$/;

export function isGoogleSlidesEmbed(url: string): boolean {
  return GOOGLE_SLIDES_EMBED.test(url);
}

/** Conference talks and user group sessions together: every event a talk page can list (WEB-314). */
function allTalks(): Talk[] {
  return [...TALKS, ...userGroupTalksAsTalks()];
}

/** One page per slug (WEB-304), grouping every event a talk was given at (WEB-308), user groups included (WEB-314). */
export function talksWithPages(talks: Talk[] = allTalks()): TalkPage[] {
  const bySlug = new Map<string, Talk[]>();
  for (const talk of talks) {
    if (!talk.slug) continue;
    bySlug.set(talk.slug, [...(bySlug.get(talk.slug) ?? []), talk]);
  }
  return Array.from(bySlug, ([slug, entries]) => {
    const deliveries = [...entries].sort((a, b) => b.date.localeCompare(a.date));
    return {
      slug,
      title: deliveries[0].title,
      summary: deliveries.find((d) => d.summary)?.summary,
      resources: deliveries.find((d) => d.resources)?.resources,
      deliveries,
    };
  });
}

/** The talks given (or due) most recently that have a page, newest first, for /links (WEB-398). */
export function latestTalkPages(count: number, talks: Talk[] = allTalks()): TalkPage[] {
  return talksWithPages(talks)
    .sort((a, b) => b.deliveries[0].date.localeCompare(a.deliveries[0].date))
    .slice(0, count);
}

export function getTalkPage(slug: string, talks: Talk[] = allTalks()): TalkPage | undefined {
  return talksWithPages(talks).find((page) => page.slug === slug);
}

/** A talk page's resources by `group` (WEB-310): ungrouped ones first, then each group in the order it first appears. */
export function groupResources(resources: TalkResource[]): Array<{ group?: string; resources: TalkResource[] }> {
  const groups = new Map<string | undefined, TalkResource[]>([[undefined, []]]);
  for (const resource of resources) {
    const list = groups.get(resource.group);
    if (list) list.push(resource);
    else groups.set(resource.group, [resource]);
  }
  return [...groups].filter(([, list]) => list.length > 0).map(([group, list]) => ({ group, resources: list }));
}

export function talkPath(slug: string): string {
  return `/speaking/${slug}`;
}

/**
 * Where Speaking & Media sits for visitors (WEB-306): it isn't in the navbar,
 * so the way there is Projects' Speaking tab. The breadcrumbs follow that
 * route rather than the URL, so visitors arriving from a QR code see where
 * talks live in the menu.
 */
export const SPEAKING_BREADCRUMBS: BreadcrumbItem[] = [
  { label: 'Home', href: '/' },
  { label: 'Projects', href: '/projects#speaking' },
  { label: 'Speaking & Media', href: '/speaking' },
];

/** The talk page's full URL: what share links and the QR code point to. */
export function talkUrl(slug: string): string {
  return `${SITE_URL}${talkPath(slug)}`;
}

/** The talk page's branded QR code (WEB-306), as served by /speaking/<slug>/qr.svg and qr.png. */
export function talkQrPath(slug: string, format: 'svg' | 'png'): string {
  return `${talkPath(slug)}/qr.${format}`;
}

/** The file name the QR code downloads as, e.g. ellieatwhl-qr-feature-flags.png. */
export function talkQrFileName(slug: string, format: 'svg' | 'png'): string {
  return `ellieatwhl-qr-${slug}.${format}`;
}

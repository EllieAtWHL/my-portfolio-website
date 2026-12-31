'use client';

import Image from 'next/image';
import Link from 'next/link';
import type { ReactNode } from 'react';
import { useHashTab } from '@/hooks/useHashTab';
import { PROJECT_TABS, PROJECT_TAB_IDS, type Project, type ProjectIcon } from '@/lib/projects';
import { TabNavigation } from './TabNavigation';

// Stroke icons for cards without a picture. Inherit the card's text colour.
const ICON_PATHS: Record<ProjectIcon, ReactNode> = {
  conference: (
    <>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v4" />
    </>
  ),
  community: (
    <>
      <circle cx="9" cy="8" r="3" />
      <path d="M3 20a6 6 0 0 1 12 0" />
      <circle cx="17" cy="9" r="2.5" />
      <path d="M16 14.5a5 5 0 0 1 6 5" />
    </>
  ),
  quote: <path d="M7 7h4v4a5 5 0 0 1-4 5M15 7h4v4a5 5 0 0 1-4 5" />,
  play: (
    <>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="M10 9l5 3-5 3z" />
    </>
  ),
  article: <path d="M6 3h9l4 4v14H6zM9 11h7M9 15h7M9 7h3" />,
  volunteer: <path d="M12 20s-7-4.5-7-10a4 4 0 0 1 7-2.5A4 4 0 0 1 19 10c0 5.5-7 10-7 10z" />,
  build: <path d="M14 6l4 4M4 20l9-9M15 3l6 6-3 3-6-6zM11 9l4 4" />,
  football: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7.5l4 3-1.5 4.5h-5L8 10.5zM12 3v4.5M16 10.5l4.5-1.5M14.5 15l2.5 4M9.5 15L7 19M8 10.5L3.5 9" />
    </>
  ),
};

// eager: the open tab's pictures are above the fold (the page's LCP), so don't lazy-load them.
function ProjectCard({ project, eager }: { project: Project; eager: boolean }) {
  const comingSoon = !project.href;
  const titleId = `project-${project.id}-title`;
  const descriptionId = `project-${project.id}-description`;
  // The link is named by its title alone (not every word on the card), with the description read after it.
  const linkProps = { 'aria-labelledby': titleId, 'aria-describedby': descriptionId };
  const body = (
    <>
      <div className="project-card-media">
        {project.image ? (
          <Image
            src={project.image.src}
            alt={project.image.alt}
            fill
            sizes="(max-width: 768px) 100vw, 360px"
            loading={eager ? 'eager' : 'lazy'}
            className={project.image.alignTop ? 'align-top' : undefined}
          />
        ) : (
          <svg
            width="48"
            height="48"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {project.icon && ICON_PATHS[project.icon]}
          </svg>
        )}
      </div>
      <div className="project-card-body">
        <div className="project-card-tags">
          <span className="project-tag">{project.tag}</span>
          {comingSoon && <span className="project-tag coming-soon-tag">Coming soon</span>}
        </div>
        <h3 id={titleId} className="project-card-title">
          {project.title}
        </h3>
        <p id={descriptionId} className="project-card-description">
          {project.description}
        </p>
      </div>
    </>
  );

  if (comingSoon) {
    return <div className="project-card coming-soon">{body}</div>;
  }
  // Bobbin is a static app outside Next's router, so it needs a full page load (plain <a>).
  if (project.href!.startsWith('/bobbin/')) {
    return (
      <a href={project.href} className="project-card" {...linkProps}>
        {body}
      </a>
    );
  }
  return (
    <Link href={project.href!} className="project-card" {...linkProps}>
      {body}
    </Link>
  );
}

export default function ProjectsContent() {
  const [activeTab, selectTab] = useHashTab(PROJECT_TAB_IDS, 'salesforce');

  return (
    <div className="page-container">
      <div className="page-header">
        <h1 className="page-title">Projects</h1>
        <div className="page-subtitle">From Salesforce development to creative coding adventures</div>
      </div>

      <TabNavigation
        tabs={PROJECT_TABS}
        activeTab={activeTab}
        onSelect={selectTab}
        idPrefix="projects"
        label="Project types"
      />

      {/* Every panel is rendered and the inactive ones hidden, so all the
          project links are in the server HTML for crawlers, not just the
          default tab's. */}
      {PROJECT_TABS.map((tab) => (
        <section
          key={tab.id}
          id={`projects-panel-${tab.id}`}
          role="tabpanel"
          aria-labelledby={`projects-tab-${tab.id}`}
          hidden={tab.id !== activeTab}
        >
          <h2 className="sr-only">{tab.label}</h2>
          <div className="projects-panel-intro">
            <p>{tab.intro}</p>
            {tab.more && (
              <Link href={tab.more.href} className="highlight-link projects-more-link">
                {tab.more.label}
              </Link>
            )}
          </div>
          <ul className="projects-grid">
            {tab.projects
              .filter((project) => !project.hidden)
              .map((project) => (
                <li key={project.id}>
                  <ProjectCard project={project} eager={tab.id === activeTab} />
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

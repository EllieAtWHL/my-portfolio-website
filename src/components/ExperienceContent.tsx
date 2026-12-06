'use client';

import { useEffect, useState } from 'react';
import { WorkExperienceTab } from './experience/WorkExperienceTab';
import { VolunteerExperienceTab } from './experience/VolunteerExperienceTab';
import { CertificationsTab } from './experience/CertificationsTab';
import { AwardsTab } from './experience/AwardsTab';
import { SALESFORCE_YEARS } from '@/lib/site';

const TABS = [
  { id: 'work', label: 'Work' },
  { id: 'volunteer', label: 'Volunteer' },
  { id: 'certs', label: 'Certifications' },
  { id: 'awards', label: 'Awards' },
] as const;

type TabId = typeof TABS[number]['id'];

function isTabId(id: string): id is TabId {
  return TABS.some((tab) => tab.id === id);
}

export default function ExperienceContent() {
  const [activeTab, setActiveTab] = useState<TabId>('work');

  // Tabs are linkable by hash (/experience#awards), e.g. from the home page
  // credentials strip (WEB-274). Read after mount, since the server render has
  // no hash - so on a hard load of a deep link the Work tab shows for a moment
  // first (accepted: the Work content is also what crawlers and no-JS readers
  // should get). `hashchange` covers typed URLs and plain <a href="#...">; a
  // Next <Link> to another tab from *this* page would use pushState, which
  // fires no event - nothing links that way today.
  useEffect(() => {
    const showTabFromHash = () => {
      const id = window.location.hash.slice(1);
      if (isTabId(id)) setActiveTab(id);
    };
    showTabFromHash();
    window.addEventListener('hashchange', showTabFromHash);
    return () => window.removeEventListener('hashchange', showTabFromHash);
  }, []);

  const selectTab = (id: TabId) => {
    setActiveTab(id);
    // replaceState, not location.hash: no extra history entry per tab click, and no scroll jump.
    window.history.replaceState(null, '', `#${id}`);
  };

  return (
    <div className="experience-container">
      <div className="page-header">
        <h1 className="page-title">Experience</h1>
        <div className="page-subtitle">{SALESFORCE_YEARS}+ Years of Technological Excellence</div>
      </div>

      <div className="tab-navigation" role="tablist">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            id={`tab-${tab.id}`}
            className={`tab-button ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => selectTab(tab.id)}
            aria-selected={activeTab === tab.id}
            aria-controls="experience-tabpanel"
            role="tab"
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div id="experience-tabpanel" className="tab-content" role="tabpanel" aria-labelledby={`tab-${activeTab}`}>
        {/* sr-only: keeps the heading hierarchy unbroken (h1 -> h2 -> h3
            company-name -> h4 role-title) without a visible duplicate of
            the already-visible tab label. */}
        <h2 className="sr-only">{TABS.find((tab) => tab.id === activeTab)?.label}</h2>
        {activeTab === 'work' && <WorkExperienceTab />}
        {activeTab === 'volunteer' && <VolunteerExperienceTab />}
        {activeTab === 'certs' && <CertificationsTab />}
        {activeTab === 'awards' && <AwardsTab />}
      </div>
    </div>
  );
}

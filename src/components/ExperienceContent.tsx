'use client';

import { WorkExperienceTab } from './experience/WorkExperienceTab';
import { VolunteerExperienceTab } from './experience/VolunteerExperienceTab';
import { CertificationsTab } from './experience/CertificationsTab';
import { AwardsTab } from './experience/AwardsTab';
import { SALESFORCE_YEARS } from '@/lib/site';
import { useHashTab } from '@/hooks/useHashTab';
import { TabNavigation } from './TabNavigation';

const TABS = [
  { id: 'work', label: 'Work' },
  { id: 'volunteer', label: 'Volunteer' },
  { id: 'certs', label: 'Certifications' },
  { id: 'awards', label: 'Awards' },
] as const;

const TAB_IDS = TABS.map((tab) => tab.id);

export default function ExperienceContent() {
  // Linkable by hash (/experience#awards), e.g. from the home page credentials
  // strip (WEB-274). See useHashTab for the deep-link trade-offs.
  const [activeTab, selectTab] = useHashTab(TAB_IDS, 'work');

  return (
    <div className="page-container experience-container">
      <div className="page-header">
        <h1 className="page-title">Experience</h1>
        <div className="page-subtitle">{SALESFORCE_YEARS}+ Years of Technological Excellence</div>
      </div>

      <TabNavigation
        tabs={TABS}
        activeTab={activeTab}
        onSelect={selectTab}
        idPrefix="experience"
        label="Experience"
        sharedPanelId="experience-tabpanel"
      />

      <div
        id="experience-tabpanel"
        className="tab-content"
        role="tabpanel"
        aria-labelledby={`experience-tab-${activeTab}`}
      >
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

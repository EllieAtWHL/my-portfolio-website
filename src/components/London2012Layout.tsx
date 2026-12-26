'use client';

import { useState } from 'react';
import London2012Sidebar from './London2012Sidebar';
import CalendarIcon from './CalendarIcon';
import { Button } from './Button';

interface London2012LayoutProps {
  children: React.ReactNode;
  date?: string;
  dateTime?: string;
}

export default function London2012Layout({ children, date, dateTime }: London2012LayoutProps) {
  const [isNavigationOpen, setIsNavigationOpen] = useState(false);

  return (
    <div className="content-with-footer min-h-screen">
      <div className="flex flex-col lg:flex-row">
        {/* Mobile Accordion Navigation */}
        <div className="lg:hidden -mt-4">
          <Button
            variant="ghost"
            fullWidth
            type="button"
            onClick={() => setIsNavigationOpen(!isNavigationOpen)}
            aria-expanded={isNavigationOpen}
            aria-controls="london-2012-mobile-navigation"
            className="mobile-nav-button !p-4"
          >
            <div className="flex items-center gap-3">
              <h3 className="heading-3">My Olympic Journey</h3>
              <span className="text-sm text-light-text-soft dark:text-dark-text-soft">Navigation</span>
            </div>
            <svg
              className="w-5 h-5 text-brand-dark dark:text-dark-text transition-transform duration-200"
              style={{ transform: isNavigationOpen ? 'rotate(180deg)' : 'rotate(0deg)' }}
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
            </svg>
          </Button>

          {/* Collapsible Navigation Content */}
          <div
            id="london-2012-mobile-navigation"
            className={`
            overflow-hidden transition-all duration-300 ease-in-out
            ${isNavigationOpen ? 'max-h-96 opacity-100' : 'max-h-0 opacity-0'}
          `}
          >
            <div className="p-4 bg-light-panel dark:bg-dark-panel rounded-b-[var(--card-radius)] border-x border-b border-light-line dark:border-dark-line">
              <London2012Sidebar showHeader={false} />
            </div>
          </div>
        </div>

        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:w-1/4 lg:fixed lg:left-0 lg:top-[var(--navbar-height)] lg:h-screen lg:border-r lg:border-brand-dark dark:lg:border-dark-accent lg:pr-4 lg:py-8 lg:pl-6">
          <div className="lg:sticky lg:top-0">
            <London2012Sidebar />
          </div>
        </aside>

        {/* Main Content */}
        <main className="w-full lg:w-3/4 lg:ml-[25%] lg:pl-8 p-4 pb-32 lg:p-6">
          <div className="max-w-4xl mx-auto mb-48">
            {/* Date with icon - only show if date is provided */}
            {date && dateTime && (
              <div className="flex items-center gap-2 mb-6">
                <CalendarIcon />
                <time className="date italic text-light-text-soft dark:text-dark-text-soft" dateTime={dateTime}>
                  {date}
                </time>
              </div>
            )}
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}

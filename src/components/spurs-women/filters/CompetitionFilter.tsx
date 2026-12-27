'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { Match } from '@/lib/data/matches';

interface CompetitionFilterProps {
  matches: Match[];
  value: string[];
  onChange: (value: string[]) => void;
}

export function CompetitionFilter({ matches, value, onChange }: CompetitionFilterProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState<boolean>(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);

  const competitions = useMemo(() => {
    const uniqueCompetitions = [...new Set(matches.map((match) => match.competitions?.name).filter(Boolean))];
    return uniqueCompetitions.sort();
  }, [matches]);

  // Update dropdown position on scroll
  useEffect(() => {
    if (!isDropdownOpen || !dropdownRef.current || !triggerRef.current) return;

    const updatePosition = () => {
      if (triggerRef.current && dropdownRef.current) {
        const rect = triggerRef.current.getBoundingClientRect();
        dropdownRef.current.style.top = `${rect.bottom + window.scrollY + 4}px`;
        dropdownRef.current.style.left = `${rect.left + window.scrollX}px`;
      }
    };

    const handleScroll = () => {
      updatePosition();
    };

    window.addEventListener('scroll', handleScroll);
    updatePosition(); // Initial position

    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, [isDropdownOpen]);

  // Close on a click outside, or on Escape. Escape from inside the options
  // also returns focus to the button, so keyboard users aren't left on a
  // hidden checkbox.
  useEffect(() => {
    if (!isDropdownOpen) return;

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      const focusWasInOptions = dropdownRef.current?.contains(document.activeElement);
      setIsDropdownOpen(false);
      if (focusWasInOptions) triggerRef.current?.focus();
    };

    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node) &&
        triggerRef.current &&
        !triggerRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isDropdownOpen]);

  return (
    <div className="lg:col-span-2 xl:col-span-1">
      {/* Not a <label>: a label would become the button's whole name, hiding the
          current value. aria-labelledby below names it "Competition" plus the value. */}
      <span id="competition-filter-label" className="block spurs-text text-xs font-medium mb-1">
        Competition
      </span>
      <div className="relative">
        <button
          ref={triggerRef}
          type="button"
          className="w-full px-2 py-1.5 text-sm text-left bg-[var(--spurs-input-bg)] text-[var(--spurs-input-text)] border border-[var(--spurs-input-border)] rounded-[var(--corner-md)] hover:bg-[var(--spurs-input-hover-bg)] transition-colors duration-200 cursor-pointer"
          aria-expanded={isDropdownOpen}
          aria-controls="competition-filter-options"
          aria-labelledby="competition-filter-label competition-filter-value"
          onClick={(e) => {
            e.stopPropagation();
            setIsDropdownOpen(!isDropdownOpen);
          }}
        >
          <span className="flex justify-between items-center">
            <span id="competition-filter-value">
              {value.length === 0 ? 'All' : value.length === 1 ? value[0] : `${value.length} selected`}
            </span>
            <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20" aria-hidden="true">
              <path
                fillRule="evenodd"
                d="M5.293 7.293a1 1 0 011.414 0L10 10.586l3.293-3.293a1 1 0 111.414 1.414l-4 4a1 1 0 01-1.414 0l-4-4a1 1 0 010-1.414z"
                clipRule="evenodd"
              />
            </svg>
          </span>
        </button>
        <div
          ref={dropdownRef}
          id="competition-filter-options"
          role="group"
          aria-labelledby="competition-filter-label"
          className={`fixed bg-[var(--spurs-input-bg)] border border-[var(--spurs-input-border)] rounded-[var(--corner-md)] shadow-lg z-50 ${isDropdownOpen ? 'block' : 'hidden'}`}
          style={{
            maxHeight: '200px',
            overflowY: 'auto',
            minWidth: '200px',
          }}
        >
          <div className="p-2">
            <label className="flex items-center gap-2 p-1 hover:bg-[var(--spurs-input-hover-bg)] rounded-[var(--corner-sm)] cursor-pointer">
              <input
                type="checkbox"
                checked={value.length === 0}
                onChange={(e) => {
                  e.stopPropagation();
                  if (e.target.checked) {
                    onChange([]);
                  }
                }}
                className="rounded-[var(--corner-sm)] accent-[var(--spurs-highlight)]"
              />
              <span className="text-sm text-[var(--spurs-text)]">All</span>
            </label>
            {competitions.map((competition) => (
              <label
                key={competition || 'unknown'}
                className="flex items-center gap-2 p-1 hover:bg-[var(--spurs-input-hover-bg)] rounded-[var(--corner-sm)] cursor-pointer"
              >
                <input
                  type="checkbox"
                  checked={value.includes(competition || 'unknown')}
                  onChange={(e) => {
                    e.stopPropagation();
                    const checkboxValue = competition || 'unknown';
                    if (e.target.checked) {
                      onChange([...value.filter((c) => c !== 'unknown'), checkboxValue]);
                    } else {
                      onChange(value.filter((c) => c !== checkboxValue));
                    }
                  }}
                  className="rounded-[var(--corner-sm)] accent-[var(--spurs-highlight)]"
                />
                <span className="text-sm text-[var(--spurs-text)]">
                  {competition && competition.length > 20
                    ? competition.substring(0, 17) + '...'
                    : competition || 'Unknown'}
                </span>
              </label>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

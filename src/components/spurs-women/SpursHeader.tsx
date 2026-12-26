'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { isCurrentPage } from '@/lib/utils/current-page';

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname();

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  // Navigation items for main site
  const navItems = [
    { href: '/spurs-women', label: 'Home' },
    { href: '/spurs-women/seasons', label: 'Seasons' },
    { href: '/spurs-women/matches', label: 'Matches' },
    { href: '/spurs-women/teams', label: 'Teams' },
    { href: '/spurs-women/players', label: 'Players' },
    { href: '/spurs-women/stadiums', label: 'Stadiums' },
  ];

  const handleLinkClick = () => {
    setIsMenuOpen(false);
  };

  return (
    <header className="spurs navbar">
      <div className="brand-title">
        <Link href="/">
          <Image src="/logo.png" alt={'EllieAtWHL'} width={50} height={35} className="logo" priority />
        </Link>
      </div>

      <button
        type="button"
        className="toggle-button"
        onClick={toggleMenu}
        aria-label="Toggle menu"
        aria-expanded={isMenuOpen}
        aria-controls="spurs-navbar-links"
      >
        <span className="bar"></span>
        <span className="bar"></span>
        <span className="bar"></span>
      </button>

      <nav id="spurs-navbar-links" className={`navbar-links spurs-links ${isMenuOpen ? 'active' : ''}`}>
        <ul>
          {navItems.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={handleLinkClick}
                aria-current={isCurrentPage(pathname, item.href, '/spurs-women') ? 'page' : undefined}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </header>
  );
}

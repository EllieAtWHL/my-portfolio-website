'use client';

import { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname } from 'next/navigation';
import { isCurrentPage } from '@/lib/utils/current-page';
import { useTheme } from './ThemeProvider';

export default function Header() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const pathname = usePathname();
  const { isDarkMode } = useTheme();

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  // Navigation items for main site
  const navItems: { href: string; label: string; cta?: boolean }[] = [
    { href: '/', label: 'Home' },
    { href: '/about-me', label: 'About Me' },
    { href: '/experience', label: 'Experience' },
    { href: '/projects', label: 'Projects' },
    { href: '/spurs-women', label: 'Spurs Women' },
    // Shown as a small solid button at the end of the bar (WEB-354).
    { href: '/contact-me', label: 'Contact Me', cta: true },
  ];

  const handleLinkClick = () => {
    setIsMenuOpen(false);
  };

  return (
    <header className={`navbar ${isDarkMode ? 'dark' : ''}`}>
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
        aria-controls="main-navbar-links"
      >
        <span className="bar"></span>
        <span className="bar"></span>
        <span className="bar"></span>
      </button>

      <nav id="main-navbar-links" className={`navbar-links ${isMenuOpen ? 'active' : ''}`}>
        <ul>
          {navItems.map((item) => (
            <li key={item.href}>
              <Link
                href={item.href}
                onClick={handleLinkClick}
                className={item.cta ? 'navbar-cta' : undefined}
                aria-current={isCurrentPage(pathname, item.href, '/') ? 'page' : undefined}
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

import React from 'react'
import { render, screen } from '@testing-library/react'
import Home from '../HomeHero'
import { trackPageView } from '@/lib/fullstory'
import { HIGHLIGHTS } from '../HomeHero'
import { SALESFORCE_CERTIFICATIONS, SALESFORCE_YEARS } from '@/lib/site'

// Mock the fullstory module
jest.mock('@/lib/fullstory', () => ({
  trackEvent: jest.fn(),
  trackPageView: jest.fn()
}))

// Mock Next.js Link component
jest.mock('next/link', () => {
  return function MockLink({ children, href }: { children: React.ReactNode; href: string }) {
    return <a href={href}>{children}</a>
  }
})

// Mock MainSitePage component
jest.mock('@/components/MainSitePage', () => {
  return function MockMainSitePage({ children }: { children: React.ReactNode }) {
    return <div data-testid="main-site-page">{children}</div>
  }
})

describe('HomeHero', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  it('renders the name as the single h1', () => {
    render(<Home />)

    const headings = screen.getAllByRole('heading', { level: 1 })
    expect(headings).toHaveLength(1)
    expect(headings[0]).toHaveTextContent('Ellie Matthewman')
  })

  it('renders the main headings', () => {
    render(<Home />)
    
    expect(screen.getByText('Trailblazer.')).toBeInTheDocument()
    expect(screen.getByText('Mentor.')).toBeInTheDocument()
    expect(screen.getByText('Champion.')).toBeInTheDocument()
  })

  it('renders the contact button', () => {
    render(<Home />)
    
    const contactButton = screen.getByRole('link', { name: 'Contact Me' })
    expect(contactButton).toBeInTheDocument()
    expect(contactButton).toHaveAttribute('href', '/contact-me')
  })

  it('tracks page view on mount', () => {
    render(<Home />)
    
    expect(trackPageView).toHaveBeenCalledWith('/', 'Home')
    expect(trackPageView).toHaveBeenCalledTimes(1)
  })

  it('renders contact button with correct props', () => {
    render(<Home />)
    
    const contactButton = screen.getByRole('link', { name: 'Contact Me' })
    expect(contactButton).toBeInTheDocument()
    expect(contactButton).toHaveAttribute('href', '/contact-me')
    
    // Verify the button container has the correct class
    const buttonContainer = screen.getByText('Contact Me').closest('.contactMe')
    expect(buttonContainer).toBeInTheDocument()
    expect(buttonContainer).toHaveClass('fadeIn')
  })

  it('has correct CSS classes for animations', () => {
    render(<Home />)
    
    const trailblazerHeading = screen.getByText('Trailblazer.')
    const mentorHeading = screen.getByText('Mentor.')
    const championHeading = screen.getByText('Champion.')
    
    expect(trailblazerHeading).toHaveClass('slideLeft')
    expect(mentorHeading).toHaveClass('slideRight')
    expect(championHeading).toHaveClass('slideDown')
  })

  it('renders within MainSitePage wrapper', () => {
    render(<Home />)
    
    const mainSitePage = screen.getByTestId('main-site-page')
    expect(mainSitePage).toBeInTheDocument()
  })

  it('has proper content structure', () => {
    render(<Home />)
    
    const content = screen.getByText('Trailblazer.').closest('.content-with-footer')
    const scrollable = screen.getByText('Trailblazer.').closest('.scrollable')
    
    expect(content).toBeInTheDocument()
    expect(scrollable).toBeInTheDocument()
  })

  // WEB-274
  describe('credentials strip', () => {
    it('links every highlight to an internal page', () => {
      render(<Home />)
      const strip = screen.getByRole('list', { name: 'Highlights' })
      const links = Array.from(strip.querySelectorAll('a'))

      expect(links).toHaveLength(HIGHLIGHTS.length)
      expect(HIGHLIGHTS.length).toBeGreaterThanOrEqual(3)
      expect(HIGHLIGHTS.length).toBeLessThanOrEqual(5)
      for (const link of links) {
        expect(link.getAttribute('href')).toMatch(/^\/[a-z]/)
      }
    })

    it('uses the shared years and certification figures', () => {
      render(<Home />)

      expect(screen.getByText(`${SALESFORCE_YEARS}+ years in Salesforce`)).toBeInTheDocument()
      expect(screen.getByText(`${SALESFORCE_CERTIFICATIONS} certifications`)).toBeInTheDocument()
    })

    it('links the Golden Hoodie to the Awards tab and speaking to /speaking', () => {
      render(<Home />)

      expect(screen.getByRole('link', { name: /Golden Hoodie/ })).toHaveAttribute('href', '/experience#awards')
      expect(screen.getByRole('link', { name: /Conference speaker/ })).toHaveAttribute('href', '/speaking')
    })
  })
})

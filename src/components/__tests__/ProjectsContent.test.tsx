import { fireEvent, render, screen } from '@testing-library/react';
import ProjectsContent from '../ProjectsContent';

describe('ProjectsContent', () => {
  it('links the Speaking & Media card to each section of the speaking page', () => {
    render(<ProjectsContent />);
    fireEvent.click(screen.getByRole('button', { name: /Speaking & Media/ }));

    expect(screen.getByRole('link', { name: 'All talks & media' })).toHaveAttribute('href', '/speaking');
    for (const [name, href] of [
      ['Conference talks & panels', '/speaking#conference-talks'],
      ['User groups', '/speaking#user-groups'],
      ['Featured in', '/speaking#featured-in'],
      ['Videos & podcasts', '/speaking#videos-and-podcasts'],
      ['Articles', '/speaking#articles'],
    ]) {
      expect(screen.getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  // WEB-271: talks and videos moved to /speaking, so the Salesforce card only lists projects.
  it('keeps talks and videos off the Salesforce card', () => {
    const { container } = render(<ProjectsContent />);
    const external = Array.from(container.querySelectorAll('a')).filter((a) =>
      a.getAttribute('href')?.startsWith('http')
    );
    expect(external).toEqual([]);
    expect(screen.getByRole('link', { name: 'All Salesforce projects' })).toHaveAttribute('href', '/salesforce');
  });

  it('toggles a card open and closed', () => {
    render(<ProjectsContent />);
    const toggle = screen.getByRole('button', { name: /Games/ });

    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    fireEvent.keyDown(toggle, { key: 'Enter' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });
});

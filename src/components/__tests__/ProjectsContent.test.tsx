import { act, fireEvent, render, screen, within } from '@testing-library/react';
import ProjectsContent from '../ProjectsContent';
import { PROJECT_TABS, isProjectListed } from '@/lib/projects';

const panel = (name: string) => screen.getByRole('tabpanel', { name });

describe('ProjectsContent', () => {
  afterEach(() => {
    window.history.replaceState(null, '', '/');
  });

  it('shows the Salesforce tab first, in the same order as the agreed design', () => {
    render(<ProjectsContent />);

    expect(screen.getAllByRole('tab').map((tab) => tab.textContent)).toEqual([
      'Salesforce',
      'Speaking & Media',
      'Games',
      'Volunteering',
    ]);
    expect(screen.getByRole('tab', { name: 'Salesforce' })).toHaveAttribute('aria-selected', 'true');
    expect(panel('Salesforce')).toBeVisible();
  });

  // Inactive panels are hidden, not unmounted, so every project link is in the server HTML.
  it('renders every listed project link, with only the active tab visible', () => {
    const { container } = render(<ProjectsContent />);

    for (const tab of PROJECT_TABS) {
      for (const project of tab.projects.filter((p) => p.href && !p.hidden)) {
        expect(container.querySelector(`a[href="${project.href}"]`)).not.toBeNull();
      }
    }
    expect(container.querySelector('#projects-panel-games')).not.toBeVisible();
  });

  it('switches tab on click and records it in the URL hash', () => {
    render(<ProjectsContent />);
    fireEvent.click(screen.getByRole('tab', { name: 'Games' }));

    expect(window.location.hash).toBe('#games');
    const games = panel('Games');
    expect(games).toBeVisible();
    expect(within(games).getByRole('link', { name: 'Regicide' })).toHaveAttribute('href', '/regicide');
    // Hidden until Ellie has walked through how they work (WEB-394).
    expect(within(games).queryByRole('link', { name: 'Bobbin' })).not.toBeInTheDocument();
    expect(within(games).queryByRole('link', { name: 'Groundhopper' })).not.toBeInTheDocument();
    expect(screen.queryByRole('tabpanel', { name: 'Salesforce' })).not.toBeInTheDocument();
  });

  it('goes back to the default tab when the hash is cleared', () => {
    window.history.replaceState(null, '', '/projects#games');
    render(<ProjectsContent />);
    expect(screen.getByRole('tab', { name: 'Games' })).toHaveAttribute('aria-selected', 'true');

    act(() => {
      window.history.replaceState(null, '', '/projects');
      window.dispatchEvent(new HashChangeEvent('hashchange'));
    });
    expect(screen.getByRole('tab', { name: 'Salesforce' })).toHaveAttribute('aria-selected', 'true');
  });

  it('opens the tab named in the URL hash', () => {
    window.history.replaceState(null, '', '/projects#speaking');
    render(<ProjectsContent />);

    expect(screen.getByRole('tab', { name: 'Speaking & Media' })).toHaveAttribute('aria-selected', 'true');
  });

  it('links the Speaking & Media cards to each section of the speaking page', () => {
    render(<ProjectsContent />);
    fireEvent.click(screen.getByRole('tab', { name: 'Speaking & Media' }));
    const speaking = panel('Speaking & Media');

    expect(within(speaking).getByRole('link', { name: 'All talks & media' })).toHaveAttribute('href', '/speaking');
    for (const [name, href] of [
      ['Conference talks & panels', '/speaking#conference-talks'],
      ['User groups', '/speaking#user-groups'],
      ['Featured in', '/speaking#featured-in'],
      ['Videos & podcasts', '/speaking#videos-and-podcasts'],
      ['Articles', '/speaking#articles'],
    ] as const) {
      expect(within(speaking).getByRole('link', { name })).toHaveAttribute('href', href);
    }
  });

  it('names each card link by its title and describes it with the card text', () => {
    render(<ProjectsContent />);
    const regicide = screen.getByRole('link', { name: 'Regicide', hidden: true });
    expect(regicide).toHaveAccessibleDescription('A challenging card game played with a standard 52-card deck.');
  });

  it('shows Coming soon projects as cards without a link', () => {
    render(<ProjectsContent />);

    for (const title of ['Social Deduction Game Engine', 'Euro 2020']) {
      const heading = screen.getByRole('heading', { level: 3, name: title, hidden: true });
      expect(heading.closest('a')).toBeNull();
      expect(within(heading.closest('.project-card') as HTMLElement).getByText('Coming soon')).toBeInTheDocument();
    }
  });

  it('links Volunteering to London 2012 and the Volunteer tab on the Experience page', () => {
    render(<ProjectsContent />);
    fireEvent.click(screen.getByRole('tab', { name: 'Volunteering' }));
    const volunteering = panel('Volunteering');

    expect(within(volunteering).getByRole('link', { name: 'London 2012' })).toHaveAttribute('href', '/london-2012');
    expect(within(volunteering).getByRole('link', { name: 'Community & volunteer roles' })).toHaveAttribute(
      'href',
      '/experience#volunteer'
    );
  });

  // WEB-271: talks and videos live on /speaking, so this page has no external links.
  it('has no external links', () => {
    const { container } = render(<ProjectsContent />);
    const external = Array.from(container.querySelectorAll('a')).filter((a) =>
      a.getAttribute('href')?.startsWith('http')
    );
    expect(external).toEqual([]);
  });

  it('gives every picture alt text', () => {
    render(<ProjectsContent />);
    for (const img of screen.getAllByRole('img', { hidden: true })) {
      expect(img).toHaveAttribute('alt', expect.stringMatching(/\S/));
    }
  });

  it('leaves out hidden projects everywhere, and lists one that is un-hidden (WEB-394)', () => {
    expect(isProjectListed('bobbin')).toBe(false);
    expect(isProjectListed('groundhopper')).toBe(false);
    expect(isProjectListed('regicide')).toBe(true);
    // An id that isn't a /projects card isn't hidden.
    expect(isProjectListed('not-a-project')).toBe(true);

    const games = PROJECT_TABS.find((tab) => tab.id === 'games')!;
    const groundhopper = games.projects.find((p) => p.id === 'groundhopper')!;
    const { hidden } = groundhopper;
    try {
      groundhopper.hidden = false;
      expect(isProjectListed('groundhopper')).toBe(true);
      // Static Vite app: linked straight to /bobbin/play so it also works offline.
      games.projects.find((p) => p.id === 'bobbin')!.hidden = false;
      render(<ProjectsContent />);
      fireEvent.click(screen.getByRole('tab', { name: 'Games' }));
      expect(within(panel('Games')).getByRole('link', { name: 'Bobbin' })).toHaveAttribute('href', '/bobbin/play');
      expect(within(panel('Games')).getByRole('link', { name: 'Groundhopper' })).toHaveAttribute(
        'href',
        '/spurs-women/groundhopper'
      );
    } finally {
      groundhopper.hidden = hidden;
      games.projects.find((p) => p.id === 'bobbin')!.hidden = true;
    }
  });
});

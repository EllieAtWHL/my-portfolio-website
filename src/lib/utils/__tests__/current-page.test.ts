import { isCurrentPage } from '../current-page';

describe('isCurrentPage', () => {
  it('matches a link to the page itself', () => {
    expect(isCurrentPage('/about-me', '/about-me', '/')).toBe(true);
  });

  it('matches the pages beneath a link', () => {
    expect(isCurrentPage('/experience/salesforce', '/experience', '/')).toBe(true);
  });

  it('ignores a trailing slash', () => {
    expect(isCurrentPage('/about-me/', '/about-me', '/')).toBe(true);
  });

  it('does not match a page that only shares a prefix', () => {
    expect(isCurrentPage('/projects-archive', '/projects', '/')).toBe(false);
  });

  it('only matches a section home link on the home page itself', () => {
    expect(isCurrentPage('/', '/', '/')).toBe(true);
    expect(isCurrentPage('/about-me', '/', '/')).toBe(false);
    expect(isCurrentPage('/spurs-women', '/spurs-women', '/spurs-women')).toBe(true);
    expect(isCurrentPage('/spurs-women/seasons', '/spurs-women', '/spurs-women')).toBe(false);
  });

  it('matches nothing without a pathname', () => {
    expect(isCurrentPage(null, '/about-me', '/')).toBe(false);
  });
});

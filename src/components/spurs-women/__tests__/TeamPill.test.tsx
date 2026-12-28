import { render, screen } from '@testing-library/react';
import TeamPill from '../TeamPill';

describe('TeamPill', () => {
  it("draws the team's secondary colour on its primary when it reads", () => {
    render(<TeamPill teamName="Tottenham Hotspur" primaryColor="white" secondaryColor="blue-900" />);
    const pill = screen.getByText('Tottenham Hotspur');
    expect(pill).toHaveStyle({ backgroundColor: '#f3f4f6', color: '#1e3a8a' });
  });

  it('switches to white or black text when the secondary is too faint (WEB-69)', () => {
    render(<TeamPill teamName="Lewes" primaryColor="red-600" secondaryColor="black" />);
    expect(screen.getByText('Lewes')).toHaveStyle({ backgroundColor: '#dc2626', color: '#ffffff' });
  });
});

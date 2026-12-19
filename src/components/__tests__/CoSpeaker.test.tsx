import React from 'react';
import { render, screen } from '@testing-library/react';
import { CoSpeaker } from '../CoSpeaker';

jest.mock('@/lib/speaking', () => ({
  CO_SPEAKER_PROFILES: { 'Known Person': 'https://www.linkedin.com/in/known-person/' },
}));

describe('CoSpeaker (WEB-311)', () => {
  it('links a co-speaker with a profile to it, in a new tab', () => {
    render(<CoSpeaker name="Known Person" />);
    const link = screen.getByRole('link', { name: 'Known Person' });
    expect(link).toHaveAttribute('href', 'https://www.linkedin.com/in/known-person/');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('shows a co-speaker without a profile as plain text', () => {
    render(<CoSpeaker name="Someone Else" />);
    expect(screen.getByText('Someone Else')).toBeInTheDocument();
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });
});

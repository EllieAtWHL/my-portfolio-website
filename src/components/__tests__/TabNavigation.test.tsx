import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { TabNavigation } from '../TabNavigation';

const TABS = [
  { id: 'a', label: 'Alpha' },
  { id: 'b', label: 'Beta' },
  { id: 'c', label: 'Gamma' },
] as const;

function Harness({ sharedPanelId }: { sharedPanelId?: string }) {
  const [active, setActive] = useState<'a' | 'b' | 'c'>('a');
  return (
    <TabNavigation
      tabs={TABS}
      activeTab={active}
      onSelect={setActive}
      idPrefix="test"
      label="Test tabs"
      sharedPanelId={sharedPanelId}
    />
  );
}

describe('TabNavigation', () => {
  it('makes only the active tab a Tab stop', () => {
    render(<Harness />);

    expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveAttribute('tabindex', '0');
    expect(screen.getByRole('tab', { name: 'Beta' })).toHaveAttribute('tabindex', '-1');
  });

  it('moves and selects with Arrow keys, wrapping at the ends, and Home/End', () => {
    render(<Harness />);
    const press = (key: string) => fireEvent.keyDown(document.activeElement as Element, { key });
    screen.getByRole('tab', { name: 'Alpha' }).focus();

    press('ArrowLeft');
    expect(screen.getByRole('tab', { name: 'Gamma' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: 'Gamma' })).toHaveFocus();

    press('ArrowRight');
    expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveAttribute('aria-selected', 'true');

    press('End');
    expect(screen.getByRole('tab', { name: 'Gamma' })).toHaveAttribute('aria-selected', 'true');

    press('Home');
    expect(screen.getByRole('tab', { name: 'Alpha' })).toHaveFocus();
  });

  it('points each tab at its own panel, or at one shared panel', () => {
    const { unmount } = render(<Harness />);
    expect(screen.getByRole('tab', { name: 'Beta' })).toHaveAttribute('aria-controls', 'test-panel-b');
    unmount();

    render(<Harness sharedPanelId="one-panel" />);
    expect(screen.getByRole('tab', { name: 'Beta' })).toHaveAttribute('aria-controls', 'one-panel');
  });
});

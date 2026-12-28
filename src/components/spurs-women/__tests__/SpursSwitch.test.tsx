import { fireEvent, render, screen } from '@testing-library/react';
import SpursSwitch from '../SpursSwitch';

describe('SpursSwitch', () => {
  it('is a switch named by its label, showing its state', () => {
    const { rerender } = render(
      <SpursSwitch checked={false} onChange={jest.fn()}>
        Show all teams
      </SpursSwitch>
    );

    const toggle = screen.getByRole('switch', { name: 'Show all teams' });
    expect(toggle).not.toBeChecked();
    expect(toggle).toBeEnabled();

    rerender(
      <SpursSwitch checked onChange={jest.fn()}>
        Show all teams
      </SpursSwitch>
    );
    expect(toggle).toBeChecked();
  });

  it('reports the new state when the switch or its label is clicked', () => {
    const onChange = jest.fn();
    render(
      <SpursSwitch checked={false} onChange={onChange}>
        Show all teams
      </SpursSwitch>
    );

    fireEvent.click(screen.getByRole('switch'));
    fireEvent.click(screen.getByText('Show all teams'));

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenNthCalledWith(1, true);
  });

  it('is disabled without an onChange', () => {
    render(<SpursSwitch checked={false}>Show all teams</SpursSwitch>);

    expect(screen.getByRole('switch', { name: 'Show all teams' })).toBeDisabled();
  });
});

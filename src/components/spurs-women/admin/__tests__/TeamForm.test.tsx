import { render, screen, fireEvent } from '@testing-library/react';
import { TeamForm } from '../TeamForm';

const baseProps = {
  teamForm: { name: 'Newcastle United', short_name: 'Newcastle', primary_color: null, secondary_color: null },
  setTeamForm: jest.fn(),
  isTeamEditMode: false,
  editingTeamId: null,
  loading: false,
  onSubmit: () => {},
  onDelete: () => {},
  onCancel: () => {},
};

describe('TeamForm kit pattern (WEB-378)', () => {
  it('offers every kit pattern and shows plain when none is set', () => {
    render(<TeamForm {...baseProps} />);

    const select = screen.getByLabelText(/Kit Pattern/) as HTMLSelectElement;
    expect(select.value).toBe('plain');
    expect(
      Array.from(select.options)
        .map((option) => option.value)
        .filter(Boolean)
    ).toEqual(['plain', 'stripes', 'hoops', 'halves', 'sleeves', 'sash', 'centre_band', 'centre_stripe', 'chest_band']);
  });

  it("shows the team's pattern and sets the one picked", () => {
    const setTeamForm = jest.fn();
    render(
      <TeamForm {...baseProps} teamForm={{ ...baseProps.teamForm, kit_pattern: 'hoops' }} setTeamForm={setTeamForm} />
    );

    const select = screen.getByLabelText(/Kit Pattern/) as HTMLSelectElement;
    expect(select.value).toBe('hoops');

    fireEvent.change(select, { target: { value: 'stripes' } });
    expect(setTeamForm).toHaveBeenCalledWith({ ...baseProps.teamForm, kit_pattern: 'stripes' });
  });
});

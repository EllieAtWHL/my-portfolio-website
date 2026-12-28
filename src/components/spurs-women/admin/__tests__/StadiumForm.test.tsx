import { useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { StadiumForm } from '../StadiumForm';

const spurs = { id: 1, name: 'Tottenham Hotspur' };

const baseForm = {
  name: 'Tottenham Hotspur Stadium',
  slug: 'tottenham-hotspur-stadium',
  city: null,
  country: null,
  capacity: null,
  opened_date: null,
  address_line_1: null,
  postcode: null,
  latitude: null,
  longitude: null,
  home_team_id: null,
  spurs_women: true,
};

const baseProps = {
  teams: [spurs],
  stadiumForm: baseForm,
  setStadiumForm: () => {},
  isStadiumEditMode: false,
  editingStadiumId: null,
  loading: false,
  onSubmit: () => {},
  onDelete: () => {},
  onCancel: () => {},
};

describe('StadiumForm', () => {
  it('renders the Add title when creating', () => {
    render(<StadiumForm {...baseProps} />);

    expect(screen.getByText('Add New Stadium')).toBeInTheDocument();
  });

  it('renders the Edit title and delete/cancel actions when editing', () => {
    render(<StadiumForm {...baseProps} isStadiumEditMode editingStadiumId="stadium-1" />);

    expect(screen.getByText('Edit Stadium')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Delete' })).toBeInTheDocument();
  });

  it('calls setStadiumForm when the name changes', () => {
    const setStadiumForm = jest.fn();
    render(<StadiumForm {...baseProps} setStadiumForm={setStadiumForm} />);

    fireEvent.change(screen.getByLabelText(/Stadium Name/i), { target: { value: 'New Name' } });

    expect(setStadiumForm).toHaveBeenCalledWith({ ...baseForm, name: 'New Name', slug: 'new-name' });
  });

  it('calls setStadiumForm when capacity changes', () => {
    const setStadiumForm = jest.fn();
    render(<StadiumForm {...baseProps} setStadiumForm={setStadiumForm} />);

    fireEvent.change(screen.getByLabelText(/Capacity/i), { target: { value: '62850' } });

    expect(setStadiumForm).toHaveBeenCalledWith({ ...baseForm, capacity: 62850 });
  });

  it('renders team options and calls setStadiumForm when the home team changes', () => {
    const setStadiumForm = jest.fn();
    render(<StadiumForm {...baseProps} setStadiumForm={setStadiumForm} />);

    fireEvent.change(screen.getByLabelText(/Home Team/i), { target: { value: '1' } });

    expect(setStadiumForm).toHaveBeenCalledWith({ ...baseForm, home_team_id: 1 });
  });

  it('calls setStadiumForm when latitude/longitude change', () => {
    const setStadiumForm = jest.fn();
    render(<StadiumForm {...baseProps} setStadiumForm={setStadiumForm} />);

    fireEvent.change(screen.getByLabelText(/Latitude/i), { target: { value: '51.6' } });
    expect(setStadiumForm).toHaveBeenCalledWith({ ...baseForm, latitude: 51.6 });

    fireEvent.change(screen.getByLabelText(/Longitude/i), { target: { value: '-0.06' } });
    expect(setStadiumForm).toHaveBeenCalledWith({ ...baseForm, longitude: -0.06 });
  });

  it('submits the form', () => {
    const onSubmit = jest.fn((e) => e.preventDefault());
    render(<StadiumForm {...baseProps} onSubmit={onSubmit} />);

    fireEvent.click(screen.getByRole('button', { name: /Create Stadium/i }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('calls onDelete and onCancel', () => {
    const onDelete = jest.fn();
    const onCancel = jest.fn();
    render(
      <StadiumForm
        {...baseProps}
        isStadiumEditMode
        editingStadiumId="stadium-1"
        onDelete={onDelete}
        onCancel={onCancel}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
  it('toggles the Spurs Women ground checkbox (WEB-222)', () => {
    const setStadiumForm = jest.fn();
    render(<StadiumForm {...baseProps} setStadiumForm={setStadiumForm} />);

    const checkbox = screen.getByLabelText(/Spurs Women ground/i);
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);

    expect(setStadiumForm).toHaveBeenCalledWith(expect.objectContaining({ spurs_women: false }));
  });

  describe('slug auto-fill (WEB-371)', () => {
    const emptyForm = { ...baseForm, name: '', slug: '' };

    // Holds the form state the way useStadiumsAdmin does, so typing is followed
    // through several changes.
    function StatefulForm(props: Partial<React.ComponentProps<typeof StadiumForm>>) {
      const [form, setForm] = useState<React.ComponentProps<typeof StadiumForm>['stadiumForm']>(
        props.stadiumForm ?? emptyForm
      );
      return <StadiumForm {...baseProps} {...props} stadiumForm={form} setStadiumForm={setForm} />;
    }

    const typeName = (value: string) => fireEvent.change(screen.getByLabelText(/Stadium Name/i), { target: { value } });
    const typeSlug = (value: string) => fireEvent.change(screen.getByLabelText(/^Slug/i), { target: { value } });
    const slugField = () => screen.getByLabelText(/^Slug/i);

    it('fills the slug from the name while adding a stadium', () => {
      render(<StatefulForm />);

      typeName('Twerton');
      expect(slugField()).toHaveValue('twerton');
      typeName('Twerton Park');
      expect(slugField()).toHaveValue('twerton-park');
      typeName("St Andrew's Stadium");
      expect(slugField()).toHaveValue('st-andrews-stadium');
    });

    it('stops following the name once the slug is edited by hand', () => {
      render(<StatefulForm />);

      typeName('Memorial Stadium');
      typeSlug('memorial-stadium-bristol');
      typeName('The Memorial Stadium');

      expect(slugField()).toHaveValue('memorial-stadium-bristol');
      expect(screen.getByLabelText(/Stadium Name/i)).toHaveValue('The Memorial Stadium');
    });

    it('follows the name again after the slug is cleared', () => {
      render(<StatefulForm />);

      typeName('Memorial Stadium');
      typeSlug('custom');
      typeSlug('');
      typeName('Memorial Ground');

      expect(slugField()).toHaveValue('memorial-ground');
    });

    it('never changes the slug when editing an existing stadium', () => {
      render(<StatefulForm isStadiumEditMode editingStadiumId="stadium-1" stadiumForm={baseForm} />);

      typeName('Tottenham Hotspur Stadium London');
      expect(slugField()).toHaveValue('tottenham-hotspur-stadium');

      typeSlug('');
      typeName('Renamed Ground');
      expect(slugField()).toHaveValue('');
    });

    it('keeps the slug editable', () => {
      render(<StatefulForm />);

      typeSlug('anything-i-like');

      expect(slugField()).toHaveValue('anything-i-like');
    });

    const existing = [
      { id: 'stadium-1', name: 'Tottenham Hotspur Stadium', slug: 'tottenham-hotspur-stadium' },
      { id: 'stadium-2', name: 'Twerton Park', slug: 'twerton-park' },
    ];

    it('says when the slug is already used by another ground', () => {
      render(<StatefulForm stadiums={existing} />);

      typeName('Twerton Park');

      expect(screen.getByText(/Already used by Twerton Park/)).toBeInTheDocument();
      expect(slugField()).toHaveAttribute('aria-describedby', 'stadium-slug-taken');

      typeSlug('twerton-park-bath');
      expect(screen.queryByText(/Already used by/)).not.toBeInTheDocument();
      expect(slugField()).not.toHaveAttribute('aria-describedby');
    });

    it("doesn't flag the stadium being edited as using its own slug", () => {
      render(
        <StatefulForm stadiums={existing} isStadiumEditMode editingStadiumId="stadium-1" stadiumForm={baseForm} />
      );

      expect(screen.queryByText(/Already used by/)).not.toBeInTheDocument();
    });
  });
});

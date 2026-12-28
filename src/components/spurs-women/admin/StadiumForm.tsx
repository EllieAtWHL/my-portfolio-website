import { FormWrapper } from './FormWrapper';
import { FormField, TextInput, NumberInput, SelectInput, CheckboxInput } from './FormField';
import { slugify } from '@/lib/utils/slug';

interface Team {
  id: number;
  name: string;
}

interface ExistingStadium {
  id: string;
  name: string;
  slug: string;
}

interface StadiumFormValues {
  name: string;
  slug: string;
  city: string | null;
  country: string | null;
  capacity: number | null;
  opened_date: string | null;
  address_line_1: string | null;
  postcode: string | null;
  latitude: number | null;
  longitude: number | null;
  home_team_id: number | null;
  spurs_women: boolean;
}

interface StadiumFormProps {
  teams: Team[];
  // Every ground the admin page has loaded, Groundhopper-only ones included,
  // so a slug that's already taken can be flagged before the save fails.
  stadiums?: ExistingStadium[];
  stadiumForm: Partial<StadiumFormValues>;
  setStadiumForm: (form: Partial<StadiumFormValues>) => void;
  isStadiumEditMode: boolean;
  editingStadiumId: string | null;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onDelete: () => void;
  onCancel: () => void;
}

export function StadiumForm({
  teams,
  stadiums = [],
  stadiumForm,
  setStadiumForm,
  isStadiumEditMode,
  editingStadiumId,
  loading,
  onSubmit,
  onDelete,
  onCancel,
}: StadiumFormProps) {
  // Adding a ground, the slug follows the name (WEB-371) while it's empty or
  // still what the old name would give, so editing it by hand stops that and
  // clearing it starts it again. Never in edit mode: a new slug would break
  // existing /spurs-women/stadiums/[stadiumSlug] links.
  const handleNameChange = (name: string | undefined) => {
    const slug = stadiumForm.slug || '';
    const followsName = !isStadiumEditMode && (slug === '' || slug === slugify(stadiumForm.name || ''));
    setStadiumForm({ ...stadiumForm, name, ...(followsName && { slug: slugify(name || '') }) });
  };

  const slugTakenBy = stadiumForm.slug
    ? stadiums.find((stadium) => stadium.slug === stadiumForm.slug && stadium.id !== editingStadiumId)
    : undefined;

  return (
    <FormWrapper
      title="Stadium"
      isEditMode={isStadiumEditMode}
      editingId={editingStadiumId}
      loading={loading}
      onSubmit={onSubmit}
      onDelete={onDelete}
      onCancel={onCancel}
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <FormField label="Stadium Name" required htmlFor="stadium-name">
          <TextInput
            id="stadium-name"
            name="name"
            value={stadiumForm.name || ''}
            onChange={handleNameChange}
            required
          />
        </FormField>
        <FormField label="Slug" required htmlFor="stadium-slug">
          <TextInput
            id="stadium-slug"
            name="slug"
            value={stadiumForm.slug || ''}
            onChange={(value) => setStadiumForm({ ...stadiumForm, slug: value })}
            required
            describedBy={slugTakenBy ? 'stadium-slug-taken' : undefined}
          />
          {slugTakenBy && (
            <p id="stadium-slug-taken" className="mt-1 text-sm text-[var(--spurs-alert)]">
              Already used by {slugTakenBy.name}. Slugs must be unique: try adding the city.
            </p>
          )}
        </FormField>
        <FormField label="City" htmlFor="stadium-city">
          <TextInput
            id="stadium-city"
            name="city"
            value={stadiumForm.city || ''}
            onChange={(value) => setStadiumForm({ ...stadiumForm, city: value })}
          />
        </FormField>
        <FormField label="Country" htmlFor="stadium-country">
          <TextInput
            id="stadium-country"
            name="country"
            value={stadiumForm.country || ''}
            onChange={(value) => setStadiumForm({ ...stadiumForm, country: value })}
          />
        </FormField>
        <FormField label="Capacity" htmlFor="stadium-capacity">
          <NumberInput
            id="stadium-capacity"
            name="capacity"
            value={stadiumForm.capacity}
            onChange={(value) => setStadiumForm({ ...stadiumForm, capacity: value })}
          />
        </FormField>
        <FormField label="Opened Date" htmlFor="stadium-opened">
          <TextInput
            id="stadium-opened"
            name="opened_date"
            type="date"
            value={stadiumForm.opened_date || ''}
            onChange={(value) => setStadiumForm({ ...stadiumForm, opened_date: value })}
          />
        </FormField>
        <FormField label="Address Line 1" htmlFor="stadium-address">
          <TextInput
            id="stadium-address"
            name="address_line_1"
            value={stadiumForm.address_line_1 || ''}
            onChange={(value) => setStadiumForm({ ...stadiumForm, address_line_1: value })}
          />
        </FormField>
        <FormField label="Postcode" htmlFor="stadium-postcode">
          <TextInput
            id="stadium-postcode"
            name="postcode"
            value={stadiumForm.postcode || ''}
            onChange={(value) => setStadiumForm({ ...stadiumForm, postcode: value })}
          />
        </FormField>
        <FormField label="Home Team" htmlFor="stadium-home-team">
          <SelectInput
            id="stadium-home-team"
            name="home_team_id"
            value={stadiumForm.home_team_id?.toString() || ''}
            onChange={(value) => setStadiumForm({ ...stadiumForm, home_team_id: value ? parseInt(value) : null })}
            options={teams.map((team) => ({ value: team.id, label: team.name }))}
            placeholder="Select team"
          />
        </FormField>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <FormField label="Latitude" htmlFor="stadium-latitude">
          <NumberInput
            id="stadium-latitude"
            name="latitude"
            step="any"
            value={stadiumForm.latitude}
            onChange={(value) => setStadiumForm({ ...stadiumForm, latitude: value })}
          />
        </FormField>
        <FormField label="Longitude" htmlFor="stadium-longitude">
          <NumberInput
            id="stadium-longitude"
            name="longitude"
            step="any"
            value={stadiumForm.longitude}
            onChange={(value) => setStadiumForm({ ...stadiumForm, longitude: value })}
          />
        </FormField>
      </div>
      <div className="mt-6">
        <CheckboxInput
          id="stadium-spurs-women"
          name="spurs_women"
          checked={stadiumForm.spurs_women !== false}
          onChange={(checked) => setStadiumForm({ ...stadiumForm, spurs_women: checked })}
          label="Spurs Women ground (shown on the Spurs Women stadium pages, and ticked automatically when a match here is saved; leave it unticked for grounds that are only in Groundhopper)"
        />
      </div>
    </FormWrapper>
  );
}

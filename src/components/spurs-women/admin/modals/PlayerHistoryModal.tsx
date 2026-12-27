import { FormModal } from './FormModal';
import type { PlayerHistory, Team } from '@/types/spurs-women-admin';

interface PlayerHistoryModalProps {
  editingPlayerHistoryId: string | null;
  form: Partial<PlayerHistory>;
  onChange: (form: Partial<PlayerHistory>) => void;
  error: string | null;
  teams: Team[];
  onCancel: () => void;
  onDelete: () => void;
  onSubmit: () => void;
}

export function PlayerHistoryModal({
  editingPlayerHistoryId,
  form,
  onChange,
  error,
  teams,
  onCancel,
  onDelete,
  onSubmit,
}: PlayerHistoryModalProps) {
  const renderTeamOptions = (teamList: Team[]) =>
    teamList.map((team) => (
      <option key={team.id} value={team.id}>
        {team.name}
      </option>
    ));
  const teamOptions = renderTeamOptions(teams);
  // Excludes the currently selected Team - "loaned from itself" is never a
  // meaningful state. The player history service rejects it too (WEB-83);
  // this just keeps it from being offered.
  const loanFromOptions = renderTeamOptions(teams.filter((team) => team.id !== form.team_id));

  return (
    <FormModal
      title={editingPlayerHistoryId ? 'Edit Player History' : 'Add Player History'}
      error={error}
      onCancel={onCancel}
      onDelete={editingPlayerHistoryId ? onDelete : undefined}
      onSubmit={onSubmit}
      submitLabel={editingPlayerHistoryId ? 'Update' : 'Create'}
    >
      <div>
        <label htmlFor="player-history-team" className="block text-sm font-medium text-[var(--spurs-text-soft)] mb-1">
          Team
        </label>
        <select
          id="player-history-team"
          value={form.team_id}
          onChange={(e) => onChange({ ...form, team_id: parseInt(e.target.value) })}
          className="w-full px-3 py-2 bg-[var(--spurs-field-bg)] border border-[var(--spurs-input-border)] rounded-[var(--corner-md)] text-[var(--spurs-input-text)]"
        >
          <option value="">Select a team</option>
          {teamOptions}
        </select>
      </div>
      <div>
        <label
          htmlFor="player-history-loan-from"
          className="block text-sm font-medium text-[var(--spurs-text-soft)] mb-1"
        >
          Loan From
        </label>
        <select
          id="player-history-loan-from"
          value={form.on_loan_from_team_id ?? ''}
          onChange={(e) =>
            onChange({ ...form, on_loan_from_team_id: e.target.value ? parseInt(e.target.value) : null })
          }
          className="w-full px-3 py-2 bg-[var(--spurs-field-bg)] border border-[var(--spurs-input-border)] rounded-[var(--corner-md)] text-[var(--spurs-input-text)]"
        >
          <option value="">Not a loan</option>
          {loanFromOptions}
        </select>
      </div>
      <div>
        <label
          htmlFor="player-history-joined-on"
          className="block text-sm font-medium text-[var(--spurs-text-soft)] mb-1"
        >
          Joined On
        </label>
        <input
          id="player-history-joined-on"
          type="date"
          value={form.joined_on || ''}
          onChange={(e) => onChange({ ...form, joined_on: e.target.value })}
          className="w-full px-3 py-2 bg-[var(--spurs-field-bg)] border border-[var(--spurs-input-border)] rounded-[var(--corner-md)] text-[var(--spurs-input-text)]"
          required
        />
      </div>
      <div>
        <label
          htmlFor="player-history-left-on"
          className="block text-sm font-medium text-[var(--spurs-text-soft)] mb-1"
        >
          Left On
        </label>
        <input
          id="player-history-left-on"
          type="date"
          value={form.left_on || ''}
          onChange={(e) => onChange({ ...form, left_on: e.target.value })}
          className="w-full px-3 py-2 bg-[var(--spurs-field-bg)] border border-[var(--spurs-input-border)] rounded-[var(--corner-md)] text-[var(--spurs-input-text)]"
        />
      </div>
      <div>
        <label
          htmlFor="player-history-squad-number"
          className="block text-sm font-medium text-[var(--spurs-text-soft)] mb-1"
        >
          Squad Number
        </label>
        <input
          id="player-history-squad-number"
          type="number"
          value={form.squad_number || ''}
          onChange={(e) => onChange({ ...form, squad_number: e.target.value ? parseInt(e.target.value) : null })}
          className="w-full px-3 py-2 bg-[var(--spurs-field-bg)] border border-[var(--spurs-input-border)] rounded-[var(--corner-md)] text-[var(--spurs-input-text)]"
        />
      </div>
    </FormModal>
  );
}

import { render, screen, fireEvent } from '@testing-library/react';
import { FormWrapper } from '../FormWrapper';

function renderWrapper(props: Partial<React.ComponentProps<typeof FormWrapper>> = {}) {
  return render(
    <FormWrapper title="Team" isEditMode={false} editingId={null} loading={false} onSubmit={jest.fn()} {...props}>
      <input aria-label="Name" />
    </FormWrapper>
  );
}

describe('FormWrapper', () => {
  it('titles a new form "Add New" and offers Cancel but not Delete (WEB-372)', () => {
    const onCancel = jest.fn();
    renderWrapper({ onCancel, onDelete: jest.fn() });

    expect(screen.getByRole('heading', { name: 'Add New Team' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Create Team' })).toBeInTheDocument();
  });

  it('titles an edit form "Edit" and offers both Delete and Cancel', () => {
    const onDelete = jest.fn();
    renderWrapper({ isEditMode: true, editingId: 7, onDelete, onCancel: jest.fn() });

    expect(screen.getByRole('heading', { name: 'Edit Team' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    expect(onDelete).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Update Team' })).toBeInTheDocument();
  });

  it('shows no header buttons when given neither handler', () => {
    renderWrapper({ isEditMode: true, editingId: 7 });

    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete' })).not.toBeInTheDocument();
  });

  it('shows the in-progress label on the submit button while loading', () => {
    renderWrapper({ loading: true });

    expect(screen.getByRole('button', { name: /Creating/ })).toBeDisabled();
  });
});

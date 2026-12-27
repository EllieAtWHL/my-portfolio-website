import { useId, useState } from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { ModalShell } from '../ModalShell';

function TestModal({
  isOpen,
  onClose = jest.fn(),
  ...props
}: Partial<React.ComponentProps<typeof ModalShell>> & { onClose?: () => void }) {
  const titleId = useId();
  return (
    <ModalShell isOpen={isOpen} onClose={onClose} titleId={titleId} {...props}>
      <h2 id={titleId}>Heading</h2>
      <button>Inside</button>
    </ModalShell>
  );
}

describe('ModalShell', () => {
  // beforeEach, not afterEach: RTL's own cleanup unmounts after ours runs.
  beforeEach(() => {
    document.body.style.overflow = '';
  });

  it('renders a labelled modal dialog, portalled to <body>', () => {
    const { container } = render(<TestModal />);

    const dialog = screen.getByRole('dialog', { name: 'Heading' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    expect(dialog).toHaveClass('modal-content');
    expect(dialog.parentElement).toHaveClass('modal-overlay');
    expect(dialog.parentElement?.parentElement).toBe(document.body);
    expect(container).toBeEmptyDOMElement();
  });

  it('renders nothing and leaves scrolling alone while closed', () => {
    render(<TestModal isOpen={false} />);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.body.style.overflow).toBe('');
  });

  it('locks page scrolling while open and restores it when closed', () => {
    const { rerender } = render(<TestModal isOpen />);
    expect(document.body.style.overflow).toBe('hidden');

    rerender(<TestModal isOpen={false} />);
    expect(document.body.style.overflow).toBe('unset');
  });

  it('closes via the close button, Escape, or a backdrop click - but not a click inside the dialog', () => {
    const onClose = jest.fn();
    render(<TestModal onClose={onClose} closeLabel="Close thing" />);

    fireEvent.click(screen.getByRole('dialog'));
    fireEvent.click(screen.getByText('Inside'));
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Close thing' }));
    fireEvent.keyDown(document, { key: 'Escape' });
    fireEvent.click(screen.getByRole('dialog').parentElement!);
    expect(onClose).toHaveBeenCalledTimes(3);
  });

  it('puts the close button in a header row first, beside the title, by default', () => {
    render(<TestModal title={<span>Title slot</span>} headerClassName="extra-header" className="max-w-md" />);

    const dialog = screen.getByRole('dialog');
    expect(dialog).toHaveClass('modal-content', 'max-w-md');
    const header = dialog.firstElementChild!;
    expect(header).toHaveClass('extra-header');
    expect(header).toHaveTextContent('Title slot');
    expect(header).toContainElement(screen.getByRole('button', { name: 'Close' }));
    expect(screen.getByRole('button', { name: 'Close' })).not.toHaveClass('modal-close');
  });

  it("uses the round corner button for closePlacement 'overlay'", () => {
    render(<TestModal closePlacement="overlay" />);

    const close = screen.getByRole('button', { name: 'Close' });
    expect(close).toHaveClass('modal-close');
    expect(close).toHaveTextContent('×');
    expect(close.parentElement).toBe(screen.getByRole('dialog'));
  });

  it('moves focus into the dialog and returns it to the trigger on close', () => {
    function Wrapper() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button onClick={() => setOpen(true)}>Open</button>
          <TestModal isOpen={open} onClose={() => setOpen(false)} />
        </>
      );
    }

    render(<Wrapper />);
    const trigger = screen.getByText('Open');
    trigger.focus();
    fireEvent.click(trigger);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(trigger).toHaveFocus();
  });
});

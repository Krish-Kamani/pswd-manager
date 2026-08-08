import { useState } from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { Dialog } from '@/components/ui/Dialog';
import { PasswordField } from '@/components/ui/PasswordField';

/**
 * Mirrors the create-vault flow exactly: an inline `onClose` (new identity on
 * every render) plus a controlled `PasswordField` with `autoFocus` that
 * re-renders the parent on each keystroke.
 *
 * Regression coverage:
 * - The dialog's focus effect used to depend on `onClose`, so it re-ran per
 *   keystroke and stole focus from the input.
 * - `PasswordField` did not mark its autofocused input, so the dialog's focus
 *   fallback landed on the header close button instead of the field.
 */
function CreateVaultHarness() {
  const [open, setOpen] = useState(true);
  const [password, setPassword] = useState('');
  return (
    <>
      <button type="button">Page button</button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Create your master password">
        <PasswordField
          name="new-master-password"
          label="Master password"
          autoFocus
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <button type="button" onClick={() => setOpen(false)}>
          Cancel
        </button>
      </Dialog>
    </>
  );
}

/** Dialog that starts closed and can be opened/closed from the page. */
function ToggleHarness() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open trigger
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Dialog">
        <PasswordField name="field" label="Field" autoFocus />
        <button type="button" onClick={() => setOpen(false)}>
          Close
        </button>
      </Dialog>
    </>
  );
}

describe('Dialog focus management', () => {
  it('focuses the autofocused password field on open, not the header close button', async () => {
    render(<CreateVaultHarness />);
    const input = screen.getByLabelText('Master password');
    await waitFor(() => expect(input).toHaveFocus());
  });

  it('keeps focus in the password field while the user types', async () => {
    const user = userEvent.setup();
    render(<CreateVaultHarness />);
    const input = screen.getByLabelText('Master password');
    await waitFor(() => expect(input).toHaveFocus());

    await user.type(input, 'correct-horse-battery');

    expect(input).toHaveValue('correct-horse-battery');
    expect(input).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Close dialog' })).not.toHaveFocus();
  });

  it('restores focus to the previously focused element when closed', async () => {
    const user = userEvent.setup();
    render(<ToggleHarness />);
    const trigger = screen.getByRole('button', { name: 'Open trigger' });
    trigger.focus();
    await user.click(trigger);

    const field = screen.getByLabelText('Field');
    await waitFor(() => expect(field).toHaveFocus());

    await user.click(screen.getByRole('button', { name: 'Close' }));
    expect(trigger).toHaveFocus();
  });
});

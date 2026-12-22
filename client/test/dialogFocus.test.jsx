import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal, Select } from '../src/components/ui';

describe('Dialog keyboard focus', () => {
  it('moves focus inside, wraps Tab/Shift-Tab, and restores the opener', async () => {
    const user = userEvent.setup();
    const opener = document.createElement('button'); document.body.append(opener); opener.focus();
    const view = render(<Modal open onClose={() => {}} title="Edit"><input aria-label="Name" /><button>Save</button></Modal>);
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    await user.tab({ shift: true }); expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus();
    await user.tab(); expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    view.unmount(); expect(opener).toHaveFocus(); opener.remove();
  });
  it('supports arrow navigation in portaled selects and Escape without closing the modal', async () => {
    const close = vi.fn(); const change = vi.fn(); const user = userEvent.setup();
    render(<Modal open onClose={close} title="Pay"><Select aria-label="Method" value="cash" onChange={change}><option value="cash">Cash</option><option value="upi">UPI</option></Select></Modal>);
    screen.getByRole('button', { name: 'Method' }).focus(); await user.keyboard('{ArrowDown}');
    expect(screen.getByRole('option', { name: 'Cash' })).toHaveFocus();
    await user.keyboard('{ArrowDown}'); expect(screen.getByRole('option', { name: 'UPI' })).toHaveFocus();
    await user.keyboard('{Escape}'); expect(close).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Method' })).toHaveFocus();
    await user.keyboard('{Escape}'); expect(close).toHaveBeenCalledTimes(1);
  });
});

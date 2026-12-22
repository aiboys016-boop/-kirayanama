import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Modal, Select } from '../src/components/ui';

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

function mountSelect(rect = { left: 20, right: 300, top: 470, bottom: 510, width: 280, height: 40 }) {
  const change = vi.fn();
  render(<Select value="cash" onChange={change}>
    <option value="cash">Cash</option><option value="upi">UPI</option>
    <option value="card">Card</option><option value="bank">Bank transfer</option>
  </Select>);
  const button = screen.getByRole('button');
  vi.spyOn(button, 'getBoundingClientRect').mockReturnValue(rect);
  return { button, change };
}

describe('Mobile overlay regressions', () => {
  it('opens upwards near the bottom of a small phone instead of clipping the last payment method', async () => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(568);
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(320);
    const { button } = mountSelect();
    await userEvent.click(button);
    const panel = screen.getByRole('listbox');
    expect(panel.style.bottom).toBe('104px');
    expect(panel.style.top).toBe('');
    expect(panel.style.maxHeight).toBe('288px');
  });

  it('opens downward when there is room and clamps its width to the phone viewport', async () => {
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(568);
    vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(320);
    const { button } = mountSelect({ left: -20, right: 380, top: 20, bottom: 60, width: 400, height: 40 });
    await userEvent.click(button);
    const panel = screen.getByRole('listbox');
    expect(panel.style.top).toBe('66px');
    expect(panel.style.left).toBe('8px');
    expect(panel.style.width).toBe('304px');
  });

  it('keeps options open on internal scroll, but closes on background scroll', async () => {
    const { button } = mountSelect();
    await userEvent.click(button);
    fireEvent.scroll(screen.getByRole('listbox'));
    expect(screen.getByRole('listbox')).toBeInTheDocument();
    fireEvent.scroll(window);
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  });

  it('retains selection behavior after adaptive positioning', async () => {
    const { button, change } = mountSelect();
    await userEvent.click(button);
    await userEvent.click(screen.getByRole('option', { name: 'Bank transfer' }));
    expect(change).toHaveBeenCalledWith({ target: { value: 'bank' } });
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
  });

  it('keeps a separate scroll body and a non-shrinking close button for long forms', async () => {
    const close = vi.fn();
    render(<Modal open onClose={close} title="A long tenant name and payment form">
      <input aria-label="Amount" /><button>Confirm payment</button>
    </Modal>);
    const dialog = screen.getByRole('dialog');
    const body = dialog.querySelector('[data-modal-body]');
    expect(body).toContainElement(screen.getByRole('textbox', { name: 'Amount' }));
    expect(body).not.toContainElement(screen.getByRole('button', { name: 'Close' }));
    expect(body).toHaveClass('overflow-y-auto', 'min-h-0');
    expect(dialog).toHaveClass('max-h-[90dvh]', 'overflow-hidden');
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(close).toHaveBeenCalledTimes(1);
  });
});

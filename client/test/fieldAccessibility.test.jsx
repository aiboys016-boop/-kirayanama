import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { Field, Input, PasswordInput, Select, Textarea } from '../src/components/ui';

describe('Field accessible associations', () => {
  it('names its input and associates validation text', () => {
    render(<Field label="Monthly amount" error="Enter a positive amount"><Input /></Field>);
    const input = screen.getByRole('textbox', { name: 'Monthly amount' });
    expect(input).toHaveAccessibleDescription('Enter a positive amount');
    expect(input).toHaveAttribute('aria-invalid', 'true');
  });
  it('preserves explicit ids and existing descriptions', () => {
    render(<><p id="extra">Rupees</p><Field label="Amount" hint="Your agreed rent"><Input id="agreed" aria-describedby="extra" /></Field></>);
    expect(screen.getByLabelText('Amount')).toHaveAttribute('id', 'agreed');
    expect(screen.getByLabelText('Amount')).toHaveAccessibleDescription('Rupees Your agreed rent');
  });
  it('names custom Select triggers as well as selected value', () => {
    render(<Field label="Payment method"><Select value="cash"><option value="cash">Cash</option></Select></Field>);
    expect(screen.getByRole('button', { name: 'Payment method' })).toBeInTheDocument();
  });
  it('names password and textarea controls', () => {
    render(<><Field label="Password"><PasswordInput /></Field><Field label="Notes"><Textarea /></Field></>);
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
    expect(screen.getByRole('textbox', { name: 'Notes' })).toBeInTheDocument();
  });
});

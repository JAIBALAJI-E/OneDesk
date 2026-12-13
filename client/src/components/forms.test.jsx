import { useState } from 'react';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import ExpenseForm from '../pages/expenses/ExpenseForm';
import { ItemForm } from '../pages/portfolio/PortfolioForms';
import Modal from './Modal';

const group = {
  _id: 'g1',
  name: 'Goa trip',
  members: [
    { _id: 'me', name: 'Aarav', isMe: true },
    { _id: 'r', name: 'Rahul' },
    { _id: 'p', name: 'Priya' },
  ],
};

describe('<ExpenseForm />', () => {
  it('shows a live equal-split preview and sends integer paise', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ExpenseForm group={group} onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.type(screen.getByLabelText(/Description/), 'Dinner');
    await userEvent.type(screen.getByLabelText(/Amount/), '10');

    // ₹10 between 3 people -> 3.34 / 3.33 / 3.33 (extra paisa to the first person)
    const list = screen.getByRole('list');
    expect(within(list).getByText('₹3.34')).toBeInTheDocument();
    expect(within(list).getAllByText('₹3.33')).toHaveLength(2);

    await userEvent.click(screen.getByLabelText('Priya'));
    expect(within(list).getAllByText('₹5.00')).toHaveLength(2);

    await userEvent.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ description: 'Dinner', amount: 1000, paidBy: 'me', splitType: 'equal', participants: ['me', 'r'] })
    );
  });

  it('exact split: tracks what is left to assign and blocks a mismatch', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ExpenseForm group={group} onSubmit={onSubmit} onCancel={() => {}} />);

    await userEvent.type(screen.getByLabelText(/Description/), 'Hotel');
    await userEvent.type(screen.getByLabelText(/Amount/), '900');
    await userEvent.click(screen.getByRole('tab', { name: 'Exact amounts' }));
    await userEvent.type(screen.getByLabelText('Aarav (you)'), '400');

    expect(screen.getByText('Left to assign')).toBeInTheDocument();
    expect(screen.getByText('₹500.00')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(screen.getByText('Shares must add up to the total')).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText('Rahul'), '500.00');
    expect(screen.getByText('Adds up')).toBeInTheDocument();
    await userEvent.click(screen.getByRole('button', { name: 'Add expense' }));
    expect(onSubmit.mock.calls[0][0].shares).toEqual([
      { member: 'me', amount: 40000 },
      { member: 'r', amount: 50000 },
      { member: 'p', amount: 0 },
    ]);
  });

  it('maps server field errors onto the form and focuses the first one', async () => {
    const onSubmit = vi.fn().mockRejectedValue({
      response: { status: 400, data: { message: 'Validation failed', errors: [{ field: 'description', message: 'Description is required' }] } },
    });
    render(<ExpenseForm group={group} onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText(/Description/), 'x');
    await userEvent.type(screen.getByLabelText(/Amount/), '5');
    await userEvent.click(screen.getByRole('button', { name: 'Add expense' }));

    expect(await screen.findByText('Validation failed')).toBeInTheDocument();
    expect(screen.getByText('Description is required')).toBeInTheDocument();
    expect(screen.getByLabelText(/Description/)).toHaveFocus();
  });
});

describe('<ItemForm />', () => {
  it('uses section-specific labels and converts months, lists and the "ongoing" flag', async () => {
    const onSubmit = vi.fn().mockResolvedValue();
    render(<ItemForm type="project" onSubmit={onSubmit} onCancel={() => {}} />);

    expect(screen.getByLabelText(/Project name/)).toBeInTheDocument();
    expect(screen.getByLabelText('Tech stack')).toBeInTheDocument();

    await userEvent.type(screen.getByLabelText(/Project name/), 'OneDesk');
    await userEvent.type(screen.getByLabelText('Start (month)'), '2026-12');
    await userEvent.click(screen.getByLabelText(/Ongoing/));
    expect(screen.getByLabelText('End (month)')).toBeDisabled();
    await userEvent.type(screen.getByLabelText('Resume bullet points'), 'Built X{enter}{enter}Shipped Y');
    await userEvent.type(screen.getByLabelText('Tech stack'), 'React, Node.js,');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));

    expect(onSubmit).toHaveBeenCalledWith(
      expect.objectContaining({ type: 'project', title: 'OneDesk', startDate: '2026-12-01', endDate: null, current: true, bullets: ['Built X', 'Shipped Y'], tags: ['React', 'Node.js'] })
    );
  });

  it('rejects a link without https://', async () => {
    const onSubmit = vi.fn();
    render(<ItemForm type="project" onSubmit={onSubmit} onCancel={() => {}} />);
    await userEvent.type(screen.getByLabelText(/Project name/), 'X');
    await userEvent.type(screen.getByLabelText('Repository link'), 'github.com/me/x');
    await userEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByText(/full link/)).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();
  });
});

describe('<Modal />', () => {
  // Regression: an inline onClose prop used to re-run the mount effect on every
  // parent render and pull focus back to the first field while typing.
  it('keeps focus where the user is typing when the parent re-renders', async () => {
    function Harness() {
      const [value, setValue] = useState('');
      return (
        <Modal title="Add" onClose={() => {}}>
          <input aria-label="first" />
          <input aria-label="second" value={value} onChange={(e) => setValue(e.target.value)} />
        </Modal>
      );
    }
    render(<Harness />);
    const second = screen.getByLabelText('second');
    await userEvent.click(second);
    await userEvent.type(second, 'abc');
    expect(second).toHaveValue('abc');
    expect(second).toHaveFocus();
  });

  it('closes on Escape', async () => {
    const onClose = vi.fn();
    render(<Modal title="T" onClose={onClose}><input aria-label="x" /></Modal>);
    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalled();
  });
});

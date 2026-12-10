import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ItemRecord } from '../types/item';

const { mockCreateItemReport } = vi.hoisted(() => ({
  mockCreateItemReport: vi.fn(),
}));

vi.mock('../lib/items', () => ({
  createItemReport: mockCreateItemReport,
}));

import { ItemReportForm } from './ItemReportForm';

function makeSavedItem(overrides: Partial<ItemRecord> = {}): ItemRecord {
  return {
    id: 'item-1',
    user_id: 'user-1',
    item_name: 'Blue Backpack',
    category: 'Bags & Backpacks',
    description: 'Navy backpack with silver zipper and bottle pocket',
    image_url: null,
    location: 'Main Library 2F',
    report_date: '2026-12-10',
    item_type: 'lost',
    status: 'open',
    created_at: '2026-12-10T10:00:00Z',
    ...overrides,
  };
}

describe('ItemReportForm', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders lost and found variants with appropriate labels and copy', () => {
    const { rerender } = render(<ItemReportForm itemType="lost" />);

    expect(screen.getByText('Lost Item Report')).toBeInTheDocument();
    expect(screen.getByText('Report a Lost Item')).toBeInTheDocument();
    expect(screen.getByLabelText(/Last seen location/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Date lost/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Submit Lost Item Report' }),
    ).toBeInTheDocument();

    rerender(<ItemReportForm itemType="found" />);

    expect(screen.getByText('Found Item Report')).toBeInTheDocument();
    expect(screen.getByText('Report a Found Item')).toBeInTheDocument();
    expect(screen.getByLabelText(/Found location/)).toBeInTheDocument();
    expect(screen.getByLabelText(/Date found/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Submit Found Item Report' }),
    ).toBeInTheDocument();
  });

  it('validates all required fields and clears field errors as inputs change', async () => {
    const user = userEvent.setup();
    render(<ItemReportForm itemType="lost" />);

    const dateInput = screen.getByLabelText(/Date lost/);
    fireEvent.change(dateInput, { target: { value: '' } });

    await user.click(
      screen.getByRole('button', { name: 'Submit Lost Item Report' }),
    );

    expect(screen.getByText('Item name is required.')).toBeInTheDocument();
    expect(screen.getByText('Please select a category.')).toBeInTheDocument();
    expect(
      screen.getByText('Campus location is required.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Date is required.')).toBeInTheDocument();
    expect(
      screen.getByText('Please provide a brief description of the item.'),
    ).toBeInTheDocument();
    expect(mockCreateItemReport).not.toHaveBeenCalled();

    await user.type(screen.getByLabelText(/Item name/), 'Blue Backpack');
    expect(
      screen.queryByText('Item name is required.'),
    ).not.toBeInTheDocument();
  });

  it('enforces max lengths, minimum description length, and rejects future dates', async () => {
    const user = userEvent.setup();
    render(<ItemReportForm itemType="found" />);

    fireEvent.change(screen.getByLabelText(/Item name/), {
      target: { value: 'A'.repeat(121) },
    });
    await user.selectOptions(
      screen.getByLabelText(/Category/),
      'Bags & Backpacks',
    );
    fireEvent.change(screen.getByLabelText(/Found location/), {
      target: { value: 'B'.repeat(161) },
    });
    fireEvent.change(screen.getByLabelText(/Date found/), {
      target: { value: '2099-01-01' },
    });
    await user.type(screen.getByLabelText(/Item description/), 'Too short');

    await user.click(
      screen.getByRole('button', { name: 'Submit Found Item Report' }),
    );

    expect(
      screen.getByText('Item name must be 120 characters or fewer.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Location must be 160 characters or fewer.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Date cannot be in the future.'),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        'Please enter at least 10 characters so others can identify the item.',
      ),
    ).toBeInTheDocument();
    expect(mockCreateItemReport).not.toHaveBeenCalled();
  });

  it('submits valid data, resets form fields, shows success status, and calls onSuccess', async () => {
    const user = userEvent.setup();
    const onSuccess = vi.fn();
    const saved = makeSavedItem({ item_type: 'found', status: 'open' });
    mockCreateItemReport.mockResolvedValue({ data: saved, error: null });

    render(<ItemReportForm itemType="found" onSuccess={onSuccess} />);

    const nameInput = screen.getByLabelText(/Item name/);
    const categorySelect = screen.getByLabelText(/Category/);
    const locationInput = screen.getByLabelText(/Found location/);
    const dateInput = screen.getByLabelText(/Date found/);
    const descriptionInput = screen.getByLabelText(/Item description/);

    await user.type(nameInput, 'Blue Backpack');
    await user.selectOptions(categorySelect, 'Bags & Backpacks');
    await user.type(locationInput, 'Main Library 2F');
    fireEvent.change(dateInput, { target: { value: '2026-12-09' } });
    await user.type(
      descriptionInput,
      'Navy backpack with silver zipper and bottle pocket',
    );

    await user.click(
      screen.getByRole('button', { name: 'Submit Found Item Report' }),
    );

    expect(mockCreateItemReport).toHaveBeenCalledWith({
      itemName: 'Blue Backpack',
      category: 'Bags & Backpacks',
      description: 'Navy backpack with silver zipper and bottle pocket',
      location: 'Main Library 2F',
      reportDate: '2026-12-09',
      itemType: 'found',
    });

    expect(screen.getByRole('status')).toHaveTextContent(
      'Found item report submitted!',
    );
    expect(screen.getByRole('status')).toHaveTextContent('Blue Backpack');
    expect(screen.getByRole('status')).toHaveTextContent('open');
    expect(onSuccess).toHaveBeenCalledWith(saved);

    expect(nameInput).toHaveValue('');
    expect(categorySelect).toHaveValue('');
    expect(locationInput).toHaveValue('');
    expect(descriptionInput).toHaveValue('');
  });

  it('displays service errors and preserves entered values', async () => {
    const user = userEvent.setup();
    mockCreateItemReport.mockResolvedValue({
      data: null,
      error: 'Your session has expired. Please sign in again to submit a report.',
    });

    render(<ItemReportForm itemType="lost" />);

    const nameInput = screen.getByLabelText(/Item name/);
    await user.type(nameInput, 'Silver Keys');
    await user.selectOptions(
      screen.getByLabelText(/Category/),
      'Keys & Access Cards',
    );
    await user.type(screen.getByLabelText(/Last seen location/), 'North Quad');
    await user.type(
      screen.getByLabelText(/Item description/),
      'Keychain with brass dorm key',
    );

    await user.click(
      screen.getByRole('button', { name: 'Submit Lost Item Report' }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'Your session has expired. Please sign in again to submit a report.',
    );
    expect(nameInput).toHaveValue('Silver Keys');
  });

  it('displays unexpected error alert when createItemReport rejects', async () => {
    const user = userEvent.setup();
    mockCreateItemReport.mockRejectedValue(new Error('Network failure'));

    render(<ItemReportForm itemType="lost" />);

    await user.type(screen.getByLabelText(/Item name/), 'Silver Keys');
    await user.selectOptions(
      screen.getByLabelText(/Category/),
      'Keys & Access Cards',
    );
    await user.type(screen.getByLabelText(/Last seen location/), 'North Quad');
    await user.type(
      screen.getByLabelText(/Item description/),
      'Keychain with brass dorm key',
    );

    await user.click(
      screen.getByRole('button', { name: 'Submit Lost Item Report' }),
    );

    expect(screen.getByRole('alert')).toHaveTextContent(
      'An unexpected error occurred while saving your report. Please try again.',
    );
  });

  it('disables form controls during submission and triggers onCancel', async () => {
    const user = userEvent.setup();
    const onCancel = vi.fn();
    let resolveSubmit!: (value: unknown) => void;
    mockCreateItemReport.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveSubmit = resolve;
        }),
    );

    render(<ItemReportForm itemType="lost" onCancel={onCancel} />);

    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    await user.click(screen.getByRole('button', { name: 'Close report form' }));
    expect(onCancel).toHaveBeenCalledTimes(2);

    await user.type(screen.getByLabelText(/Item name/), 'Blue Backpack');
    await user.selectOptions(
      screen.getByLabelText(/Category/),
      'Bags & Backpacks',
    );
    await user.type(
      screen.getByLabelText(/Last seen location/),
      'Main Library',
    );
    await user.type(
      screen.getByLabelText(/Item description/),
      'Navy backpack with side pocket',
    );

    await user.click(
      screen.getByRole('button', { name: 'Submit Lost Item Report' }),
    );

    expect(
      screen.getByRole('button', { name: 'Submitting lost report...' }),
    ).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeDisabled();
    expect(screen.getByLabelText(/Item name/)).toBeDisabled();

    resolveSubmit({ data: makeSavedItem(), error: null });

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Submit Lost Item Report' }),
      ).not.toBeDisabled();
    });
  });
});

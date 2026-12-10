import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { VerificationAnswers } from '../types/claim';
import {
  ClaimStatusBadge,
  VerificationAnswersView,
  formatSubmittedDate,
} from './ClaimDetailsShared';

describe('ClaimDetailsShared', () => {
  it('formats ISO submission dates and returns invalid date strings unchanged', () => {
    expect(formatSubmittedDate('not-a-valid-date')).toBe('not-a-valid-date');
    expect(formatSubmittedDate('2026-12-10T10:00:00Z')).toMatch(/Dec/);
  });

  it('renders ClaimStatusBadge for all status values', () => {
    const { rerender } = render(<ClaimStatusBadge status="pending" />);
    expect(screen.getByText('Pending')).toBeInTheDocument();

    rerender(<ClaimStatusBadge status="approved" />);
    expect(screen.getByText('Approved')).toBeInTheDocument();

    rerender(<ClaimStatusBadge status="rejected" />);
    expect(screen.getByText('Rejected')).toBeInTheDocument();
  });

  it('renders string, array, structured object, empty object, and nullish verification answers safely', () => {
    const { rerender } = render(
      <VerificationAnswersView
        answers={'Brass keychain attached' as unknown as VerificationAnswers}
      />,
    );
    expect(screen.getByText('Brass keychain attached')).toBeInTheDocument();

    rerender(
      <VerificationAnswersView
        answers={['Detail one', 'Detail two'] as unknown as VerificationAnswers}
      />,
    );
    expect(screen.getByText('Detail one')).toBeInTheDocument();
    expect(screen.getByText('Detail two')).toBeInTheDocument();

    rerender(
      <VerificationAnswersView
        answers={
          {
            identifying_features: 'Silver zip pull',
            custom_tag_field: { code: 42 },
            blank_field: '   ',
          } as unknown as VerificationAnswers
        }
      />,
    );
    expect(screen.getByText('Unique identifying features')).toBeInTheDocument();
    expect(screen.getByText('Silver zip pull')).toBeInTheDocument();
    expect(screen.getByText('custom tag field')).toBeInTheDocument();
    expect(screen.getByText('{"code":42}')).toBeInTheDocument();
    expect(screen.queryByText('blank field')).not.toBeInTheDocument();

    rerender(
      <VerificationAnswersView
        answers={{ identifying_features: '   ' } as VerificationAnswers}
      />,
    );
    expect(screen.getByText('No verification details.')).toBeInTheDocument();

    rerender(
      <VerificationAnswersView answers={null as unknown as VerificationAnswers} />,
    );
    expect(screen.getByText('No verification details.')).toBeInTheDocument();
  });
});

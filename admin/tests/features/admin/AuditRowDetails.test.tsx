import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { auditRow } from './adminFixture';
import { AuditRowDetails } from '@/features/admin/AuditRowDetails';
import { actionLabel, isKnownAction } from '@/features/admin/adminFormat';

describe('audit action names', () => {
  it('names the account and authenticator actions in both languages', () => {
    for (const action of ['account.two_factor_enable', 'account.authenticator_enable', 'account.recovery_code_login', 'user.grant_badge', 'system.backup_download']) {
      expect(isKnownAction(action)).toBe(true);
      expect(actionLabel(action, 'pt-BR')).not.toBe(action);
      expect(actionLabel(action, 'en-US')).not.toBe(action);
    }
    expect(actionLabel('account.authenticator_enable', 'en-US')).toBe('Authenticator app turned on');
    expect(actionLabel('custom.thing', 'pt-BR')).toBe('custom.thing');
  });

  it('marks only a code the catalog does not know, apart from the code', () => {
    const known = render(<AuditRowDetails row={auditRow({ action: 'account.two_factor_enable' })} />);
    expect(screen.getByText('account.two_factor_enable')).toBeInTheDocument();
    expect(screen.queryByText(/código desconhecido/)).not.toBeInTheDocument();
    known.unmount();

    render(<AuditRowDetails row={auditRow({ action: 'custom.thing' })} />);
    expect(screen.getByText('custom.thing')).toBeInTheDocument();
    expect(screen.getByText('(código desconhecido)')).toBeInTheDocument();
  });
});

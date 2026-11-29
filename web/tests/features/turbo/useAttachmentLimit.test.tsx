import { describe, expect, it } from 'vitest';
import { screen } from '@testing-library/react';
import { renderWithRoom } from '@tests/fixtures/roomContextFixture';
import { useAttachmentLimit } from '@/features/turbo/useAttachmentLimit';

function Probe() {
  const { maxBytes, turboBytes } = useAttachmentLimit();
  return <output>{`${maxBytes}/${turboBytes ?? '-'}`}</output>;
}

describe('useAttachmentLimit', () => {
  it('without Turbo, the free limit and what Turbo would allow', () => {
    renderWithRoom(<Probe />, { maxAttachmentBytes: 10, attachmentLimits: { free: 10, turbo: 100 }, turboUntil: null });
    expect(screen.getByRole('status')).toHaveTextContent('10/100');
  });

  it('with Turbo, Turbo\'s limit and nothing to offer', () => {
    renderWithRoom(<Probe />, { maxAttachmentBytes: 100, attachmentLimits: { free: 10, turbo: 100 }, turboUntil: '2099-01-01T00:00:00.000Z' });
    expect(screen.getByRole('status')).toHaveTextContent('100/-');
  });

  it('a server from before Turbo keeps its one limit', () => {
    renderWithRoom(<Probe />, { maxAttachmentBytes: 512, attachmentLimits: null, turboUntil: null });
    expect(screen.getByRole('status')).toHaveTextContent('512/-');
  });
});

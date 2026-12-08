import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router';
import { RequestsRedirect } from '@/features/friends/RequestsRedirect';

function Where() {
  const location = useLocation();
  return <p data-testid="where">{`${location.pathname}${location.search}${location.hash}`}</p>;
}

function at(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/requests" element={<RequestsRedirect />} />
        <Route path="*" element={<Where />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('RequestsRedirect (old links)', () => {
  it('sends /requests to the received requests', () => {
    at('/requests');
    expect(screen.getByTestId('where')).toHaveTextContent('/friends?tab=pending#received');
  });

  it('sends /requests?tab=invitations to the invitations', () => {
    at('/requests?tab=invitations');
    expect(screen.getByTestId('where')).toHaveTextContent('/friends?tab=pending#invitations');
  });

  it('sends a trailing slash and an unknown tab to the received requests', () => {
    at('/requests/?tab=other');
    expect(screen.getByTestId('where')).toHaveTextContent('/friends?tab=pending#received');
  });
});

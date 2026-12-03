import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthProvider } from './AuthContext.jsx';
import { useAuth } from './useAuth.js';
import ProtectedRoute from '../components/ProtectedRoute.jsx';

function AuthProbe() {
  const { token, login, logout } = useAuth();
  return (
    <div>
      <span data-testid="token">{token ?? 'none'}</span>
      <button onClick={() => login('new-token')}>login</button>
      <button onClick={logout}>logout</button>
    </div>
  );
}

function renderAt(path) {
  return render(
    <AuthProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/login" element={<p>login page</p>} />
          <Route element={<ProtectedRoute />}>
            <Route path="/dashboard" element={<p>secret dashboard</p>} />
          </Route>
        </Routes>
      </MemoryRouter>
    </AuthProvider>
  );
}

describe('AuthProvider', () => {
  it('login stores the token and logout removes it', async () => {
    render(
      <AuthProvider>
        <AuthProbe />
      </AuthProvider>
    );
    expect(screen.getByTestId('token')).toHaveTextContent('none');

    await userEvent.click(screen.getByText('login'));
    expect(screen.getByTestId('token')).toHaveTextContent('new-token');
    expect(localStorage.getItem('token')).toBe('new-token');

    await userEvent.click(screen.getByText('logout'));
    expect(screen.getByTestId('token')).toHaveTextContent('none');
    expect(localStorage.getItem('token')).toBeNull();
  });

  it('useAuth outside the provider throws a clear error', () => {
    const spy = console.error;
    console.error = () => {};
    try {
      expect(() => render(<AuthProbe />)).toThrow(/inside <AuthProvider>/);
    } finally {
      console.error = spy;
    }
  });
});

describe('ProtectedRoute', () => {
  it('redirects to /login without a token', () => {
    renderAt('/dashboard');
    expect(screen.getByText('login page')).toBeInTheDocument();
    expect(screen.queryByText('secret dashboard')).not.toBeInTheDocument();
  });

  it('keeps a logged-in user on the page after a refresh (token already in storage)', () => {
    localStorage.setItem('token', 'saved-token');
    renderAt('/dashboard');
    expect(screen.getByText('secret dashboard')).toBeInTheDocument();
  });
});

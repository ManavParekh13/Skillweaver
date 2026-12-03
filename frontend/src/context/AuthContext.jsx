// frontend/src/context/AuthContext.jsx
import React, { useCallback, useMemo, useState } from 'react';
import { AuthContext, TOKEN_KEY } from './auth-context.js';

// Read the saved token synchronously on the first render. Reading it later in a useEffect left
// `token` null for one render, so ProtectedRoute redirected logged-in users to /login on refresh.
function readStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(readStoredToken);

  const login = useCallback((newToken) => {
    localStorage.setItem(TOKEN_KEY, newToken);
    setToken(newToken);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setToken(null);
  }, []);

  const value = useMemo(() => ({ token, login, logout }), [token, login, logout]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

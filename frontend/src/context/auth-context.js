// frontend/src/context/auth-context.js
// The context object lives in its own (non-component) module so AuthContext.jsx can export only
// a component, which React Fast Refresh needs.
import { createContext } from 'react';

export const AuthContext = createContext(null);

export const TOKEN_KEY = 'token';

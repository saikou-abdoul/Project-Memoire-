import { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { setOnUnauthorized } from '../api';

const AuthContext = createContext(null);


// 🔍 IDENTIFIANT UNIQUE DE CETTE INSTANCE
if (typeof window !== 'undefined') {
  window.__AUTH_CTX__ = AuthContext;
  console.log('🏗️ [AuthContext.jsx] contexte créé →', AuthContext._currentValue ?? 'null');
}
function readSession() {
  return {
    token: localStorage.getItem('token'),
    user:  JSON.parse(localStorage.getItem('user') || 'null'),
    role:  localStorage.getItem('role'),
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(readSession);
  console.log('🔵 AuthProvider MONTE');
  const login = useCallback((token, user, role) => {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
    localStorage.setItem('role', role);
    setSession({ token, user, role });
  }, []);

  const logout = useCallback(() => {
    // On ne retire que la session : un localStorage.clear() effaçait aussi
    // des préférences sans rapport, comme le thème (voir BoutonTheme), qui
    // retombait alors sur la préférence système au prochain chargement.
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    localStorage.removeItem('role');
    setSession({ token: null, user: null, role: null });
  }, []);

  // Met à jour l'utilisateur en session (ex: après resync wallet)
  const updateUser = useCallback((partial) => {
    setSession((s) => {
      const merged = { ...(s.user || {}), ...partial };
      localStorage.setItem('user', JSON.stringify(merged));
      return { ...s, user: merged };
    });
  }, []);

  // Branche la déconnexion auto sur les 401 de l'API
  useEffect(() => {
    setOnUnauthorized(() => logout());
  }, [logout]);

  return (
    <AuthContext.Provider value={{ ...session, login, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth doit être utilisé dans AuthProvider');
  return ctx;
}

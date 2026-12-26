
// src/contexts/AuthContext.jsx
import React, { createContext, useContext, useState, useEffect } from "react";
import { authAPI } from '../services/api';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    const stored = localStorage.getItem("user");
    return stored ? JSON.parse(stored) : null;
  });
  const [loggingOut, setLoggingOut] = useState(false);
  const [kickedOut, setKickedOut] = useState(false);

  const logout = async () => {
    try {
      setLoggingOut(true);
      await authAPI.logout();
    } catch (error) {
      // Continue with frontend logout even if backend fails
    } finally {
      localStorage.removeItem("token");
      localStorage.removeItem("user");
      setUser(null);
      setLoggingOut(false);
      window.location.href = "/login";
    }
  };

  const dismissKickedOut = () => {
    setKickedOut(false);
    localStorage.removeItem("token");
    localStorage.removeItem("user");
    setUser(null);
    window.location.href = "/login";
  };

  // Listen for session-kicked events from the API interceptor
  useEffect(() => {
    const handler = () => setKickedOut(true);
    window.addEventListener('session-kicked', handler);
    return () => window.removeEventListener('session-kicked', handler);
  }, []);

  useEffect(() => {
    const stored = localStorage.getItem("user");
    if (stored) setUser(JSON.parse(stored));
  }, []);

  useEffect(() => {
    const t = localStorage.getItem("token");
    if (!t) return;
    let cancelled = false;
    authAPI
      .getMe()
      .then((res) => {
        if (cancelled) return;
        const storedRaw = localStorage.getItem("user");
        const stored = storedRaw ? JSON.parse(storedRaw) : {};
        const merged = { ...stored, ...res.data };
        localStorage.setItem("user", JSON.stringify(merged));
        setUser(merged);
      })
      .catch(() => {});
    return () => { cancelled = true; };
  }, []);

  return (
    <AuthContext.Provider value={{ user, setUser, logout, loggingOut, kickedOut, dismissKickedOut }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => useContext(AuthContext);
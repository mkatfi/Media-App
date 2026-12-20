import { createContext, useCallback, useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { authApi } from "../api";
import { SESSION_EXPIRED_EVENT } from "../axios";

export const AuthContext = createContext(null);

const ME_KEY = ["me"];

// The server is the only source of truth for who is logged in: the cookie is checked by GET /auth/me
// on every page load. Nothing about the user is trusted from localStorage.
export const AuthContextProvider = ({ children }) => {
  const queryClient = useQueryClient();

  const { data, isLoading } = useQuery(
    ME_KEY,
    () =>
      authApi.me().catch((err) => {
        if (err.response?.status === 401) return null; // logged out is a normal state, not an error
        throw err;
      }),
    { retry: false, staleTime: Infinity, refetchOnWindowFocus: false }
  );

  const currentUser = data ?? null;

  // Remove every cached query so one user's data never shows for the next user.
  const clearSessionData = useCallback(() => {
    queryClient.setQueryData(ME_KEY, null);
    queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
  }, [queryClient]);

  const login = useCallback(
    async (credentials) => {
      const user = await authApi.login(credentials);
      queryClient.removeQueries({ predicate: (q) => q.queryKey[0] !== "me" });
      queryClient.setQueryData(ME_KEY, user);
      return user;
    },
    [queryClient]
  );

  const logout = useCallback(async () => {
    try {
      await authApi.logout();
    } catch (err) {
      console.error("Logout request failed; clearing local session anyway.", err);
    } finally {
      clearSessionData();
    }
  }, [clearSessionData]);

  const updateCurrentUser = useCallback(
    (fields) => queryClient.setQueryData(ME_KEY, (prev) => ({ ...prev, ...fields })),
    [queryClient]
  );

  // Any protected request that returns 401 ends the session everywhere.
  useEffect(() => {
    window.addEventListener(SESSION_EXPIRED_EVENT, clearSessionData);
    return () => window.removeEventListener(SESSION_EXPIRED_EVENT, clearSessionData);
  }, [clearSessionData]);

  const value = useMemo(
    () => ({ currentUser, isLoading, login, logout, updateCurrentUser }),
    [currentUser, isLoading, login, logout, updateCurrentUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

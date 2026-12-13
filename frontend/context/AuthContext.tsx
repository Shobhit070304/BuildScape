"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { api, AuthUser } from "@/lib/api";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  savedProjects: string[];
  showWelcomeBurst: boolean;
  dismissWelcomeBurst: () => void;
  login: (credential: string) => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  deleteAccount: (confirmation: string) => Promise<void>;
  updateUsername: (username: string) => Promise<void>;
  toggleSaveProject: (slug: string) => Promise<boolean>;
  updateProfile: (data: {
    name?: string;
    bio?: string;
    location?: string;
    githubUrl?: string;
    twitterUrl?: string;
    portfolioUrl?: string;
    linkedinUrl?: string;
    skills?: string[];
    emailNotifications?: boolean;
  }) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  isLoading: true,
  savedProjects: [],
  showWelcomeBurst: false,
  dismissWelcomeBurst: () => {},
  login: async () => {},
  logout: async () => {},
  logoutAll: async () => {},
  deleteAccount: async () => {},
  updateUsername: async () => {},
  toggleSaveProject: async () => false,
  updateProfile: async () => {},
});

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showWelcomeBurst, setShowWelcomeBurst] = useState(false);

  const dismissWelcomeBurst = useCallback(() => {
    setShowWelcomeBurst(false);
  }, []);

  const savedProjects = user?.savedProjects ?? [];

  const toggleSaveProject = useCallback(async (slug: string): Promise<boolean> => {
    if (!user) return false;
    try {
      const res = await api.toggleSaveProject(slug);
      setUser((current) => current ? { ...current, savedProjects: res.savedProjects } : current);
      return res.saved;
    } catch {
      return false;
    }
  }, [user]);

  // Restore session via cookie from backend on mount
  useEffect(() => {
    let isMounted = true;
    api
      .getMe()
      .then(({ user: me }) => {
        if (isMounted) setUser(me);
      })
      .catch(() => {
        if (isMounted) setUser(null);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const login = useCallback(async (credential: string) => {
    const { user: me, isNew } = await api.googleLogin(credential);
    setUser(me);
    if (isNew) {
      setShowWelcomeBurst(true);
    }
  }, []);

  const logout = useCallback(async () => {
    // Keep the authenticated UI in place if the server could not clear its cookie.
    await api.logout();
    setUser(null);
  }, []);

  const logoutAll = useCallback(async () => {
    await api.logoutAll();
    setUser(null);
  }, []);

  const deleteAccount = useCallback(async (confirmation: string) => {
    await api.deleteAccount(confirmation);
    setUser(null);
  }, []);

  const updateUsername = useCallback(async (username: string) => {
    const result = await api.updateUsername(username);
    setUser((current) => current ? { ...current, username: result.username } : current);
  }, []);

  const updateProfile = useCallback(async (data: {
    name?: string;
    bio?: string;
    location?: string;
    githubUrl?: string;
    twitterUrl?: string;
    portfolioUrl?: string;
    linkedinUrl?: string;
    skills?: string[];
    emailNotifications?: boolean;
  }) => {
    const result = await api.updateProfile(data);
    setUser(result.user);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        savedProjects,
        showWelcomeBurst,
        dismissWelcomeBurst,
        login,
        logout,
        logoutAll,
        deleteAccount,
        updateUsername,
        toggleSaveProject,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}

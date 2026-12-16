"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  useRef,
  ReactNode,
} from "react";
import { api, AuthUser, setUnauthorizedListener } from "@/lib/api";

const AUTH_SYNC_STORAGE_KEY = "buildscape:auth-sync:v1";

interface AuthContextValue {
  user: AuthUser | null;
  isLoading: boolean;
  savedProjects: string[];
  showWelcomeBurst: boolean;
  dismissWelcomeBurst: () => void;
  login: (credential: string) => Promise<void>;
  refreshUser: () => Promise<void>;
  logout: () => Promise<void>;
  logoutAll: () => Promise<void>;
  deleteAccount: (confirmation: string) => Promise<void>;
  updateUsername: (username: string) => Promise<void>;
  toggleSaveProject: (slug: string) => Promise<boolean>;
  linkGoogle: (credential: string) => Promise<void>;
  unlinkProvider: (provider: "google" | "github") => Promise<void>;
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
  refreshUser: async () => {},
  logout: async () => {},
  logoutAll: async () => {},
  deleteAccount: async () => {},
  updateUsername: async () => {},
  toggleSaveProject: async () => false,
  linkGoogle: async () => {},
  unlinkProvider: async () => {},
  updateProfile: async () => {},
});

function broadcastAuthChange(type: "login" | "logout") {
  try {
    if (typeof BroadcastChannel !== "undefined") {
      const ch = new BroadcastChannel("buildscape-auth");
      ch.postMessage({ type, ts: Date.now() });
      ch.close();
    }
    localStorage.setItem(AUTH_SYNC_STORAGE_KEY, JSON.stringify({ type, ts: Date.now() }));
  } catch {
    // Cross-tab broadcast is best-effort.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [showWelcomeBurst, setShowWelcomeBurst] = useState(false);
  const lastRevalidatedAt = useRef(0);

  const dismissWelcomeBurst = useCallback(() => {
    setShowWelcomeBurst(false);
  }, []);

  const savedProjects = user?.savedProjects ?? [];

  const refreshUser = useCallback(async () => {
    try {
      const { user: me } = await api.getMe();
      setUser(me);
      lastRevalidatedAt.current = Date.now();
    } catch {
      setUser(null);
    }
  }, []);

  const toggleSaveProject = useCallback(async (slug: string): Promise<boolean> => {
    if (!user) return false;
    const res = await api.toggleSaveProject(slug);
    setUser((current) => current ? { ...current, savedProjects: res.savedProjects } : current);
    return res.saved;
  }, [user]);

  // Restore session via cookie from backend on mount & listen for cross-tab/401 invalidation
  useEffect(() => {
    let isMounted = true;
    api
      .getMe()
      .then(({ user: me }) => {
        if (isMounted) {
          setUser(me);
          lastRevalidatedAt.current = Date.now();
        }
      })
      .catch(() => {
        if (isMounted) setUser(null);
      })
      .finally(() => {
        if (isMounted) setIsLoading(false);
      });

    setUnauthorizedListener(() => {
      if (isMounted) setUser(null);
    });

    const handleVisibility = () => {
      if (document.visibilityState !== "visible") return;
      if (Date.now() - lastRevalidatedAt.current < 5 * 60 * 1000) return;
      void api.getMe().then(({ user: me }) => {
        if (isMounted) {
          setUser(me);
          lastRevalidatedAt.current = Date.now();
        }
      }).catch(() => {
        if (isMounted) setUser(null);
      });
    };

    const handleCrossTabSync = (type?: string) => {
      if (type === "logout") {
        if (isMounted) setUser(null);
      } else {
        void api.getMe().then(({ user: me }) => {
          if (isMounted) setUser(me);
        }).catch(() => {
          if (isMounted) setUser(null);
        });
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key !== AUTH_SYNC_STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as { type?: string };
        handleCrossTabSync(parsed.type);
      } catch { /* ignore */ }
    };

    let channel: BroadcastChannel | null = null;
    if (typeof BroadcastChannel !== "undefined") {
      channel = new BroadcastChannel("buildscape-auth");
      channel.onmessage = (event: MessageEvent<{ type?: string }>) => {
        handleCrossTabSync(event.data?.type);
      };
    }

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("storage", onStorage);

    return () => {
      isMounted = false;
      setUnauthorizedListener(null);
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("storage", onStorage);
      channel?.close();
    };
  }, []);

  const login = useCallback(async (credential: string) => {
    const { user: me, isNew } = await api.googleLogin(credential);
    setUser(me);
    lastRevalidatedAt.current = Date.now();
    broadcastAuthChange("login");
    if (isNew) {
      setShowWelcomeBurst(true);
    }
  }, []);

  const logout = useCallback(async () => {
    await api.logout();
    setUser(null);
    broadcastAuthChange("logout");
  }, []);

  const logoutAll = useCallback(async () => {
    await api.logoutAll();
    setUser(null);
    broadcastAuthChange("logout");
  }, []);

  const deleteAccount = useCallback(async (confirmation: string) => {
    await api.deleteAccount(confirmation);
    setUser(null);
    broadcastAuthChange("logout");
  }, []);

  const updateUsername = useCallback(async (username: string) => {
    const result = await api.updateUsername(username);
    setUser((current) => current ? { ...current, username: result.username } : current);
  }, []);

  const linkGoogle = useCallback(async (credential: string) => {
    const result = await api.linkGoogleAccount(credential);
    setUser(result.user);
  }, []);

  const unlinkProvider = useCallback(async (provider: "google" | "github") => {
    const result = await api.unlinkAuthProvider(provider);
    setUser(result.user);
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
        refreshUser,
        logout,
        logoutAll,
        deleteAccount,
        updateUsername,
        toggleSaveProject,
        linkGoogle,
        unlinkProvider,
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

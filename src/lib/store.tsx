import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { api, useApi } from "./api";
import type { SitePayload, User } from "../../shared/types";

// ============================================
// TYPES
// ============================================
interface Store {
  user: User | null;
  ready: boolean;
  site: SitePayload | null;
  siteError: string;
  refreshUser: () => Promise<void>;
  refreshSite: () => void;
}

const StoreContext = createContext<Store | null>(null);

// ============================================
// PROVIDER
// ============================================
export const StoreProvider = ({ children }: { children: ReactNode }) => {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const site = useApi<SitePayload>("/site");

  const refreshUser = useCallback(async () => {
    const result = await api<{ user: User | null }>("/auth/me").catch(
      () => ({ user: null }),
    );
    setUser(result.user);
    setReady(true);
  }, []);

  useEffect(() => {
    void refreshUser();
  }, [refreshUser]);

  return (
    <StoreContext.Provider
      value={{
        user,
        ready,
        site: site.data,
        siteError: site.error,
        refreshUser,
        refreshSite: site.reload,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

// ============================================
// HOOK
// ============================================
export const useStore = () => {
  const store = useContext(StoreContext);
  if (!store) throw new Error("useStore needs StoreProvider");
  return store;
};

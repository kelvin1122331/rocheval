"use client";

import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { ToastProvider, useToast } from "@/components/ui/toast";
import { catalog, type MediaItem } from "@/data/catalog";
import { api, json } from "@/lib/api-client";

export type Account = {
  id: string;
  username: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: string;
  mustChangePassword?: boolean;
};
export type HistoryEntry = {
  id: string;
  mediaId: string;
  episodeId: string | null;
  key: string;
  position: number;
  completed: boolean;
  updatedAt: string;
  media: MediaItem;
  episode: { id: string; season: number; number: number; title: string } | null;
};
type AppContextValue = {
  items: MediaItem[];
  catalogLoading: boolean;
  catalogError: string;
  favorites: string[];
  history: string[];
  historyEntries: HistoryEntry[];
  collectionsLoading: boolean;
  toggleFavorite: (id: string) => Promise<void>;
  recordHistory: (
    id: string,
    episodeId?: string,
    position?: number,
    completed?: boolean,
  ) => Promise<void>;
  clearHistory: () => Promise<void>;
  refreshCollections: () => Promise<void>;
  selected: MediaItem | null;
  setSelected: (item: MediaItem | null) => void;
  user: Account | null;
  authReady: boolean;
  setUser: (user: Account | null) => void;
  track: MediaItem | null;
  playTrack: (item: MediaItem) => void;
  closePlayer: () => void;
};
const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  return (
    <ToastProvider>
      <AppState>{children}</AppState>
    </ToastProvider>
  );
}

function AppState({ children }: { children: React.ReactNode }) {
  const notify = useToast();
  const [items, setItems] = useState<MediaItem[]>(catalog);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [favorites, setFavorites] = useState<string[]>([]);
  const [history, setHistory] = useState<string[]>([]);
  const [historyEntries, setHistoryEntries] = useState<HistoryEntry[]>([]);
  const [collectionsLoading, setCollectionsLoading] = useState(false);
  const [selected, setSelected] = useState<MediaItem | null>(null);
  const [user, setUserState] = useState<Account | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [track, setTrack] = useState<MediaItem | null>(null);
  const userRef = useRef<Account | null>(null);
  const pending = useRef(new Set<string>());
  const clearCollections = useCallback(() => {
    setFavorites([]);
    setHistory([]);
    setHistoryEntries([]);
  }, []);
  const setUser = useCallback(
    (next: Account | null) => {
      if (userRef.current?.id !== next?.id) {
        clearCollections();
        setTrack(null);
      }
      userRef.current = next;
      setUserState(next);
    },
    [clearCollections],
  );
  useEffect(() => {
    let active = true;
    api<{ user: Account | null }>("/api/auth/me")
      .then((data) => {
        if (active && data.user) setUser(data.user);
      })
      .catch(() => {})
      .finally(() => {
        if (active) setAuthReady(true);
      });
    const loadCatalog = () =>
      api<{ items: MediaItem[] }>("/api/catalog")
        .then((data) => {
          if (active) {
            setItems(data.items);
            setCatalogError("");
          }
        })
        .catch((error) => {
          if (active)
            setCatalogError(error instanceof Error ? error.message : "Katalog tidak tersedia.");
        })
        .finally(() => {
          if (active) setCatalogLoading(false);
        });
    void loadCatalog();
    window.addEventListener("nova:catalog-updated", loadCatalog);
    return () => {
      active = false;
      window.removeEventListener("nova:catalog-updated", loadCatalog);
    };
  }, [setUser]);
  const refreshCollections = useCallback(async () => {
    const current = userRef.current;
    if (!current) {
      clearCollections();
      return;
    }
    setCollectionsLoading(true);
    try {
      const [favoriteData, historyData] = await Promise.all([
        api<{ favorites: MediaItem[] }>("/api/favorites"),
        api<{ history: HistoryEntry[] }>("/api/history"),
      ]);
      if (userRef.current?.id !== current.id) return;
      setFavorites(favoriteData.favorites.map((item) => item.id));
      setHistoryEntries(historyData.history);
      setHistory([...new Set(historyData.history.map((item) => item.mediaId))]);
    } catch (error) {
      if (userRef.current?.id === current.id)
        notify(error instanceof Error ? error.message : "Koleksi tidak dapat dimuat.");
    } finally {
      if (userRef.current?.id === current.id) setCollectionsLoading(false);
    }
  }, [clearCollections, notify]);
  useEffect(() => {
    if (user) void refreshCollections();
    else clearCollections();
  }, [user, refreshCollections, clearCollections]);
  const toggleFavorite = useCallback(
    async (id: string) => {
      if (!userRef.current) {
        notify("Masuk terlebih dahulu untuk menyimpan favorit.");
        return;
      }
      if (pending.current.has(id)) return;
      pending.current.add(id);
      try {
        const currentUser = userRef.current.id;
        const data = await api<{ favorite: boolean }>(
          "/api/favorites",
          json("POST", { mediaId: id }),
        );
        if (userRef.current?.id !== currentUser) return;
        setFavorites((current) =>
          data.favorite ? [...new Set([...current, id])] : current.filter((item) => item !== id),
        );
        notify(data.favorite ? "Ditambahkan ke favorit." : "Dihapus dari favorit.");
      } catch (error) {
        notify(error instanceof Error ? error.message : "Favorit tidak dapat disimpan.");
      } finally {
        pending.current.delete(id);
      }
    },
    [notify],
  );
  const recordHistory = useCallback(
    async (id: string, episodeId?: string, position = 0, completed = false) => {
      if (!userRef.current) return;
      const currentUser = userRef.current.id;
      try {
        const data = await api<{ history: { id: string; key: string; updatedAt: string } }>(
          "/api/history",
          json("POST", { mediaId: id, episodeId, position, completed }),
        );
        if (userRef.current?.id !== currentUser) return;
        setHistory((current) => [id, ...current.filter((item) => item !== id)]);
        const media = items.find((item) => item.id === id);
        if (media)
          setHistoryEntries((current) => {
            const previous = current.find(
              (entry) => entry.mediaId === id && entry.key === data.history.key,
            );
            const match = episodeId?.match(/-s(\d+)-e(\d+)$/);
            const episode =
              previous?.episode ??
              (match && episodeId
                ? {
                    id: episodeId,
                    season: Number(match[1]),
                    number: Number(match[2]),
                    title: `Episode ${match[2]}`,
                  }
                : null);
            const entry = {
              id: data.history.id,
              mediaId: id,
              episodeId: episodeId ?? null,
              key: data.history.key,
              position,
              completed,
              updatedAt: data.history.updatedAt,
              media,
              episode,
            };
            return [
              entry,
              ...current.filter((value) => !(value.mediaId === id && value.key === entry.key)),
            ].slice(0, 100);
          });
      } catch {
        /* Player remains usable if a progress update fails. */
      }
    },
    [items],
  );
  const clearHistory = useCallback(async () => {
    if (!userRef.current) return;
    try {
      await api("/api/history", json("DELETE"));
      setHistory([]);
      setHistoryEntries([]);
      setTrack(null);
      window.dispatchEvent(new Event("nova:pause-video"));
      notify("Riwayat telah dihapus.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "Riwayat tidak dapat dihapus.");
    }
  }, [notify]);
  const playTrack = useCallback((item: MediaItem) => {
    if (item.type === "MUSIC") setTrack(item);
  }, []);
  const closePlayer = useCallback(() => setTrack(null), []);
  return (
    <AppContext.Provider
      value={{
        items,
        catalogLoading,
        catalogError,
        favorites,
        history,
        historyEntries,
        collectionsLoading,
        toggleFavorite,
        recordHistory,
        clearHistory,
        refreshCollections,
        selected,
        setSelected,
        user,
        authReady,
        setUser,
        track,
        playTrack,
        closePlayer,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}
export function useApp() {
  const context = useContext(AppContext);
  if (!context) throw new Error("useApp must be used inside AppProvider");
  return context;
}

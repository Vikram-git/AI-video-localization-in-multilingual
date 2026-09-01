import { create } from "zustand";
import type { CallJoinState } from "../api/call";

export interface CallSubtitle {
  id: string;
  speakerId: string;
  displayName: string;
  originalText: string;
  translatedText: string;
}

export interface CallPeer {
  id: string;
  displayName: string;
  streamURL: string | null;
  isMuted: boolean;
}

interface CallState {
  join: CallJoinState | null;
  peers: Map<string, CallPeer>;
  subtitles: CallSubtitle[];
  setJoin: (join: CallJoinState | null) => void;
  addPeer: (peer: CallPeer) => void;
  removePeer: (id: string) => void;
  setPeerStream: (id: string, streamURL: string | null) => void;
  setPeerMuted: (id: string, muted: boolean) => void;
  addSubtitle: (subtitle: CallSubtitle) => void;
  reset: () => void;
}

export const useCallStore = create<CallState>((set) => ({
  join: null,
  peers: new Map(),
  subtitles: [],
  setJoin: (join) => set({ join }),
  addPeer: (peer) =>
    set((state) => {
      const peers = new Map(state.peers);
      const existing = peers.get(peer.id);
      peers.set(peer.id, existing ? { ...existing, ...peer } : peer);
      return { peers };
    }),
  removePeer: (id) =>
    set((state) => {
      const peers = new Map(state.peers);
      peers.delete(id);
      return { peers };
    }),
  setPeerStream: (id, streamURL) =>
    set((state) => {
      const peers = new Map(state.peers);
      const existing = peers.get(id);
      if (!existing) return state;
      peers.set(id, { ...existing, streamURL });
      return { peers };
    }),
  setPeerMuted: (id, muted) =>
    set((state) => {
      const peers = new Map(state.peers);
      const existing = peers.get(id);
      if (!existing) return state;
      peers.set(id, { ...existing, isMuted: muted });
      return { peers };
    }),
  addSubtitle: (subtitle) =>
    set((state) => ({
      subtitles: [...state.subtitles.filter((item) => item.speakerId !== subtitle.speakerId), subtitle].slice(-8)
    })),
  reset: () => {
    set({ join: null, peers: new Map(), subtitles: [] });
  }
}));

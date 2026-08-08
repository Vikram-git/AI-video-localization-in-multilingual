import { create } from "zustand";
import type { SubtitleEvent } from "../types";

export interface SubtitleEntry {
  id: string;
  speakerId: string;
  displayName: string;
  originalText: string;
  translatedText: string;
  targetLang: string;
  timestamp: number;
}

export interface CallParticipantState {
  id: string;
  displayName: string;
  stream: MediaStream | null;
  isMuted: boolean;
  isCameraOff: boolean;
  subtitles: SubtitleEntry[];
}

interface CallStore {
  roomId: string | null;
  roomCode: string | null;
  localParticipantId: string | null;
  mySubtitleLang: string;
  subtitlesEnabled: boolean;
  participants: Map<string, CallParticipantState>;
  isCallActive: boolean;
  callStartTime: number | null;
  subtitleTimers: Map<string, number>;
  setRoom: (roomId: string, roomCode: string) => void;
  setLocalParticipantId: (id: string) => void;
  addParticipant: (participant: CallParticipantState) => void;
  removeParticipant: (id: string) => void;
  setParticipantStream: (id: string, stream: MediaStream | null) => void;
  addSubtitle: (event: SubtitleEvent) => void;
  setMyLang: (lang: string) => void;
  toggleSubtitles: () => void;
  setParticipantMuted: (id: string, muted: boolean) => void;
  setParticipantCamera: (id: string, off: boolean) => void;
  endCall: () => void;
}

export const useCallStore = create<CallStore>((set, get) => ({
  roomId: null,
  roomCode: null,
  localParticipantId: null,
  mySubtitleLang: "english",
  subtitlesEnabled: true,
  participants: new Map(),
  isCallActive: false,
  callStartTime: null,
  subtitleTimers: new Map(),
  setRoom: (roomId, roomCode) =>
    set({
      roomId,
      roomCode,
      isCallActive: true,
      callStartTime: Date.now(),
    }),
  setLocalParticipantId: (id) => set({ localParticipantId: id }),
  addParticipant: (participant) =>
    set((state) => {
      const participants = new Map(state.participants);
      const existing = participants.get(participant.id);
      participants.set(participant.id, existing ? { ...existing, ...participant } : participant);
      return { participants };
    }),
  removeParticipant: (id) =>
    set((state) => {
      const participants = new Map(state.participants);
      participants.delete(id);
      return { participants };
    }),
  setParticipantStream: (id, stream) =>
    set((state) => {
      const participants = new Map(state.participants);
      const existing = participants.get(id);
      if (!existing) return { participants: state.participants };
      participants.set(id, { ...existing, stream });
      return { participants };
    }),
  addSubtitle: (event) =>
    set((state) => {
      const participants = new Map(state.participants);
      const participant = participants.get(event.speaker_id);
      if (!participant) return { participants: state.participants };
      const entry: SubtitleEntry = {
        id: crypto.randomUUID(),
        speakerId: event.speaker_id,
        displayName: event.display_name,
        originalText: event.original_text,
        translatedText: event.translated_text,
        targetLang: event.target_lang,
        timestamp: Date.now(),
      };
      participant.subtitles = [...participant.subtitles, entry].slice(-3);
      participants.set(event.speaker_id, { ...participant });

      const timerMap = new Map(state.subtitleTimers);
      const prevTimer = timerMap.get(event.speaker_id);
      if (prevTimer) window.clearTimeout(prevTimer);
      const timeoutId = window.setTimeout(() => {
        set((inner) => {
          const nextParticipants = new Map(inner.participants);
          const p = nextParticipants.get(event.speaker_id);
          if (p) {
            p.subtitles = [];
            nextParticipants.set(event.speaker_id, { ...p });
          }
          const nextTimers = new Map(inner.subtitleTimers);
          nextTimers.delete(event.speaker_id);
          return { participants: nextParticipants, subtitleTimers: nextTimers };
        });
      }, 4000);
      timerMap.set(event.speaker_id, timeoutId);

      return { participants, subtitleTimers: timerMap };
    }),
  setMyLang: (lang) => set({ mySubtitleLang: lang.toLowerCase() }),
  toggleSubtitles: () => set((state) => ({ subtitlesEnabled: !state.subtitlesEnabled })),
  setParticipantMuted: (id, muted) =>
    set((state) => {
      const participants = new Map(state.participants);
      const participant = participants.get(id);
      if (!participant) return { participants: state.participants };
      participants.set(id, { ...participant, isMuted: muted });
      return { participants };
    }),
  setParticipantCamera: (id, off) =>
    set((state) => {
      const participants = new Map(state.participants);
      const participant = participants.get(id);
      if (!participant) return { participants: state.participants };
      participants.set(id, { ...participant, isCameraOff: off });
      return { participants };
    }),
  endCall: () =>
    set({
      roomId: null,
      roomCode: null,
      localParticipantId: null,
      participants: new Map(),
      isCallActive: false,
      callStartTime: null,
    }),
}));

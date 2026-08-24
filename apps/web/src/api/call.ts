import { api } from "./client";

export type CallJoinState = {
  room_id: string;
  room_code: string;
  participant_id: string;
  token: string;
  display_name: string;
  subtitle_lang: string;
};

export function persistCallJoin(state: CallJoinState) {
  sessionStorage.setItem(`call_join:${state.room_id}`, JSON.stringify(state));
}

export async function createCallRoom() {
  const { data } = await api.post<{ room_id: string; room_code: string; join_path: string }>("/call/rooms");
  return data;
}

export async function previewCallRoom(code: string) {
  const { data } = await api.get<{ room_code: string; status: string; join_path: string }>(
    `/call/rooms/${code}/preview`
  );
  return data;
}

export async function joinCallRoom(code: string, displayName: string, subtitleLang: string) {
  const { data } = await api.post<{
    participant_id: string;
    token: string;
    room_id: string;
    room_code: string;
  }>(`/call/rooms/${code}/join`, {
    display_name: displayName,
    subtitle_lang: subtitleLang,
  });
  return data;
}

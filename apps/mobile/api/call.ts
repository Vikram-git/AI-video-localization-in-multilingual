import { apiRequest } from "./client";

export type CallJoinState = {
  room_id: string;
  room_code: string;
  participant_id: string;
  token: string;
  display_name: string;
  subtitle_lang: string;
};

export function createCallRoom() {
  return apiRequest<{ room_id: string; room_code: string; join_path: string }>("/call/rooms", {
    method: "POST"
  });
}

export function previewCallRoom(code: string) {
  return apiRequest<{ room_code: string; status: string; join_path: string }>(`/call/rooms/${code}/preview`);
}

export function joinCallRoom(code: string, displayName: string, subtitleLang: string) {
  return apiRequest<{
    participant_id: string;
    token: string;
    room_id: string;
    room_code: string;
  }>(`/call/rooms/${code}/join`, {
    method: "POST",
    body: {
      display_name: displayName,
      subtitle_lang: subtitleLang
    }
  });
}

export function getPublicConfig() {
  return apiRequest<{ ice_servers?: Array<{ urls: string | string[]; username?: string; credential?: string }> }>(
    "/public/config"
  );
}

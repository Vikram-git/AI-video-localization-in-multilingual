export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface Job {
  id: string;
  status: JobStatus;
  source_filename: string;
  source_language?: string;
  target_language: string;
  progress: number;
  current_stage?: string;
  input_url?: string;
  output_url?: string;
  srt_url?: string;
  vtt_url?: string;
  original_audio_url?: string;
  translation_provider?: string;
  billed_seconds?: number;
  error_message?: string;
  processing_time_seconds?: number;
  created_at: string;
}

export interface User {
  id: string;
  email: string;
  name?: string;
  plan?: string;
  locale?: string;
  region?: string;
  email_verified?: boolean;
  minutes_used_month?: number;
  minutes_quota?: number;
  minutes_remaining?: number;
  do_not_train?: boolean;
}

export interface SubtitleEvent {
  type: "subtitle";
  speaker_id: string;
  display_name: string;
  original_text: string;
  translated_text: string;
  source_lang: string;
  target_lang: string;
  timestamp_ms: number;
  confidence: number;
}

export interface CallParticipant {
  id: string;
  displayName: string;
  stream: MediaStream | null;
  isMuted: boolean;
  isCameraOff: boolean;
}

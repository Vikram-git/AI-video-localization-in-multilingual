import { apiRequest } from "./client";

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
  error_message?: string;
  processing_time_seconds?: number;
  created_at: string;
}

export interface JobsPage {
  items: Job[];
  total: number;
  page: number;
  page_size: number;
}

export function createJob(payload: {
  source_filename: string;
  target_language: string;
  input_url: string;
  options: Record<string, unknown>;
}): Promise<Job> {
  return apiRequest<Job>("/jobs", { method: "POST", body: payload });
}

export function listJobs(page = 1, pageSize = 20): Promise<JobsPage> {
  return apiRequest<JobsPage>(`/jobs?page=${page}&page_size=${pageSize}`);
}

export function getJob(jobId: string): Promise<Job> {
  return apiRequest<Job>(`/jobs/${jobId}`);
}

import { api } from "./client";
import { Job } from "../types";

export interface JobSegment {
  start: number;
  end: number;
  text: string;
  translated: string;
  speaker_id?: string;
  words?: Array<{ word: string; start: number; end: number }>;
  confidence?: number;
}

export async function createJob(payload: {
  source_filename: string;
  target_language: string;
  input_url: string;
  target_languages?: string[];
  options: Record<string, unknown>;
}) {
  const { data } = await api.post<Job>("/jobs", payload);
  return data;
}

export async function listJobs(page = 1, pageSize = 20) {
  const { data } = await api.get<{ items: Job[]; total: number; page: number; page_size: number }>("/jobs", {
    params: { page, page_size: pageSize }
  });
  return data;
}

export async function getJob(jobId: string) {
  const { data } = await api.get<Job>(`/jobs/${jobId}`);
  return data;
}

export async function retryJob(jobId: string) {
  const { data } = await api.post<Job>(`/jobs/${jobId}/retry`);
  return data;
}

export async function cancelJob(jobId: string) {
  const { data } = await api.post<Job>(`/jobs/${jobId}/cancel`);
  return data;
}

export async function getJobSegments(jobId: string) {
  const { data } = await api.get<{ job_id: string; segments: JobSegment[] }>(`/jobs/${jobId}/segments`);
  return data;
}

export async function updateJobSegments(jobId: string, segments: JobSegment[]) {
  const { data } = await api.put<{ job_id: string; segments: JobSegment[] }>(`/jobs/${jobId}/segments`, { segments });
  return data;
}

export async function rerenderJob(jobId: string) {
  const { data } = await api.post<Job>(`/jobs/${jobId}/rerender`);
  return data;
}

import { api } from "./client";
import { Job } from "../types";

export async function createJob(payload: {
  source_filename: string;
  target_language: string;
  input_url: string;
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

import { create } from "zustand";
import { Job } from "../types";

interface JobState {
  jobs: Job[];
  upsertJob: (job: Job) => void;
  setJobs: (jobs: Job[]) => void;
  updateProgress: (jobId: string, patch: Partial<Job>) => void;
}

export const useJobStore = create<JobState>((set) => ({
  jobs: [],
  upsertJob: (job) =>
    set((state) => {
      const idx = state.jobs.findIndex((j) => j.id === job.id);
      if (idx === -1) {
        return { jobs: [job, ...state.jobs] };
      }
      const jobs = [...state.jobs];
      jobs[idx] = { ...jobs[idx], ...job };
      return { jobs };
    }),
  setJobs: (jobs) => set({ jobs }),
  updateProgress: (jobId, patch) =>
    set((state) => ({
      jobs: state.jobs.map((job) => (job.id === jobId ? { ...job, ...patch } : job))
    }))
}));

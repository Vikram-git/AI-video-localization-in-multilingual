import { create } from "zustand";
import { SharedJob } from "@linguavid/shared";

interface JobState {
  jobs: SharedJob[];
  setJobs: (jobs: SharedJob[]) => void;
}

export const useJobStore = create<JobState>((set) => ({
  jobs: [],
  setJobs: (jobs) => set({ jobs })
}));

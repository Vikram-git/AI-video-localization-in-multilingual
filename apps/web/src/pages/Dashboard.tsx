import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import { useEffect } from "react";
import { listJobs } from "../api/jobs";
import { JobCard } from "../components/jobs/JobCard";
import { JobsTable } from "../components/jobs/JobsTable";
import { PageHeader } from "../components/layout/PageHeader";
import { Button } from "../components/ui/Button";
import { EmptyState } from "../components/ui/EmptyState";
import { Input } from "../components/ui/Input";
import { Skeleton } from "../components/ui/Skeleton";
import { Tabs, type TabItem } from "../components/ui/Tabs";
import { useJobStore } from "../stores/jobStore";
import { Job } from "../types";

type StatusFilter = "all" | Job["status"];

const filterItems: TabItem<StatusFilter>[] = [
  { id: "all", label: "All" },
  { id: "queued", label: "Queued" },
  { id: "processing", label: "Processing" },
  { id: "completed", label: "Completed" },
  { id: "failed", label: "Failed" }
];

export function DashboardPage() {
  const navigate = useNavigate();
  const jobs = useJobStore((s) => s.jobs);
  const setJobs = useJobStore((s) => s.setJobs);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<StatusFilter>("all");

  const query = useQuery({
    queryKey: ["jobs"],
    queryFn: () => listJobs(1, 50),
    refetchInterval: 5000
  });

  useEffect(() => {
    if (query.data?.items) setJobs(query.data.items);
  }, [query.data, setJobs]);

  const filteredJobs = useMemo(() => {
    const term = search.trim().toLowerCase();
    return jobs
      .filter((job) => (filter === "all" ? true : job.status === filter))
      .filter((job) =>
        term.length === 0
          ? true
          : job.source_filename.toLowerCase().includes(term) ||
            job.target_language.toLowerCase().includes(term)
      );
  }, [jobs, filter, search]);

  const stats = useMemo(
    () => [
      { label: "Total jobs", value: jobs.length, accent: "text-text" },
      {
        label: "Processing",
        value: jobs.filter((j) => j.status === "processing").length,
        accent: "text-brand-600"
      },
      {
        label: "Completed",
        value: jobs.filter((j) => j.status === "completed").length,
        accent: "text-success-600"
      }
    ],
    [jobs]
  );

  return (
    <div className="page-shell">
      <PageHeader
        title="Jobs"
        description="Track your localization pipeline, progress, and outputs in one place."
        action={<Button onClick={() => navigate("/upload")}>New job</Button>}
      />

      <section className="mb-6 grid gap-3 sm:grid-cols-3">
        {stats.map((stat) => (
          <div key={stat.label} className="rounded-2xl border border-border bg-surface p-4 shadow-card">
            <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{stat.label}</p>
            <p className={`mt-1.5 text-2xl font-semibold ${stat.accent}`}>{stat.value}</p>
          </div>
        ))}
      </section>

      <div className="mb-5 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
        <Input
          placeholder="Search by filename or language"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="md:max-w-sm"
        />
        <div className="overflow-x-auto">
          <Tabs items={filterItems} value={filter} onChange={setFilter} />
        </div>
      </div>

      {query.isLoading ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <div key={i} className="rounded-2xl border border-border bg-surface p-5">
              <Skeleton className="h-4 w-3/4" />
              <Skeleton className="mt-3 h-3 w-1/2" />
              <Skeleton className="mt-4 h-1.5 w-full" />
              <Skeleton className="mt-3 h-3 w-1/3" />
            </div>
          ))}
        </div>
      ) : filteredJobs.length === 0 ? (
        <EmptyState
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
              <rect x="3.5" y="4.5" width="17" height="15" rx="2" />
              <path d="M7 9h10M7 13h10M7 17h6" strokeLinecap="round" />
            </svg>
          }
          title={jobs.length === 0 ? "No jobs yet" : "No matching jobs"}
          description={
            jobs.length === 0
              ? "Upload your first video to start localizing. You'll see live job progress here."
              : "Try adjusting your search or filter to find a job."
          }
          action={
            jobs.length === 0 ? (
              <Button onClick={() => navigate("/upload")}>Upload a video</Button>
            ) : (
              <Button variant="secondary" onClick={() => { setSearch(""); setFilter("all"); }}>
                Clear filters
              </Button>
            )
          }
        />
      ) : (
        <>
          <div className="hidden md:block">
            <JobsTable jobs={filteredJobs} />
          </div>
          <div className="grid gap-4 md:hidden">
            {filteredJobs.map((job) => (
              <JobCard key={job.id} job={job} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}

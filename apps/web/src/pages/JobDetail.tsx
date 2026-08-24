import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { cancelJob, getJob, retryJob } from "../api/jobs";
import { StageTimeline } from "../components/jobs/StageTimeline";
import { ScriptEditor } from "../components/jobs/ScriptEditor";
import { PageHeader } from "../components/layout/PageHeader";
import { ComparePlayer } from "../components/player/ComparePlayer";
import { Badge } from "../components/ui/Badge";
import { Button } from "../components/ui/Button";
import { Card, CardHeader } from "../components/ui/Card";
import { Skeleton } from "../components/ui/Skeleton";
import { useJobProgress } from "../hooks/useJobProgress";
import { useJobStore } from "../stores/jobStore";
import { Job } from "../types";

function mediaHref(url?: string | null): string | undefined {
  if (!url) return undefined;
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1" || parsed.port === "9000") {
      // Rewrite private MinIO / absolute localhost links to same-origin API paths.
      const marker = "/linguavid/";
      const idx = parsed.pathname.indexOf(marker);
      if (idx >= 0) {
        const key = parsed.pathname.slice(idx + marker.length);
        return `/api/v1/upload/object/${key}`;
      }
      return `${parsed.pathname}${parsed.search}`;
    }
    return url.startsWith("/") ? url : parsed.href;
  } catch {
    return url;
  }
}

function statusVariant(status: Job["status"]) {
  if (status === "completed") return "success" as const;
  if (status === "failed") return "danger" as const;
  if (status === "processing") return "info" as const;
  return "neutral" as const;
}

export function JobDetailPage() {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const upsertJob = useJobStore((s) => s.upsertJob);
  const job = useJobStore((s) => s.jobs.find((j) => j.id === id));
  const [actionError, setActionError] = useState<string | null>(null);
  useJobProgress(id);

  const query = useQuery({
    queryKey: ["job", id],
    queryFn: () => getJob(id || ""),
    enabled: Boolean(id),
    refetchInterval: (q) => {
      const data = q.state.data as Job | undefined;
      if (!data) return 2000;
      return data.status === "completed" || data.status === "failed" ? false : 2000;
    }
  });

  useEffect(() => {
    if (query.data) upsertJob(query.data);
  }, [query.data, upsertJob]);

  const retryMutation = useMutation({
    mutationFn: () => retryJob(id || ""),
    onSuccess: (data) => {
      setActionError(null);
      upsertJob(data);
      queryClient.setQueryData(["job", id], data);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: () => setActionError("Could not retry this job. Make sure the API and Celery worker are running.")
  });

  const cancelMutation = useMutation({
    mutationFn: () => cancelJob(id || ""),
    onSuccess: (data) => {
      setActionError(null);
      upsertJob(data);
      queryClient.setQueryData(["job", id], data);
      void queryClient.invalidateQueries({ queryKey: ["jobs"] });
    },
    onError: () => setActionError("Could not cancel this job.")
  });

  if (!job) {
    return (
      <div className="page-shell">
        <Skeleton className="h-8 w-1/2" />
        <div className="mt-4 grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Skeleton className="aspect-video w-full" />
          <Skeleton className="h-72 w-full" />
        </div>
      </div>
    );
  }

  const isCompleted = job.status === "completed" && Boolean(job.output_url);
  const isCancelled = job.status === "failed" && job.error_message === "Cancelled by user";
  const canRetry = job.status === "failed";
  const canCancel = job.status === "queued" || job.status === "processing";
  const outputHref = mediaHref(job.output_url);
  const srtHref = mediaHref(job.srt_url);
  const vttHref = mediaHref(job.vtt_url);
  const originalHref = mediaHref(job.input_url);
  const originalAudioHref = mediaHref(job.original_audio_url);

  return (
    <div className="page-shell">
      <PageHeader
        breadcrumb={
          <span className="flex items-center gap-1.5">
            <Link to="/dashboard" className="hover:text-text">
              Jobs
            </Link>
            <span aria-hidden>/</span>
            <span>Detail</span>
          </span>
        }
        title={
          <span className="flex flex-wrap items-center gap-3">
            <span className="line-clamp-1 break-all">{job.source_filename}</span>
            <Badge variant={isCancelled ? "neutral" : statusVariant(job.status)} dot>
              <span className="capitalize">{isCancelled ? "cancelled" : job.status}</span>
            </Badge>
          </span>
        }
        description={
          <span>
            {job.source_language ?? "Auto"} <span className="mx-1">&rarr;</span>
            <span className="font-medium text-text">{job.target_language}</span>
          </span>
        }
        action={
          <>
            {canRetry && (
              <Button size="sm" onClick={() => retryMutation.mutate()} loading={retryMutation.isPending}>
                Retry job
              </Button>
            )}
            {canCancel && (
              <Button
                size="sm"
                variant="danger"
                onClick={() => cancelMutation.mutate()}
                loading={cancelMutation.isPending}
              >
                Cancel
              </Button>
            )}
            <Link to="/dashboard">
              <Button variant="secondary" size="sm">
                All jobs
              </Button>
            </Link>
          </>
        }
      />

      {actionError && (
        <p className="mb-4 rounded-lg border border-danger-500/30 bg-danger-50 px-3 py-2 text-sm text-danger-600 dark:bg-danger-500/10">
          {actionError}
        </p>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-5">
          {isCompleted ? (
            <Card padded={false} className="overflow-hidden p-3">
              <ComparePlayer originalUrl={originalHref} dubbedUrl={outputHref} />
            </Card>
          ) : (
            <Card>
              <CardHeader
                title={isCancelled ? "Job cancelled" : job.status === "failed" ? "Job failed" : "Working on your video"}
                description={
                  isCancelled
                    ? "This job was stopped. Retry it to run the pipeline again."
                    : job.status === "failed"
                    ? "We couldn't finish this job. Review the error and retry."
                    : "This page updates live. The localized video will appear here when the job completes."
                }
              />
              {job.status !== "failed" && (
                <>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-2 rounded-full bg-brand-600 transition-all"
                      style={{ width: `${Math.max(0, Math.min(100, job.progress))}%` }}
                    />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs text-text-muted">
                    <span>{job.current_stage ?? "queued"}</span>
                    <span>{job.progress}%</span>
                  </div>
                </>
              )}
              {job.status === "failed" && job.error_message && (
                <div className="rounded-lg border border-danger-500/30 bg-danger-50 px-3 py-2 text-sm text-danger-600 dark:bg-danger-500/10">
                  {job.error_message}
                </div>
              )}
            </Card>
          )}

          <Card>
            <CardHeader title="Pipeline" description="Each stage runs in sequence." />
            <StageTimeline job={job} />
          </Card>

          <ScriptEditor jobId={job.id} enabled={job.status === "completed" || job.status === "failed"} />
        </div>

        <aside className="space-y-5">
          <Card>
            <CardHeader title="Downloads" />
            {isCompleted ? (
              <div className="space-y-2">
                {outputHref && <DownloadLink href={outputHref} label="Localized video" sublabel="MP4" />}
                {srtHref && <DownloadLink href={srtHref} label="Subtitles" sublabel="SRT" />}
                {vttHref && <DownloadLink href={vttHref} label="Subtitles" sublabel="VTT" />}
                {originalAudioHref && <DownloadLink href={originalAudioHref} label="Original audio" sublabel="WAV" />}
              </div>
            ) : (
              <p className="text-sm text-text-muted">Downloads will be available once the job finishes.</p>
            )}
          </Card>

          <Card>
            <CardHeader title="Metadata" />
            <dl className="space-y-3 text-sm">
              <Row label="Status" value={<span className="capitalize">{job.status}</span>} />
              <Row label="Source language" value={job.source_language ?? "Auto-detected"} />
              <Row label="Target language" value={job.target_language} />
              <Row label="Created" value={new Date(job.created_at).toLocaleString()} />
              {typeof job.processing_time_seconds === "number" && (
                <Row label="Duration" value={`${Math.round(job.processing_time_seconds)}s`} />
              )}
            </dl>
          </Card>
        </aside>
      </div>

    </div>
  );
}

function DownloadLink({ href, label, sublabel }: { href: string; label: string; sublabel: string }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      download
      className="flex items-center justify-between rounded-xl border border-border bg-surface px-3 py-2.5 text-sm transition hover:bg-surface-muted"
    >
      <div className="flex items-center gap-3">
        <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
            <path d="M12 4v12m0 0l-4-4m4 4l4-4" strokeLinecap="round" strokeLinejoin="round" />
            <path d="M4 18v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" />
          </svg>
        </span>
        <div>
          <p className="font-medium text-text">{label}</p>
          <p className="text-xs uppercase tracking-wide text-text-muted">{sublabel}</p>
        </div>
      </div>
      <span className="text-xs font-medium text-brand-600">Download</span>
    </a>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <dt className="text-text-muted">{label}</dt>
      <dd className="text-right text-text">{value}</dd>
    </div>
  );
}

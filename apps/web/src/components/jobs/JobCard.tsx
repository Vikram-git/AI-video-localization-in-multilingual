import { Link } from "react-router-dom";
import { Job } from "../../types";
import { Badge } from "../ui/Badge";

function statusVariant(status: Job["status"]) {
  if (status === "completed") return "success" as const;
  if (status === "failed") return "danger" as const;
  if (status === "processing") return "info" as const;
  return "neutral" as const;
}

export function JobCard({ job }: { job: Job }) {
  return (
    <Link
      to={`/jobs/${job.id}`}
      className="group block rounded-2xl border border-border bg-surface p-5 transition shadow-card hover:shadow-card-hover hover:-translate-y-0.5"
    >
      <div className="flex items-start justify-between gap-3">
        <p className="line-clamp-2 text-sm font-semibold text-text">{job.source_filename}</p>
        <Badge variant={statusVariant(job.status)} dot>
          <span className="capitalize">{job.status}</span>
        </Badge>
      </div>

      <p className="mt-2 text-xs uppercase tracking-wide text-text-muted">
        {job.source_language ?? "Auto"} <span className="mx-1">&rarr;</span> {job.target_language}
      </p>

      <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-surface-muted">
        <div className="h-1.5 rounded-full bg-brand-600 transition-all" style={{ width: `${job.progress}%` }} />
      </div>
      <div className="mt-1.5 flex items-center justify-between text-xs text-text-muted">
        <span>{job.current_stage ?? "queued"}</span>
        <span>{job.progress}%</span>
      </div>

      <div className="mt-3 text-xs text-text-muted">{new Date(job.created_at).toLocaleString()}</div>
    </Link>
  );
}

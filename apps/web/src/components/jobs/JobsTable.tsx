import { Link } from "react-router-dom";
import { Job } from "../../types";
import { Badge } from "../ui/Badge";

function statusVariant(status: Job["status"]) {
  if (status === "completed") return "success" as const;
  if (status === "failed") return "danger" as const;
  if (status === "processing") return "info" as const;
  return "neutral" as const;
}

export function JobsTable({ jobs }: { jobs: Job[] }) {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-surface shadow-card">
      <table className="min-w-full divide-y divide-border">
        <thead className="bg-surface-muted">
          <tr>
            <Th>File</Th>
            <Th>Languages</Th>
            <Th>Status</Th>
            <Th>Stage</Th>
            <Th>Progress</Th>
            <Th>Created</Th>
            <Th>
              <span className="sr-only">Action</span>
            </Th>
          </tr>
        </thead>
        <tbody className="divide-y divide-border">
          {jobs.map((job) => (
            <tr key={job.id} className="transition hover:bg-surface-muted/60">
              <Td>
                <Link to={`/jobs/${job.id}`} className="font-medium text-text hover:text-brand-600">
                  <span className="line-clamp-1">{job.source_filename}</span>
                </Link>
              </Td>
              <Td>
                <span className="text-text-muted">
                  {job.source_language ?? "Auto"} <span className="mx-1">&rarr;</span>
                  <span className="text-text">{job.target_language}</span>
                </span>
              </Td>
              <Td>
                <Badge variant={statusVariant(job.status)} dot>
                  <span className="capitalize">{job.status}</span>
                </Badge>
              </Td>
              <Td>
                <span className="text-text-muted">{job.current_stage ?? "queued"}</span>
              </Td>
              <Td>
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-28 overflow-hidden rounded-full bg-surface-muted">
                    <div
                      className="h-1.5 rounded-full bg-brand-600 transition-all"
                      style={{ width: `${job.progress}%` }}
                    />
                  </div>
                  <span className="text-xs text-text-muted">{job.progress}%</span>
                </div>
              </Td>
              <Td>
                <span className="whitespace-nowrap text-text-muted">
                  {new Date(job.created_at).toLocaleString()}
                </span>
              </Td>
              <Td>
                <Link
                  to={`/jobs/${job.id}`}
                  className="text-sm font-medium text-brand-600 hover:text-brand-700"
                >
                  View
                </Link>
              </Td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Th({ children }: { children: React.ReactNode }) {
  return (
    <th className="px-4 py-3 text-left text-[11px] font-semibold uppercase tracking-wide text-text-muted">{children}</th>
  );
}

function Td({ children }: { children: React.ReactNode }) {
  return <td className="px-4 py-3 text-sm">{children}</td>;
}

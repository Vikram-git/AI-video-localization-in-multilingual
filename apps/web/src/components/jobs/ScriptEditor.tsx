import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { getJobSegments, rerenderJob, updateJobSegments, type JobSegment } from "../../api/jobs";
import { useI18n } from "../../i18n/useI18n";
import { Button } from "../ui/Button";
import { Card, CardHeader } from "../ui/Card";
import { Input } from "../ui/Input";

export function ScriptEditor({ jobId, enabled }: { jobId: string; enabled: boolean }) {
  const t = useI18n((s) => s.t);
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState<JobSegment[] | null>(null);
  const query = useQuery({
    queryKey: ["job-segments", jobId],
    queryFn: () => getJobSegments(jobId),
    enabled
  });
  const segments = draft ?? query.data?.segments ?? [];

  const saveMutation = useMutation({
    mutationFn: () => updateJobSegments(jobId, segments),
    onSuccess: (data) => {
      setDraft(data.segments);
      void queryClient.invalidateQueries({ queryKey: ["job-segments", jobId] });
    }
  });
  const rerenderMutation = useMutation({
    mutationFn: async () => {
      await updateJobSegments(jobId, segments);
      return rerenderJob(jobId);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["job", jobId] });
    }
  });

  if (!enabled) return null;
  if (query.isLoading) {
    return (
      <Card>
        <CardHeader title={t("job.editor")} description={t("common.loading")} />
      </Card>
    );
  }
  if (!segments.length) return null;

  const update = (index: number, patch: Partial<JobSegment>) => {
    setDraft(segments.map((item, i) => (i === index ? { ...item, ...patch } : item)));
  };

  return (
    <Card>
      <CardHeader title={t("job.editor")} description={t("job.editorHint")} />
      <div className="max-h-[28rem] space-y-3 overflow-auto pr-1">
        {segments.map((seg, index) => (
          <div key={`${seg.start}-${index}`} className="rounded-xl border border-border bg-surface-muted p-3">
            <div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-text-muted">
              <span>
                {seg.start.toFixed(1)}s – {seg.end.toFixed(1)}s
              </span>
              {seg.speaker_id && (
                <span>
                  {t("job.speaker")} {seg.speaker_id}
                </span>
              )}
            </div>
            <p className="text-xs font-medium uppercase tracking-wide text-text-muted">{t("job.originalLabel")}</p>
            <Input value={seg.text} onChange={(e) => update(index, { text: e.target.value })} />
            <p className="mt-2 text-xs font-medium uppercase tracking-wide text-text-muted">{t("job.translatedLabel")}</p>
            <Input value={seg.translated} onChange={(e) => update(index, { translated: e.target.value })} />
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button variant="secondary" size="sm" onClick={() => saveMutation.mutate()} loading={saveMutation.isPending}>
          {t("job.save")}
        </Button>
        <Button size="sm" onClick={() => rerenderMutation.mutate()} loading={rerenderMutation.isPending}>
          {t("job.rerender")}
        </Button>
      </div>
    </Card>
  );
}

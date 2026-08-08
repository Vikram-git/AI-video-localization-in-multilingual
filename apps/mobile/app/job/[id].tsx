import { Feather } from "@expo/vector-icons";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  RefreshControl,
  ScrollView,
  View
} from "react-native";
import { getJob, type Job } from "../../api/jobs";
import { rewriteLocalhost } from "../../api/urls";
import { LocalizedVideoView } from "../../components/LocalizedVideoView";
import { StageTimeline } from "../../components/jobs/StageTimeline";
import { Badge } from "../../components/ui/Badge";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CardHeader } from "../../components/ui/CardHeader";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { ThemedText } from "../../components/ui/ThemedText";
import { usePalette } from "../../hooks/useApplyTheme";

const STATUS_VARIANT: Record<string, "neutral" | "brand" | "success" | "warning" | "danger" | "info"> = {
  queued: "neutral",
  normalizing: "info",
  transcribing: "info",
  translating: "info",
  synthesizing: "info",
  composing: "info",
  processing: "info",
  completed: "success",
  failed: "danger"
};

export default function JobDetailScreen() {
  const palette = usePalette();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [job, setJob] = useState<Job | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchJob = useCallback(
    async (silent = false) => {
      if (!id) return;
      if (!silent) setLoading(true);
      try {
        const next = await getJob(id);
        setJob(next);
        setError(null);
      } catch (err: any) {
        setError(err?.message ?? "Failed to load job.");
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [id]
  );

  useEffect(() => {
    fetchJob();
  }, [fetchJob]);

  useEffect(() => {
    if (!job) return;
    const isTerminal = job.status === "completed" || job.status === "failed";
    if (isTerminal) {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
      return;
    }
    if (!pollRef.current) {
      pollRef.current = setInterval(() => {
        fetchJob(true);
      }, 2000);
    }
    return () => {
      if (pollRef.current) {
        clearInterval(pollRef.current);
        pollRef.current = null;
      }
    };
  }, [job, fetchJob]);

  async function handleRefresh() {
    setRefreshing(true);
    await fetchJob(true);
    setRefreshing(false);
  }

  if (loading && !job) {
    return (
      <View className="flex-1 items-center justify-center bg-bg">
        <ActivityIndicator color={palette.brand} />
        <ThemedText variant="muted" className="mt-3">
          Loading job…
        </ThemedText>
      </View>
    );
  }

  if (!job) {
    return (
      <View className="flex-1 items-center justify-center bg-bg p-6">
        <ThemedText variant="heading" weight="semibold" className="text-center">
          Job not found.
        </ThemedText>
        {error ? (
          <ThemedText className="mt-2 text-center text-danger-500">{error}</ThemedText>
        ) : null}
      </View>
    );
  }

  const outputUrl = rewriteLocalhost(job.output_url);
  const srtUrl = rewriteLocalhost(job.srt_url);
  const vttUrl = rewriteLocalhost(job.vtt_url);
  const statusVariant = STATUS_VARIANT[job.status] ?? "neutral";

  return (
    <ScrollView
      className="flex-1 bg-bg"
      contentContainerStyle={{ padding: 16, paddingBottom: 64 }}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={palette.brand} />}
    >
      <View className="mb-4">
        <View className="mb-2 flex-row items-center gap-2">
          <Badge label={job.status} variant={statusVariant} dot />
          <ThemedText variant="muted" className="text-xs">
            {job.target_language}
            {job.source_language ? ` · from ${job.source_language}` : ""}
          </ThemedText>
        </View>
        <ThemedText variant="title" weight="bold" numberOfLines={2}>
          {job.source_filename}
        </ThemedText>
      </View>

      {job.status === "completed" && outputUrl ? (
        <View className="mb-4">
          <Card padded={false} className="overflow-hidden">
            <View className="bg-black" style={{ aspectRatio: 16 / 9 }}>
              <LocalizedVideoView key={outputUrl} uri={outputUrl} autoPlay={false} />
            </View>
            <View className="p-4">
              <ThemedText variant="muted" className="text-xs uppercase tracking-wide">
                Localized preview
              </ThemedText>
              <ThemedText weight="medium" className="mt-0.5">
                Ready to play and download.
              </ThemedText>
            </View>
          </Card>
        </View>
      ) : null}

      <View className="mb-4">
        <Card>
          <CardHeader
            title="Pipeline progress"
            description={`Stage: ${job.current_stage ?? "queued"}`}
            action={
              <ThemedText weight="bold" className="text-lg">
                {job.progress}%
              </ThemedText>
            }
          />
          <ProgressBar
            value={job.progress}
            variant={job.status === "completed" ? "success" : "brand"}
          />

          {job.status === "failed" && job.error_message ? (
            <View className="mt-4 rounded-xl border border-danger-500/40 bg-danger-50 px-3 py-2">
              <ThemedText className="text-danger-600 text-sm">
                {job.error_message}
              </ThemedText>
            </View>
          ) : null}

          {job.status !== "completed" && job.status !== "failed" ? (
            <View className="mt-4 flex-row items-center gap-2 rounded-xl border border-border bg-surface-muted px-3 py-2">
              <ActivityIndicator size="small" color={palette.brand} />
              <ThemedText variant="muted" className="flex-1 text-xs">
                Working on your video. This page auto-refreshes every 2 seconds.
              </ThemedText>
            </View>
          ) : null}
        </Card>
      </View>

      <View className="mb-4">
        <Card>
          <CardHeader title="Stages" description="Each step runs in sequence." />
          <StageTimeline status={job.status} stage={job.current_stage} />
        </Card>
      </View>

      {job.status === "completed" && outputUrl ? (
        <View className="mb-4">
          <Card>
            <CardHeader title="Downloads" description="Localized video and subtitle files." />
            <View className="gap-2">
              <Button
                label="Open localized video"
                onPress={() => Linking.openURL(outputUrl)}
                leftIcon={<Feather name="play" size={16} color="#fff" />}
                fullWidth
              />
              {srtUrl ? (
                <Button
                  label="Download .srt subtitles"
                  variant="secondary"
                  onPress={() => Linking.openURL(srtUrl)}
                  leftIcon={<Feather name="download" size={16} color={palette.text} />}
                  fullWidth
                />
              ) : null}
              {vttUrl ? (
                <Button
                  label="Download .vtt subtitles"
                  variant="secondary"
                  onPress={() => Linking.openURL(vttUrl)}
                  leftIcon={<Feather name="download" size={16} color={palette.text} />}
                  fullWidth
                />
              ) : null}
            </View>
          </Card>
        </View>
      ) : null}

      {error ? (
        <View className="rounded-xl border border-danger-500/40 bg-danger-50 px-3 py-2">
          <ThemedText className="text-danger-600 text-sm">{error}</ThemedText>
        </View>
      ) : null}
    </ScrollView>
  );
}

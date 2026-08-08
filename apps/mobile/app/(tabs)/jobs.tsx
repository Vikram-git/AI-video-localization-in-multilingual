import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";
import { listJobs } from "../../api/jobs";
import { JobListCard } from "../../components/jobs/JobListCard";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/EmptyState";
import { Skeleton } from "../../components/ui/Skeleton";
import { ThemedText } from "../../components/ui/ThemedText";
import { usePalette } from "../../hooks/useApplyTheme";
import { useJobStore } from "../../stores/jobStore";

export default function JobsTab() {
  const router = useRouter();
  const palette = usePalette();
  const jobs = useJobStore((s) => s.jobs);
  const setJobs = useJobStore((s) => s.setJobs);
  const [loading, setLoading] = useState(false);
  const [hasFetched, setHasFetched] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchJobs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const page = await listJobs(1, 50);
      setJobs(page.items.map((job) => ({
        id: job.id,
        status: job.status,
        source_filename: job.source_filename,
        target_language: job.target_language,
        progress: job.progress,
        output_url: job.output_url
      })));
    } catch (err: any) {
      setError(err?.message ?? "Failed to load jobs.");
    } finally {
      setLoading(false);
      setHasFetched(true);
    }
  }, [setJobs]);

  useEffect(() => {
    fetchJobs();
  }, [fetchJobs]);

  const stats = useMemo(() => {
    const total = jobs.length;
    const processing = jobs.filter((j) => !["completed", "failed"].includes(j.status)).length;
    const completed = jobs.filter((j) => j.status === "completed").length;
    return { total, processing, completed };
  }, [jobs]);

  return (
    <View className="flex-1 bg-bg">
      <FlatList
        data={jobs}
        keyExtractor={(item) => item.id}
        contentContainerStyle={{ padding: 16, paddingBottom: 64 }}
        refreshControl={<RefreshControl refreshing={loading} onRefresh={fetchJobs} tintColor={palette.brand} />}
        ListHeaderComponent={
          <View>
            <View className="mb-4 rounded-3xl border border-brand-100 bg-brand-50 px-4 py-5">
              <ThemedText variant="title" weight="bold">Pipeline command center</ThemedText>
              <ThemedText variant="muted" className="mt-1">Track progress, retries, and completed outputs in one place.</ThemedText>
            </View>
            <View className="mb-4 flex-row gap-2">
              <StatTile label="Total" value={stats.total} />
              <StatTile label="Processing" value={stats.processing} accent="brand" />
              <StatTile label="Completed" value={stats.completed} accent="success" />
            </View>
            {error ? (
              <View className="mb-3 rounded-2xl border border-danger-500/30 bg-danger-50 px-3 py-2">
                <ThemedText className="text-danger-600 text-sm">{error}</ThemedText>
              </View>
            ) : null}
            {loading && !hasFetched ? (
              <View className="gap-3">
                <Skeleton height={92} rounded={20} />
                <Skeleton height={92} rounded={20} />
                <Skeleton height={92} rounded={20} />
              </View>
            ) : null}
          </View>
        }
        ItemSeparatorComponent={() => <View className="h-3" />}
        renderItem={({ item }) => <JobListCard job={item} />}
        ListEmptyComponent={
          !loading || hasFetched ? (
            <EmptyState
              icon={<Feather name="film" size={28} color={palette.textMuted} />}
              title="No jobs yet"
              description="Upload a video and your localized jobs will appear here."
              action={<Button label="Create your first job" onPress={() => router.push("/(tabs)")} />}
            />
          ) : null
        }
      />
    </View>
  );
}

function StatTile({ label, value, accent }: { label: string; value: number; accent?: "brand" | "success" }) {
  const accentClass = accent === "brand" ? "text-brand-700" : accent === "success" ? "text-success-700" : "text-text";
  return (
    <Card className="flex-1 px-3 py-3" padded={false}>
      <ThemedText variant="muted" className="text-[11px] uppercase tracking-wide">{label}</ThemedText>
      <ThemedText weight="bold" className={`mt-1 text-2xl ${accentClass}`}>{value}</ThemedText>
    </Card>
  );
}

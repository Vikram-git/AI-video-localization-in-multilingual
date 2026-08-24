import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { useState } from "react";
import { ScrollView, View } from "react-native";
import { createJob } from "../../api/jobs";
import { LanguageSelector } from "../../components/LanguageSelector";
import { VideoPickerCard } from "../../components/VideoPickerCard";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { CardHeader } from "../../components/ui/CardHeader";
import { ProgressBar } from "../../components/ui/ProgressBar";
import { Switch } from "../../components/ui/Switch";
import { ThemedText } from "../../components/ui/ThemedText";
import { useUpload } from "../../hooks/useUpload";
import { useJobStore } from "../../stores/jobStore";

export default function UploadTab() {
  const router = useRouter();
  const { uploadFile, uploading, progress } = useUpload();
  const setJobs = useJobStore((s) => s.setJobs);
  const jobs = useJobStore((s) => s.jobs);

  const [language, setLanguage] = useState("Tamil");
  const [asset, setAsset] = useState<DocumentPicker.DocumentPickerAsset | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [burnSubs, setBurnSubs] = useState(true);
  const [voiceDub, setVoiceDub] = useState(true);
  const [lipSync, setLipSync] = useState(false);

  const canSubmit = !!asset && !uploading && !submitting;

  async function handleSubmit() {
    if (!asset) return;
    setError(null);
    setSubmitting(true);
    try {
      const fileUrl = await uploadFile({
        uri: asset.uri,
        name: asset.name,
        size: asset.size ?? 0,
        mimeType: asset.mimeType ?? "video/mp4"
      });

      const job = await createJob({
        source_filename: asset.name,
        target_language: language,
        input_url: fileUrl,
        options: {
          subtitle_burn: burnSubs,
          subtitle_format: "srt",
          voice_dubbing: voiceDub,
          lip_sync: lipSync
        }
      });

      setJobs([
        {
          id: job.id,
          status: job.status,
          source_filename: job.source_filename,
          target_language: job.target_language,
          progress: job.progress,
          output_url: job.output_url
        },
        ...jobs.filter((j) => j.id !== job.id)
      ]);

      setAsset(null);
      router.push(`/job/${job.id}` as any);
    } catch (err: any) {
      setError(err?.message ?? "Failed to start localization. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <ScrollView className="flex-1 bg-bg" contentContainerStyle={{ padding: 16, paddingBottom: 64 }} keyboardShouldPersistTaps="handled">
      <View className="mb-4 rounded-3xl border border-brand-100 bg-brand-50 px-4 py-5">
        <ThemedText variant="title" weight="bold">Create a stunning localized video</ThemedText>
        <ThemedText variant="muted" className="mt-1">Upload once, localize to any language, and monitor every pipeline stage.</ThemedText>
      </View>

      <VideoPickerCard
        selected={asset ?? undefined}
        onPick={(picked) => {
          setAsset(picked);
          setError(null);
        }}
      />

      <View className="mt-4">
        <Card>
          <CardHeader title="Target language" description="Pick a target language for dubbing and subtitles." action={<Feather name="globe" size={16} color="#4f46e5" />} />
          <LanguageSelector value={language} onChange={setLanguage} />
        </Card>
      </View>

      <View className="mt-4">
        <Card>
          <CardHeader title="Localization options" description="Fine tune your output" />
          <View className="gap-2">
            <Switch label="Burn subtitles" description="Embed translated captions into frames." value={burnSubs} onValueChange={setBurnSubs} />
            <Switch label="Voice dubbing" description="Generate a localized voice track." value={voiceDub} onValueChange={setVoiceDub} />
            <Switch label="Lip-sync" description="Align picture timing to the dubbed voice." value={lipSync} onValueChange={setLipSync} />
          </View>
        </Card>
      </View>

      {uploading ? (
        <View className="mt-4">
          <Card>
            <View className="mb-2 flex-row items-center justify-between">
              <ThemedText weight="semibold">Uploading source file</ThemedText>
              <ThemedText variant="muted">{progress}%</ThemedText>
            </View>
            <ProgressBar value={progress} />
          </Card>
        </View>
      ) : null}

      {error ? (
        <View className="mt-4 rounded-2xl border border-danger-500/30 bg-danger-50 px-3 py-2">
          <ThemedText className="text-danger-600 text-sm">{error}</ThemedText>
        </View>
      ) : null}

      <View className="mt-6">
        <Button
          label={asset ? `Localize to ${language}` : "Pick a video first"}
          onPress={handleSubmit}
          loading={uploading || submitting}
          disabled={!canSubmit}
          fullWidth
          size="lg"
          rightIcon={<Feather name="star" size={16} color="#fff" />}
        />
      </View>
    </ScrollView>
  );
}

import { languages } from "@linguavid/shared";
import { useCallback, useMemo, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useNavigate } from "react-router-dom";
import { createJob } from "../../api/jobs";
import { apiErrorMessage } from "../../api/client";
import { useUpload } from "../../hooks/useUpload";
import { useI18n } from "../../i18n/useI18n";
import { useAuthStore } from "../../stores/authStore";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Label } from "../ui/Label";
import { Select } from "../ui/Select";
import { Switch } from "../ui/Switch";

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

const SAMPLE_VIDEOS = [
  {
    id: "01-product-intro",
    src: "/demo/01-product-intro.mp4",
    fileName: "voice-versa-product-intro.mp4",
    titleKey: "upload.sample1Title" as const,
    hintKey: "upload.sample1Hint" as const,
  },
  {
    id: "02-travel-tokyo",
    src: "/demo/02-travel-tokyo.mp4",
    fileName: "voice-versa-travel-tokyo.mp4",
    titleKey: "upload.sample2Title" as const,
    hintKey: "upload.sample2Hint" as const,
  },
  {
    id: "03-science-heart",
    src: "/demo/03-science-heart.mp4",
    fileName: "voice-versa-science-heart.mp4",
    titleKey: "upload.sample3Title" as const,
    hintKey: "upload.sample3Hint" as const,
  },
];

export function VideoUploader() {
  const t = useI18n((s) => s.t);
  const [file, setFile] = useState<File | null>(null);
  const [targetLanguage, setTargetLanguage] = useState("Tamil");
  const [extraLanguages, setExtraLanguages] = useState<string[]>([]);
  const [subtitleBurn, setSubtitleBurn] = useState(true);
  const [voiceDubbing, setVoiceDubbing] = useState(true);
  const [lipSync, setLipSync] = useState(false);
  const [keepOriginal, setKeepOriginal] = useState(false);
  const [voiceGender, setVoiceGender] = useState("auto");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [loadingSample, setLoadingSample] = useState<string | null>(null);
  const { uploadFile, progress, uploading } = useUpload();
  const token = useAuthStore((s) => s.token);
  const user = useAuthStore((s) => s.user);
  const navigate = useNavigate();
  const plan = user?.plan ?? "free";
  const maxExtras = plan === "team" ? 7 : plan === "creator" ? 3 : 0;

  const extras = useMemo(() => languages.filter((lang) => lang !== targetLanguage), [targetLanguage]);

  const onDrop = useCallback((accepted: File[]) => {
    if (accepted[0]) {
      setFile(accepted[0]);
      setErrorMessage(null);
    }
  }, []);
  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxSize: 2 * 1024 * 1024 * 1024,
    accept: { "video/*": [] },
    multiple: false
  });

  const toggleExtra = (lang: string) => {
    setExtraLanguages((current) =>
      current.includes(lang) ? current.filter((item) => item !== lang) : [...current, lang].slice(0, Math.max(maxExtras, 0))
    );
  };

  const loadSample = async (sample: (typeof SAMPLE_VIDEOS)[number]) => {
    setErrorMessage(null);
    setLoadingSample(sample.id);
    try {
      const response = await fetch(sample.src);
      if (!response.ok) throw new Error("Could not load the sample video.");
      const blob = await response.blob();
      setFile(new File([blob], sample.fileName, { type: "video/mp4" }));
    } catch {
      setErrorMessage("Could not load the sample video. Please try again.");
    } finally {
      setLoadingSample(null);
    }
  };

  const onSubmit = async () => {
    if (!file) return;
    if (!token) {
      setErrorMessage(t("upload.signInFirst"));
      navigate("/auth");
      return;
    }

    setErrorMessage(null);
    try {
      const fileUrl = await uploadFile(file);
      const job = await createJob({
        source_filename: file.name,
        target_language: targetLanguage,
        target_languages: extraLanguages,
        input_url: fileUrl,
        options: {
          subtitle_burn: subtitleBurn,
          subtitle_format: "srt",
          voice_dubbing: voiceDubbing,
          lip_sync: lipSync,
          keep_original_audio: keepOriginal,
          loudness_normalize: true,
          voice_gender: voiceGender === "auto" ? null : voiceGender
        }
      });
      navigate(`/jobs/${job.id}`);
    } catch (err) {
      setErrorMessage(apiErrorMessage(err, "Upload failed. Please try again."));
    }
  };

  return (
    <div className="space-y-5">
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      <Card padded={false} className="overflow-hidden">
        <div
          {...getRootProps()}
          className={`flex h-full min-h-[280px] cursor-pointer flex-col items-center justify-center px-6 py-12 text-center transition ${
            isDragActive ? "bg-brand-50 dark:bg-brand-500/10" : "hover:bg-surface-muted"
          }`}
        >
          <input {...getInputProps()} />
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
              <path d="M12 16V4m0 0l-4 4m4-4l4 4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="mt-4 text-base font-medium text-text">{isDragActive ? t("upload.dropping") : t("upload.drop")}</p>
          <p className="mt-1 text-sm text-text-muted">{t("upload.limit")}</p>

          {file && (
            <div
              className="mt-5 inline-flex max-w-full items-center gap-3 rounded-xl border border-border bg-surface-muted px-3 py-2 text-left"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-lg bg-brand-600 text-white">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-4 w-4">
                  <path d="M14 4H6a2 2 0 00-2 2v12a2 2 0 002 2h12a2 2 0 002-2v-8" strokeLinecap="round" />
                  <path d="M14 4v6h6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-text">{file.name}</p>
                <p className="text-xs text-text-muted">{formatBytes(file.size)}</p>
              </div>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setFile(null);
                }}
                className="ml-2 rounded-md p-1 text-text-muted hover:bg-surface hover:text-text focus-ring"
                aria-label="Remove file"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="h-4 w-4">
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          )}
        </div>
      </Card>

      <Card>
        <h3 className="text-base font-semibold text-text">{t("upload.options")}</h3>
        <p className="mt-1 text-sm text-text-muted">{t("upload.optionsHint")}</p>

        <div className="mt-5 space-y-5">
          <div>
            <Label htmlFor="target-language">{t("upload.target")}</Label>
            <Select id="target-language" value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)}>
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </Select>
          </div>

          {maxExtras > 0 && (
            <div>
              <Label>{t("upload.moreTargets")}</Label>
              <div className="mt-2 flex max-h-28 flex-wrap gap-1.5 overflow-auto">
                {extras.slice(0, 18).map((lang) => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => toggleExtra(lang)}
                    className={`rounded-full border px-2.5 py-1 text-xs ${
                      extraLanguages.includes(lang)
                        ? "border-brand-600 bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200"
                        : "border-border text-text-muted"
                    }`}
                  >
                    {lang}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <Label htmlFor="voice-gender">{t("upload.gender")}</Label>
            <Select id="voice-gender" value={voiceGender} onChange={(e) => setVoiceGender(e.target.value)}>
              <option value="auto">{t("upload.genderAuto")}</option>
              <option value="female">{t("upload.female")}</option>
              <option value="male">{t("upload.male")}</option>
            </Select>
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-surface-muted px-4 py-3.5">
            <Switch checked={subtitleBurn} onChange={setSubtitleBurn} label={t("upload.burn")} description={t("upload.burnHint")} />
            <div className="divider" />
            <Switch checked={voiceDubbing} onChange={setVoiceDubbing} label={t("upload.dub")} description={t("upload.dubHint")} />
            <div className="divider" />
            <Switch
              checked={lipSync}
              onChange={setLipSync}
              label={t("upload.lipsync")}
              description={t("upload.lipsyncHint")}
              disabled={plan === "free"}
            />
            <div className="divider" />
            <Switch
              checked={keepOriginal}
              onChange={setKeepOriginal}
              label={t("upload.original")}
              description={t("upload.originalHint")}
            />
          </div>

          {uploading && (
            <div>
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-medium text-text">Uploading</span>
                <span className="text-text-muted">{progress}%</span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-brand-600 transition-all" style={{ width: `${progress}%` }} />
              </div>
            </div>
          )}

          {errorMessage && (
            <div className="rounded-lg border border-danger-500/30 bg-danger-50 px-3 py-2 text-sm text-danger-600 dark:bg-danger-500/10">
              {errorMessage}
            </div>
          )}

          <Button onClick={onSubmit} disabled={!file} loading={uploading} size="lg" className="w-full">
            {uploading ? "Uploading..." : t("upload.localize", { lang: targetLanguage })}
          </Button>
        </div>
      </Card>
    </div>

      <div>
        <h3 className="text-base font-semibold text-text">{t("upload.samples")}</h3>
        <p className="mt-1 text-sm text-text-muted">{t("upload.samplesHint")}</p>
        <div className="mt-3 grid gap-3 md:grid-cols-3">
          {SAMPLE_VIDEOS.map((sample) => (
            <Card key={sample.id} className="flex flex-col">
              <video
                src={sample.src}
                className="mb-3 aspect-video w-full rounded-lg bg-black object-cover"
                controls
                playsInline
                preload="metadata"
              />
              <p className="text-sm font-medium text-text">{t(sample.titleKey)}</p>
              <p className="mt-0.5 text-xs text-text-muted">{t(sample.hintKey)} · ~1 min</p>
              <Button
                className="mt-3 w-full"
                variant="secondary"
                size="sm"
                disabled={uploading || loadingSample !== null}
                loading={loadingSample === sample.id}
                onClick={() => void loadSample(sample)}
              >
                {t("upload.sampleUse")}
              </Button>
            </Card>
          ))}
        </div>
      </div>
    </div>
  );
}

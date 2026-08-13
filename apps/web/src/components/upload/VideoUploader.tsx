import { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { useNavigate } from "react-router-dom";
import { createJob } from "../../api/jobs";
import { useUpload } from "../../hooks/useUpload";
import { useAuthStore } from "../../stores/authStore";
import { Button } from "../ui/Button";
import { Card } from "../ui/Card";
import { Label } from "../ui/Label";
import { Select } from "../ui/Select";
import { Switch } from "../ui/Switch";

const languages = [
  "English",
  "Tamil",
  "Hindi",
  "Bengali",
  "Telugu",
  "Malayalam",
  "Kannada",
  "Marathi",
  "Gujarati",
  "Urdu",
  "French",
  "Spanish",
  "German",
  "Italian",
  "Portuguese",
  "Dutch",
  "Polish",
  "Turkish",
  "Russian",
  "Ukrainian",
  "Swedish",
  "Norwegian",
  "Finnish",
  "Japanese",
  "Korean",
  "Chinese",
  "Arabic",
  "Thai",
  "Vietnamese",
  "Indonesian"
];

function formatBytes(bytes: number) {
  if (bytes === 0) return "0 B";
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  return `${(bytes / Math.pow(1024, i)).toFixed(2)} ${sizes[i]}`;
}

export function VideoUploader() {
  const [file, setFile] = useState<File | null>(null);
  const [targetLanguage, setTargetLanguage] = useState("Tamil");
  const [subtitleBurn, setSubtitleBurn] = useState(true);
  const [voiceDubbing, setVoiceDubbing] = useState(true);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const { uploadFile, progress, uploading } = useUpload();
  const token = useAuthStore((s) => s.token);
  const navigate = useNavigate();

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

  const onSubmit = async () => {
    if (!file) return;
    if (!token) {
      setErrorMessage("Please sign in before uploading a video.");
      navigate("/auth");
      return;
    }

    setErrorMessage(null);
    try {
      const fileUrl = await uploadFile(file);
      const job = await createJob({
        source_filename: file.name,
        target_language: targetLanguage,
        input_url: fileUrl,
        options: { subtitle_burn: subtitleBurn, subtitle_format: "srt", voice_dubbing: voiceDubbing, lip_sync: false }
      });
      navigate(`/jobs/${job.id}`);
    } catch (err) {
      const detail = err instanceof Error ? err.message : "Upload failed. Please try again.";
      setErrorMessage(detail);
    }
  };

  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
      {/* Dropzone */}
      <Card padded={false} className="overflow-hidden">
        <div
          {...getRootProps()}
          className={`flex h-full min-h-[280px] cursor-pointer flex-col items-center justify-center px-6 py-12 text-center transition ${
            isDragActive
              ? "bg-brand-50 dark:bg-brand-500/10"
              : "hover:bg-surface-muted"
          }`}
        >
          <input {...getInputProps()} />
          <div className="flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="h-6 w-6">
              <path d="M12 16V4m0 0l-4 4m4-4l4 4" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M4 16v2a2 2 0 002 2h12a2 2 0 002-2v-2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <p className="mt-4 text-base font-medium text-text">
            {isDragActive ? "Drop the video to upload" : "Drag a video here or click to browse"}
          </p>
          <p className="mt-1 text-sm text-text-muted">MP4, MOV, MKV up to 2 GB</p>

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

      {/* Options */}
      <Card>
        <h3 className="text-base font-semibold text-text">Localization options</h3>
        <p className="mt-1 text-sm text-text-muted">Pick the target language and processing options for your video.</p>

        <div className="mt-5 space-y-5">
          <div>
            <Label htmlFor="target-language">Target language</Label>
            <Select id="target-language" value={targetLanguage} onChange={(e) => setTargetLanguage(e.target.value)}>
              {languages.map((lang) => (
                <option key={lang} value={lang}>
                  {lang}
                </option>
              ))}
            </Select>
          </div>

          <div className="space-y-4 rounded-xl border border-border bg-surface-muted px-4 py-3.5">
            <Switch
              checked={subtitleBurn}
              onChange={setSubtitleBurn}
              label="Burn subtitles"
              description="Embed translated subtitles directly into the video frames."
            />
            <div className="divider" />
            <Switch
              checked={voiceDubbing}
              onChange={setVoiceDubbing}
              label="Voice dubbing"
              description="Replace original audio with AI-synthesized voice in the target language."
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
            {uploading ? "Uploading..." : `Localize to ${targetLanguage}`}
          </Button>
        </div>
      </Card>
    </div>
  );
}

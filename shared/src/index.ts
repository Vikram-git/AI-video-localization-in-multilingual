export const languages = [
  "Tamil",
  "Hindi",
  "French",
  "Spanish",
  "German",
  "Japanese",
  "Korean",
  "Chinese",
  "Arabic",
  "English",
  "Portuguese",
  "Italian",
  "Russian",
  "Dutch",
  "Turkish",
  "Polish",
  "Ukrainian",
  "Bengali",
  "Malayalam",
  "Telugu",
  "Kannada",
  "Gujarati",
  "Marathi",
  "Urdu",
  "Thai",
  "Vietnamese",
  "Indonesian",
  "Swedish",
  "Norwegian",
  "Finnish"
];

export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface SharedJob {
  id: string;
  status: JobStatus;
  source_filename: string;
  target_language: string;
  progress: number;
  output_url?: string;
}

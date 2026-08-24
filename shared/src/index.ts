export const languageOptions = [
  { value: "English", label: "English" },
  { value: "Tamil", label: "Tamil" },
  { value: "Hindi", label: "Hindi" },
  { value: "Bengali", label: "Bengali" },
  { value: "Telugu", label: "Telugu" },
  { value: "Malayalam", label: "Malayalam" },
  { value: "Kannada", label: "Kannada" },
  { value: "Marathi", label: "Marathi" },
  { value: "Gujarati", label: "Gujarati" },
  { value: "Urdu", label: "Urdu" },
  { value: "French", label: "French" },
  { value: "Spanish", label: "Spanish" },
  { value: "Spanish (Mexico)", label: "Spanish (Mexico)" },
  { value: "Spanish (Spain)", label: "Spanish (Spain)" },
  { value: "German", label: "German" },
  { value: "Italian", label: "Italian" },
  { value: "Portuguese", label: "Portuguese" },
  { value: "Portuguese (Brazil)", label: "Portuguese (Brazil)" },
  { value: "Portuguese (Portugal)", label: "Portuguese (Portugal)" },
  { value: "Dutch", label: "Dutch" },
  { value: "Polish", label: "Polish" },
  { value: "Turkish", label: "Turkish" },
  { value: "Russian", label: "Russian" },
  { value: "Ukrainian", label: "Ukrainian" },
  { value: "Swedish", label: "Swedish" },
  { value: "Norwegian", label: "Norwegian" },
  { value: "Finnish", label: "Finnish" },
  { value: "Japanese", label: "Japanese" },
  { value: "Korean", label: "Korean" },
  { value: "Chinese", label: "Chinese" },
  { value: "Chinese (Simplified)", label: "Chinese (Simplified)" },
  { value: "Chinese (Traditional)", label: "Chinese (Traditional)" },
  { value: "Arabic", label: "Arabic" },
  { value: "Thai", label: "Thai" },
  { value: "Vietnamese", label: "Vietnamese" },
  { value: "Indonesian", label: "Indonesian" }
];

export const languages = languageOptions.map((item) => item.value);

export type JobStatus = "queued" | "processing" | "completed" | "failed";

export interface SharedJob {
  id: string;
  status: JobStatus;
  source_filename: string;
  target_language: string;
  progress: number;
  output_url?: string;
}

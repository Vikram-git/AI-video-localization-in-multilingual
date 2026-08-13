import { useState } from "react";
import { completeUpload, initUpload } from "../api/upload";

const CHUNK_SIZE = 5 * 1024 * 1024;

/** Turn localhost absolute URLs into same-origin paths (Dev Tunnel safe). */
function resolveChunkUrl(url: string): string {
  try {
    const parsed = new URL(url, window.location.origin);
    if (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") {
      return `${parsed.pathname}${parsed.search}`;
    }
    return parsed.href;
  } catch {
    return url;
  }
}

export function useUpload() {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  const uploadFile = async (file: File) => {
    setUploading(true);
    setProgress(0);
    try {
      const init = await initUpload(file.name, file.size, file.type || "video/mp4");
      const totalChunks = init.chunk_urls.length;
      const parts: Array<{ part_number: number; etag: string }> = [];
      for (let idx = 0; idx < totalChunks; idx++) {
        const start = idx * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, file.size);
        const blob = file.slice(start, end);
        const response = await fetch(resolveChunkUrl(init.chunk_urls[idx]), {
          method: "PUT",
          body: blob,
          headers: { "Content-Type": "application/octet-stream" }
        });
        if (!response.ok) {
          throw new Error(`Chunk upload failed for part ${idx + 1} (HTTP ${response.status})`);
        }
        const etag = response.headers.get("ETag")?.replace(/"/g, "");
        if (!etag) {
          throw new Error(`Missing ETag for uploaded part ${idx + 1}`);
        }
        parts.push({ part_number: idx + 1, etag });
        setProgress(Math.round(((idx + 1) / totalChunks) * 100));
      }
      const completed = await completeUpload(init.upload_id, init.object_key, parts);
      return completed.file_url;
    } finally {
      setUploading(false);
    }
  };

  return { uploadFile, progress, uploading };
}

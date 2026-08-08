import { useState } from "react";
import { initUpload, completeUpload } from "../api/upload";
import { rewriteLocalhost } from "../api/urls";

const CHUNK_SIZE = 5 * 1024 * 1024;

export interface UploadAsset {
  uri: string;
  name: string;
  size: number;
  mimeType?: string | null;
}

export function useUpload() {
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);

  async function uploadFile(asset: UploadAsset): Promise<string> {
    setUploading(true);
    setProgress(0);
    try {
      const contentType = asset.mimeType || "video/mp4";
      const init = await initUpload(asset.name, asset.size, contentType);

      const fetched = await fetch(asset.uri);
      const blob = await fetched.blob();

      const totalChunks = init.chunk_urls.length;
      const parts: Array<{ part_number: number; etag: string }> = [];

      for (let idx = 0; idx < totalChunks; idx++) {
        const start = idx * CHUNK_SIZE;
        const end = Math.min(start + CHUNK_SIZE, asset.size);
        const chunkBlob = blob.slice(start, end);

        const putUrl = rewriteLocalhost(init.chunk_urls[idx]) ?? init.chunk_urls[idx];
        const putResponse = await fetch(putUrl, {
          method: "PUT",
          body: chunkBlob as any,
          headers: { "Content-Type": "application/octet-stream" }
        });

        if (!putResponse.ok) {
          throw new Error(`Chunk upload failed for part ${idx + 1} (HTTP ${putResponse.status})`);
        }

        const rawEtag = putResponse.headers.get("ETag") || putResponse.headers.get("etag");
        const etag = rawEtag ? rawEtag.replace(/"/g, "") : `${idx + 1}`;
        parts.push({ part_number: idx + 1, etag });
        setProgress(Math.round(((idx + 1) / totalChunks) * 100));
      }

      const completed = await completeUpload(init.upload_id, init.object_key, parts);
      return completed.file_url;
    } finally {
      setUploading(false);
    }
  }

  return { uploadFile, progress, uploading };
}

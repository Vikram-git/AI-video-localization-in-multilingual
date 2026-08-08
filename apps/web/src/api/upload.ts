import { api } from "./client";

export async function initUpload(filename: string, totalSize: number, contentType: string) {
  const { data } = await api.post<{ upload_id: string; chunk_urls: string[]; object_key: string }>("/upload/init", {
    filename,
    total_size: totalSize,
    content_type: contentType,
    chunk_size: 5 * 1024 * 1024
  });
  return data;
}

export async function completeUpload(
  upload_id: string,
  object_key: string,
  parts: Array<{ part_number: number; etag: string }>
) {
  const { data } = await api.post<{ file_url: string }>("/upload/complete", { upload_id, object_key, parts });
  return data;
}

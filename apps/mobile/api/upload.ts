import { apiRequest } from "./client";

export interface InitUploadResponse {
  upload_id: string;
  chunk_urls: string[];
  object_key: string;
}

export interface CompleteUploadResponse {
  file_url: string;
}

export function initUpload(filename: string, totalSize: number, contentType: string): Promise<InitUploadResponse> {
  return apiRequest<InitUploadResponse>("/upload/init", {
    method: "POST",
    body: {
      filename,
      total_size: totalSize,
      content_type: contentType,
      chunk_size: 5 * 1024 * 1024
    }
  });
}

export function completeUpload(
  upload_id: string,
  object_key: string,
  parts: Array<{ part_number: number; etag: string }>
): Promise<CompleteUploadResponse> {
  return apiRequest<CompleteUploadResponse>("/upload/complete", {
    method: "POST",
    body: { upload_id, object_key, parts }
  });
}

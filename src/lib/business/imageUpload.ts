// Pure helpers for business image uploads (no React, no network). The server enforces the same rules again (migration 016 + bucket limits).
export const MEDIA_BUCKET = "business-media";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
export type ImageKind = "logo" | "cover" | "experience";
export type ImageExt = "jpg" | "png" | "webp";
export type ImageProblem = "empty" | "size" | "type";

const CONTENT_TYPES: Record<ImageExt, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** The real file type, read from the first bytes (the file name and the browser's "type" can be wrong or faked). */
export function sniffImageType(b: Uint8Array): ImageExt | null {
  if (b.length >= 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47 && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) return "png";
  if (b.length >= 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "jpg";
  if (b.length >= 12 && b[0] === 0x52 && b[1] === 0x49 && b[2] === 0x46 && b[3] === 0x46 && b[8] === 0x57 && b[9] === 0x45 && b[10] === 0x42 && b[11] === 0x50) return "webp";
  return null;
}

export interface FileLike { size: number; slice(start: number, end: number): { arrayBuffer(): Promise<ArrayBuffer> } }
export type FileCheck = { ok: true; ext: ImageExt; contentType: string } | { ok: false; problem: ImageProblem };

export async function checkImageFile(file: FileLike): Promise<FileCheck> {
  if (!file || file.size <= 0) return { ok: false, problem: "empty" };
  if (file.size > MAX_IMAGE_BYTES) return { ok: false, problem: "size" };
  const head = new Uint8Array(await file.slice(0, 16).arrayBuffer());
  const ext = sniffImageType(head);
  if (!ext) return { ok: false, problem: "type" };
  return { ok: true, ext, contentType: CONTENT_TYPES[ext] };
}

/** Storage name: <business_id>/<kind>/<random uuid>.<ext>. The name is generated here, never taken from the file. */
export const buildImagePath = (businessId: string, kind: ImageKind, ext: ImageExt, id: string) => `${businessId}/${kind}/${id}.${ext}`;

/** Our storage name for a saved public URL (used to tidy up the previous image), or null if the URL is not one of ours. */
export function objectPathFromUrl(url: string | null | undefined, businessId: string): string | null {
  if (!url) return null;
  const m = /^https:\/\/[a-z0-9-]{3,40}\.supabase\.co\/storage\/v1\/object\/public\/business-media\/(.+)$/.exec(url);
  if (!m) return null;
  const re = new RegExp(`^${businessId}/(logo|cover|experience)/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\\.(jpg|png|webp)$`);
  return re.test(m[1]) ? m[1] : null;
}

export const problemKey = (p: ImageProblem) => (p === "size" ? "imgErrSize" : p === "empty" ? "imgErrEmpty" : "imgErrType");

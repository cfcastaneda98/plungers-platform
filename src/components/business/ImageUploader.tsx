"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { ImagePlus, Loader2 } from "lucide-react";
import { problemKey, type ImageProblem } from "@/lib/business/imageUpload";

const safeUrl = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);
const PROBLEMS = ["empty", "size", "type"];

/** One image slot: preview, choose/replace, remove. The caller does the actual saving and throws on failure. */
export default function ImageUploader({ url, alt, width, height, canEdit, note, uploadLabel, replaceLabel, onChange }: {
  url: string | null; alt: string; width: number; height: number; canEdit: boolean; note?: string;
  uploadLabel: string; replaceLabel: string; onChange: (file: File | null) => Promise<void>;
}) {
  const t = useTranslations("business");
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const shown = safeUrl(url);

  async function run(file: File | null) {
    setBusy(true); setError(null); setDone(null);
    try { await onChange(file); setDone(file ? t("imgSaved") : t("imgRemoved")); }
    catch (e) {
      const err = e as { code?: string; message?: string };
      setError(
        err.code === "invalid" && PROBLEMS.includes(err.message ?? "") ? t(problemKey(err.message as ImageProblem))
        : err.code === "forbidden" ? t("imgErrForbidden")
        : err.code === "unauthenticated" ? t("imgErrSession")
        : err.code === "rule" || err.code === "changed" ? (err.message || t("imgErrFailed"))
        : t("imgErrFailed"));
    } finally { setBusy(false); if (input.current) input.current.value = ""; }
  }

  const btn = { padding: "0.5rem 0.9rem", borderRadius: 8, border: "1px solid #0f4c4c", background: "#fff", color: "#0f4c4c", fontWeight: 600, cursor: "pointer" } as const;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 8, maxWidth: Math.max(width, 220) }}>
      <div style={{ width, height, borderRadius: 10, background: "#efece4", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {shown ? <img src={shown} alt={alt} style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : <ImagePlus size={24} color="#999" aria-hidden />}
      </div>
      {canEdit && (
        <>
          <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden aria-label={uploadLabel}
            onChange={(e) => { const f = e.target.files?.[0]; if (f) void run(f); }} />
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <button type="button" disabled={busy} onClick={() => input.current?.click()} style={{ ...btn, opacity: busy ? 0.6 : 1 }}>
              {busy ? <><Loader2 size={14} aria-hidden /> {t("imgUploading")}</> : shown ? replaceLabel : uploadLabel}
            </button>
            {shown && <button type="button" disabled={busy} onClick={() => void run(null)} style={{ ...btn, borderColor: "#ccc", color: "#555", opacity: busy ? 0.6 : 1 }}>{t("imgRemove")}</button>}
          </div>
          <span style={{ color: "#777", fontSize: "0.82rem" }}>{note ?? t("imgHint")}</span>
        </>
      )}
      {error && <div role="alert" style={{ color: "#b3261e", fontSize: "0.88rem" }}>{error}</div>}
      {done && !error && <div role="status" style={{ color: "#1b7a4b", fontSize: "0.88rem" }}>{done}</div>}
    </div>
  );
}

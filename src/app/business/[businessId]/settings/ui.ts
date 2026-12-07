import type { CSSProperties } from "react";
import { WorkspaceApiError } from "@/lib/business/types";

// Shared look for the Settings panels (inline styles, like the rest of the dashboard).
export const input: CSSProperties = { width: "100%", padding: "0.65rem 0.8rem", border: "1px solid #cfcfcf", borderRadius: 8, fontSize: "0.95rem", background: "#fff", boxSizing: "border-box" };
export const label: CSSProperties = { display: "block", fontWeight: 600, fontSize: "0.85rem", margin: "0 0 0.3rem", color: "#25403f" };
export const hint: CSSProperties = { margin: "0.3rem 0 0", fontSize: "0.8rem", color: "#666" };
export const primaryBtn: CSSProperties = { background: "#0f766e", color: "#fff", border: 0, borderRadius: 99, padding: "0.65rem 1.4rem", fontWeight: 600, fontSize: "0.9rem", cursor: "pointer" };
export const ghostBtn: CSSProperties = { background: "#fff", color: "#0f3d3e", border: "1px solid #b9c9c7", borderRadius: 99, padding: "0.55rem 1.1rem", fontWeight: 600, fontSize: "0.85rem", cursor: "pointer" };
export const dangerBtn: CSSProperties = { background: "#b3261e", color: "#fff", border: 0, borderRadius: 99, padding: "0.65rem 1.4rem", fontWeight: 600, fontSize: "0.9rem", cursor: "pointer" };
export const disabledStyle: CSSProperties = { opacity: 0.55, cursor: "not-allowed" };
export const row: CSSProperties = { display: "flex", gap: "0.75rem", alignItems: "center", flexWrap: "wrap" };
export const okText: CSSProperties = { color: "#14633a", fontSize: "0.85rem", margin: 0 };
export const badText: CSSProperties = { color: "#a3261c", fontSize: "0.85rem", margin: 0 };
export const subhead: CSSProperties = { margin: "1.25rem 0 0.5rem", fontSize: "0.95rem", fontWeight: 700, color: "#0f3d3e" };

export type ErrorKey = "stErrSession" | "stErrForbidden" | "stErrUnknown";

/** Maps any failure to a translated, non-technical message key. */
export function errorKey(error: unknown): ErrorKey {
  const code = (error as { code?: string } | null)?.code;
  if (code === "unauthenticated") return "stErrSession";
  if (code === "forbidden") return "stErrForbidden";
  return "stErrUnknown";
}

export const isSessionError = (error: unknown) => error instanceof WorkspaceApiError && error.code === "unauthenticated";

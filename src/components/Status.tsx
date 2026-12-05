import type { ReactNode } from "react";

export function Loading({ text = "Đang tính…" }: { text?: string }) {
  return <p className="status loading" role="status">{text}</p>;
}

export function ErrorBox({ error }: { error: unknown }) {
  const msg = error instanceof Error ? error.message : String(error);
  return <p className="status error" role="alert">Lỗi: {msg}</p>;
}

export function Badge({ tone, children }: { tone: "ok" | "warn" | "research" | "info"; children: ReactNode }) {
  return <span className={`badge ${tone}`}>{children}</span>;
}

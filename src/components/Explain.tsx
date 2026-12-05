import type { ReactNode } from "react";

/** Khung "Giải thích cho sinh viên": công thức chính và tài liệu đọc thêm. */
export function Explain({ title = "Giải thích cho sinh viên", children }: { title?: string; children: ReactNode }) {
  return (
    <details className="explain" open>
      <summary>{title}</summary>
      <div className="explain-body">{children}</div>
    </details>
  );
}

export function Formula({ children }: { children: ReactNode }) {
  return <div className="formula">{children}</div>;
}

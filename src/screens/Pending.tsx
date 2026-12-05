export function Pending({ what, step }: { what: string; step: string }) {
  return (
    <section className="card pending">
      <p>
        <b>{what}</b>
      </p>
      <p className="muted">Màn hình đang xây dựng (bước {step} của kế hoạch demo).</p>
    </section>
  );
}

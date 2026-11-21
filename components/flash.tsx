export function Flash({ error, notice }: { error?: string; notice?: string }) {
  if (!error && !notice) return null;
  return <div className={error ? "notice bad" : "notice"}>{error || notice}</div>;
}

export function Pill({ value }: { value: string }) {
  const tone =
    value === "active" || value === "delivered" || value === "in_stock" || value === "refund_confirmed" || value === "paid"
      ? "green"
      : value === "cancelled" || value === "rejected" || value === "out" || value === "failed"
        ? "red"
        : "gold";
  const text = value.replaceAll("_", " ");
  return <span className={`pill ${tone}`}>{text}</span>;
}

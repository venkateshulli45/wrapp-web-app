import Link from "next/link";
import { Flash } from "@/components/flash";
import { taskSnapshot } from "@/lib/staff-data";

export default async function AdminHome({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const tasks = await taskSnapshot();
  const cards = [
    ["New orders", tasks?.new_orders ?? "0", "Require processing", "/admin/orders"],
    ["Orders to pack", tasks?.to_pack ?? "0", "In processing", "/admin/orders"],
    ["Return requests", tasks?.returns_open ?? "0", "Need review", "/admin/returns"],
    ["Low-stock variants", tasks?.low_stock ?? "0", "Check inventory", "/admin/inventory"],
  ];
  return (
    <>
      <div className="eyebrow">WRRAP WEAR · OPERATIONS</div>
      <h1>Overview</h1>
      <p className="muted">Your assigned store operations at a glance.</p>
      <Flash error={query.error} notice={query.notice} />
      <div className="stats">
        {cards.map(([label, value, note]) => (
          <div className="stat" key={label}><span className="muted">{label}</span><b>{value}</b><div className="muted">{note}</div></div>
        ))}
      </div>
      <div className="notice">This login has operational access. Payment gateway setup, operator management, store settings and full financial reports stay with the owner.</div>
      <div className="panel">
        {cards.map(([label, value, note, href]) => (
          <div className="line" key={href + label}><div><b>{label}</b><div className="muted">{note}: {value}</div></div><Link href={href}>Open</Link></div>
        ))}
      </div>
    </>
  );
}

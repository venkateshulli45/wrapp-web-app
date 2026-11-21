import Link from "next/link";
import { taskSnapshot } from "@/lib/staff-data";

export default async function TasksPage() {
  const tasks = await taskSnapshot();
  const items = [
    ["Process new orders", `${tasks?.new_orders ?? 0} orders are waiting`, "/admin/orders"],
    ["Pack processing orders", `${tasks?.to_pack ?? 0} orders are in processing`, "/admin/orders"],
    ["Review returns", `${tasks?.returns_open ?? 0} return cases need attention`, "/admin/returns"],
    ["Check low stock", `${tasks?.low_stock ?? 0} variants are at or below the threshold`, "/admin/inventory"],
    ["Delivery exceptions", `${tasks?.exceptions ?? 0} shipments need follow-up`, "/admin/logistics"],
  ];
  return (
    <>
      <h1>My tasks</h1>
      <p className="muted">Your operational queue, counted from live orders.</p>
      <div className="panel">
        {items.map(([title, detail, href]) => (
          <div className="line" key={title}><div><b>{title}</b><div className="muted">{detail}</div></div><Link href={href}>Go to task</Link></div>
        ))}
      </div>
    </>
  );
}

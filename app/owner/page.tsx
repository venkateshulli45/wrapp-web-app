import Link from "next/link";
import { inr } from "@/lib/format";
import { ownerDashboard } from "@/lib/staff-data";

export default async function OwnerHome() {
  const data = await ownerDashboard();
  const orders = Number(data?.orders ?? 0);
  const parts = [
    ["Delivered", Number(data?.delivered ?? 0)],
    ["Shipped", Number(data?.shipped ?? 0)],
    ["Packed", Number(data?.packed ?? 0)],
    ["Processing", Number(data?.processing ?? 0)],
    ["Placed", Number(data?.placed ?? 0)],
    ["Cancelled", Number(data?.cancelled ?? 0)],
  ];
  return (
    <>
      <div className="eyebrow">WRRAP WEAR · OWNER</div>
      <h1>Dashboard</h1>
      <p className="muted">A snapshot of store performance and operations.</p>
      <div className="stats">
        <div className="stat"><span className="muted">Total sales</span><b>{inr(Number(data?.sales ?? 0))}</b></div>
        <div className="stat"><span className="muted">Orders</span><b>{orders}</b></div>
        <div className="stat"><span className="muted">Customers</span><b>{data?.customers ?? 0}</b></div>
        <div className="stat"><span className="muted">Refunds pending</span><b>{data?.refunds ?? 0}</b></div>
      </div>
      <div className="split">
        <div className="panel">
          <h3>Order status</h3>
          {parts.map(([name, count]) => (
            <div key={String(name)}>
              <div className="line"><span>{name}</span><b>{count}</b></div>
              <div style={{ height: 8, background: "#f0f1f3", borderRadius: 8 }}>
                <div style={{ width: `${orders ? Math.round((Number(count) / orders) * 100) : 0}%`, height: "100%", background: "#c8a66a", borderRadius: 8 }} />
              </div>
            </div>
          ))}
        </div>
        <div className="panel">
          <h3>Needs attention</h3>
          <div className="line"><span>Refund requests</span><Link href="/owner/returns">{data?.refunds ?? 0} open</Link></div>
          <div className="line"><span>Orders to process</span><Link href="/owner/orders">{data?.placed ?? 0} placed</Link></div>
          <div className="line"><span>Catalogue approvals</span><Link href="/owner/products">Review</Link></div>
        </div>
      </div>
    </>
  );
}

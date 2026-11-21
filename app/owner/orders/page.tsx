import Link from "next/link";
import { Pill } from "@/components/flash";
import { inr, when } from "@/lib/format";
import { adminOrders } from "@/lib/staff-data";

export default async function OwnerOrders({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const query = await searchParams;
  const orders = await adminOrders(query.q);
  return (
    <>
      <div className="line"><h1>Orders</h1><a className="btn" href="/owner/orders/export">Export orders</a></div>
      <p className="muted">Purchases, payment type and fulfilment status.</p>
      <form action="/owner/orders" className="tools" style={{ marginBottom: 12 }}>
        <input name="q" defaultValue={query.q} placeholder="Search orders" />
        <button className="btn" type="submit">Search</button>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Total</th><th>Payment</th><th>Status</th></tr></thead>
          <tbody>
            {orders.length === 0 ? <tr><td colSpan={6} className="empty">No orders yet.</td></tr> : orders.map((order) => (
              <tr key={order.order_number}>
                <td><b>{order.order_number}</b></td>
                <td>{order.ship_name}</td>
                <td>{when(order.placed_at)}</td>
                <td>{inr(order.total_paise)}</td>
                <td>{order.payment_method}</td>
                <td><Pill value={order.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">Fulfilment updates are made in the App-Admin console. <Link href="/admin">Open operations</Link> if you are also signed in as staff. This owner login stays on the owner console.</p>
    </>
  );
}

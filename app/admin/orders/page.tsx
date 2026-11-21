import Link from "next/link";
import { Flash, Pill } from "@/components/flash";
import { inr, when } from "@/lib/format";
import { guardAdmin } from "@/lib/guards";
import { adminOrders } from "@/lib/staff-data";

export default async function AdminOrders({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; error?: string; notice?: string }>;
}) {
  await guardAdmin("canOrders");
  const query = await searchParams;
  const orders = await adminOrders(query.q);
  return (
    <>
      <h1>Orders</h1>
      <p className="muted">Review orders and open one to move it through fulfilment.</p>
      <Flash error={query.error} notice={query.notice} />
      <form action="/admin/orders" className="tools" style={{ marginBottom: 12 }}>
        <input name="q" defaultValue={query.q} placeholder="Search order, name or mobile" />
        <button className="btn" type="submit">Search</button>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Date</th><th>Amount</th><th>Payment</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {orders.length === 0 ? <tr><td colSpan={7} className="empty">No orders yet.</td></tr> : orders.map((order) => (
              <tr key={order.order_number}>
                <td><b>{order.order_number}</b></td>
                <td>{order.ship_name}<div className="muted">{order.ship_phone}</div></td>
                <td>{when(order.placed_at)}</td>
                <td>{inr(order.total_paise)}</td>
                <td>{order.payment_method}</td>
                <td><Pill value={order.status} /></td>
                <td><Link href={`/admin/orders/${order.order_number}`}>Update</Link></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

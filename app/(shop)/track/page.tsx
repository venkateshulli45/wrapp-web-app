import Link from "next/link";
import { redirect } from "next/navigation";
import { Pill } from "@/components/flash";
import { inr, when } from "@/lib/format";
import { listMyOrders } from "@/lib/orders";
import { getSession } from "@/lib/session";

export default async function TrackPage() {
  const session = await getSession();
  if (!session || session.role !== "customer") redirect("/login?next=/track");
  const orders = await listMyOrders(session.userId);
  return (
    <section className="page">
      <div className="muted">WRRAP WEAR / ORDER TRACKING</div>
      <h1>Track your order</h1>
      <p className="muted">Orders placed with this mobile number on this store.</p>
      {orders.length === 0 ? (
        <div className="empty">
          <h2>No orders found</h2>
          <Link className="btn solid" href="/shop">Start shopping</Link>
        </div>
      ) : orders.map((order) => (
        <article className="panel" key={order.order_number} style={{ marginBottom: 12 }}>
          <div className="line">
            <b>Order {order.order_number}</b>
            <Pill value={order.status} />
          </div>
          <p className="muted">Placed {when(order.placed_at)} · {order.payment_method} · {inr(order.total_paise)}</p>
          <p>Delivery address name: {order.ship_name}</p>
          <Link href={`/order/${order.order_number}`}>View order</Link>
        </article>
      ))}
    </section>
  );
}

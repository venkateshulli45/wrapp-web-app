import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { cancelOrder, requestReturn } from "@/app/actions/store";
import { Flash } from "@/components/flash";
import { inr, label, when } from "@/lib/format";
import { getOrder, ORDER_FLOW } from "@/lib/orders";
import { getSession } from "@/lib/session";

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "customer") redirect("/login?next=/track");
  const { orderNumber } = await params;
  const query = await searchParams;
  const order = await getOrder(orderNumber, session.userId);
  if (!order) notFound();
  const currentIndex = ORDER_FLOW.indexOf(order.status as (typeof ORDER_FLOW)[number]);
  return (
    <section className="page">
      <div className="eyebrow">Thank you</div>
      <h1>Order {order.order_number}</h1>
      <Flash error={query.error} notice={query.notice} />
      {order.status === "cancelled" ? <div className="notice">This order is cancelled. Reserved stock has been released.</div> : (
        <div className="steps">
          {ORDER_FLOW.map((step, index) => (
            <div key={step} className={`step ${index <= currentIndex ? "on" : ""}`}>{label(step)}</div>
          ))}
        </div>
      )}
      <p className="muted">Placed {when(order.placed_at)} · {label(order.payment_method)} · {label(order.payment_status)}</p>
      {order.shipment?.tracking_ref ? <p>Tracking {order.shipment.courier} · {order.shipment.tracking_ref}</p> : <p className="muted">Live courier tracking appears after the order is shipped.</p>}
      <div className="split">
        <div>
          {order.items.map((item) => (
            <div className="line" key={`${item.sku}-${item.size}`}>
              <span>{item.product_name} · {item.size} × {item.qty}</span>
              <b>{inr(item.line_total_paise)}</b>
            </div>
          ))}
          <div className="line"><span>Subtotal</span><b>{inr(order.subtotal_paise)}</b></div>
          <div className="line"><span>Discount</span><b>−{inr(order.discount_paise)}</b></div>
          <div className="line"><span>Shipping</span><b>{inr(order.shipping_paise)}</b></div>
          <div className="line"><span>Total</span><b>{inr(order.total_paise)}</b></div>
        </div>
        <aside className="panel">
          <h3>Delivery address</h3>
          <p>{order.ship_name}<br />{order.ship_line1}<br />{order.ship_city}, {order.ship_state} {order.ship_pin}<br />{order.ship_phone}</p>
          {(order.status === "placed" || order.status === "processing") && (
            <form action={cancelOrder}>
              <input type="hidden" name="orderNumber" value={order.order_number} />
              <button className="btn" type="submit">Cancel order</button>
            </form>
          )}
          {order.status === "delivered" && order.returns.length === 0 ? (
            <form action={requestReturn}>
              <input type="hidden" name="orderNumber" value={order.order_number} />
              <div className="field">
                <label>Reason</label>
                <select name="reason" required>
                  <option value="">Choose</option>
                  <option>Size issue</option>
                  <option>Damaged item</option>
                  <option>Wrong product</option>
                  <option>Changed my mind</option>
                </select>
              </div>
              <div className="field"><label>Details</label><textarea name="details" rows={3} /></div>
              <button className="btn solid" type="submit">Request a return</button>
            </form>
          ) : null}
          {order.returns.map((item) => (
            <p key={item.return_number}>{item.return_number}: {label(item.pickup_status)} · {label(item.refund_status)}</p>
          ))}
        </aside>
      </div>
      <p><Link href="/track">All orders</Link></p>
    </section>
  );
}

import { notFound } from "next/navigation";
import { updateOrderStatus } from "@/app/actions/staff";
import { Flash, Pill } from "@/components/flash";
import { PrintButton } from "@/components/print-button";
import { inr, label, when } from "@/lib/format";
import { guardAdmin } from "@/lib/guards";
import { getOrder, NEXT_STATUS } from "@/lib/orders";

export default async function AdminOrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ orderNumber: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await guardAdmin("canOrders");
  const { orderNumber } = await params;
  const query = await searchParams;
  const order = await getOrder(orderNumber);
  if (!order) notFound();
  const next = NEXT_STATUS[order.status] ?? [];
  return (
    <>
      <div className="line">
        <h1>Order {order.order_number}</h1>
        <PrintButton />
      </div>
      <Flash error={query.error} notice={query.notice} />
      <p>{order.ship_name} · {order.ship_phone} · <Pill value={order.status} /></p>
      <p>{order.ship_line1}, {order.ship_city}, {order.ship_state} {order.ship_pin}</p>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Item</th><th>Size</th><th>Qty</th><th>Amount</th></tr></thead>
          <tbody>
            {order.items.map((item) => (
              <tr key={`${item.sku}-${item.size}`}><td>{item.product_name}</td><td>{item.size}</td><td>{item.qty}</td><td>{inr(item.line_total_paise)}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
      <p>Total {inr(order.total_paise)} · {label(order.payment_method)} · {label(order.payment_status)}</p>
      {order.shipment ? <p>Shipment {order.shipment.courier} {order.shipment.tracking_ref} · {label(order.shipment.status)}</p> : null}
      <div className="noprint">
        {next.length === 0 ? <div className="notice">This order has no further fulfilment step.</div> : (
          <form action={updateOrderStatus} className="panel">
            <input type="hidden" name="orderNumber" value={order.order_number} />
            <div className="field">
              <label>Next status</label>
              <select name="status">{next.map((status) => <option key={status} value={status}>{label(status)}</option>)}</select>
            </div>
            <div className="field"><label>Tracking reference, required to ship</label><input name="tracking" placeholder="DLV..." /></div>
            <div className="field"><label>Note</label><input name="note" /></div>
            <div className="notice">Choose the next real step only. Shipment is created when the order is marked shipped.</div>
            <button className="btn solid" type="submit">Update order</button>
          </form>
        )}
      </div>
      <div className="muted">Placed {when(order.placed_at)}</div>
    </>
  );
}

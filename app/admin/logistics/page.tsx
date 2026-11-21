import { Pill } from "@/components/flash";
import { when } from "@/lib/format";
import { guardAdmin } from "@/lib/guards";
import { shipmentRows } from "@/lib/staff-data";

export default async function AdminLogistics() {
  await guardAdmin("canLogistics");
  const rows = await shipmentRows();
  return (
    <>
      <h1>Logistics</h1>
      <div className="notice">Delhivery live booking is not connected. A shipment row is created when an order is marked shipped, and the tracking reference is stored here.</div>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Courier</th><th>Tracking</th><th>Status</th><th>Updated</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={6} className="empty">No shipments yet.</td></tr> : rows.map((row) => (
              <tr key={row.order_number}>
                <td>{row.order_number}</td>
                <td>{row.ship_name}</td>
                <td>{row.courier}</td>
                <td>{row.tracking_ref}</td>
                <td><Pill value={row.status} /></td>
                <td>{row.last_event_at ? when(row.last_event_at) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="muted">Shipments appear after an order is marked shipped.</p>
    </>
  );
}

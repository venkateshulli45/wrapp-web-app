import { Pill } from "@/components/flash";
import { shipmentRows } from "@/lib/staff-data";

export default async function OwnerLogistics() {
  const rows = await shipmentRows();
  return (
    <>
      <h1>Logistics</h1>
      <div className="notice">Delhivery credentials are not stored yet. Shipments below are the ones operations marked as shipped.</div>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Order</th><th>Customer</th><th>Courier</th><th>Tracking</th><th>Status</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={5} className="empty">No shipments.</td></tr> : rows.map((row) => (
              <tr key={row.order_number}><td>{row.order_number}</td><td>{row.ship_name}</td><td>{row.courier}</td><td>{row.tracking_ref}</td><td><Pill value={row.status} /></td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

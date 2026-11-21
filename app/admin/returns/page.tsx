import { updateReturn } from "@/app/actions/staff";
import { Flash, Pill } from "@/components/flash";
import { guardAdmin } from "@/lib/guards";
import { returnRows } from "@/lib/staff-data";

export default async function AdminReturns({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await guardAdmin("canReturns");
  const query = await searchParams;
  const rows = await returnRows();
  return (
    <>
      <h1>Returns and refunds</h1>
      <p className="muted">Record pickup and hand a verified pickup to the owner. Refund confirmation stays with the owner. The three-hour target starts after pickup is confirmed.</p>
      <Flash error={query.error} notice={query.notice} />
      <div className="tablewrap">
        <table>
          <thead><tr><th>Request</th><th>Order</th><th>Customer</th><th>Reason</th><th>Pickup</th><th>Refund</th><th></th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={7} className="empty">No returns.</td></tr> : rows.map((row) => (
              <tr key={row.id}>
                <td><b>{row.return_number}</b></td>
                <td>{row.order_number}</td>
                <td>{row.ship_name}</td>
                <td>{row.reason}</td>
                <td><Pill value={row.pickup_status} /></td>
                <td><Pill value={row.refund_status} /></td>
                <td>
                  <form action={updateReturn} style={{ display: "flex", gap: 6 }}>
                    <input type="hidden" name="id" value={row.id} />
                    <select name="pickup" defaultValue={row.pickup_status}>
                      <option value="waiting_pickup">Waiting pickup</option>
                      <option value="scheduled">Scheduled</option>
                      <option value="picked_up">Picked up</option>
                      <option value="pickup_failed">Pickup failed</option>
                    </select>
                    <button className="btn" type="submit">Save</button>
                  </form>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

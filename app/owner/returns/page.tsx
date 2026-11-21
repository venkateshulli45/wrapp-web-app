import { decideRefund } from "@/app/actions/staff";
import { Flash, Pill } from "@/components/flash";
import { inr } from "@/lib/format";
import { returnRows } from "@/lib/staff-data";

export default async function OwnerReturns({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const rows = await returnRows();
  return (
    <>
      <h1>Returns and refunds</h1>
      <div className="notice">Confirm a refund only after pickup is recorded. The amount is stored in paise-accurate rupees and the order payment status becomes refunded.</div>
      <Flash error={query.error} notice={query.notice} />
      <div className="tablewrap">
        <table>
          <thead><tr><th>Request</th><th>Order</th><th>Reason</th><th>Pickup</th><th>Refund</th><th>Decision</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={6} className="empty">No returns.</td></tr> : rows.map((row) => (
              <tr key={row.id}>
                <td>{row.return_number}</td>
                <td>{row.order_number}<div className="muted">{row.ship_name}</div></td>
                <td>{row.reason}</td>
                <td><Pill value={row.pickup_status} /></td>
                <td><Pill value={row.refund_status} /></td>
                <td>
                  {row.refund_status === "refund_confirmed" || row.refund_status === "rejected" ? (
                    row.refund_amount_paise !== null ? inr(row.refund_amount_paise) : "Closed"
                  ) : (
                    <form action={decideRefund} style={{ display: "grid", gap: 6 }}>
                      <input type="hidden" name="id" value={row.id} />
                      <input name="amount" type="number" min={0} step="1" defaultValue={Math.round(row.total_paise / 100)} style={{ width: 100 }} />
                      <div style={{ display: "flex", gap: 6 }}>
                        <button className="btn solid" name="decision" value="confirm" type="submit">Confirm</button>
                        <button className="btn" name="decision" value="reject" type="submit">Reject</button>
                      </div>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

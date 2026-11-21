import { when } from "@/lib/format";
import { auditRows } from "@/lib/staff-data";

export default async function AuditPage() {
  const rows = await auditRows();
  return (
    <>
      <h1>Audit log</h1>
      <p className="muted">Sensitive catalogue, order, stock, coupon and settings changes.</p>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Time</th><th>Actor</th><th>Action</th><th>Module</th><th>Record</th><th>Result</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={6} className="empty">No audit events yet.</td></tr> : rows.map((row, index) => (
              <tr key={`${row.created_at}-${index}`}>
                <td>{when(row.created_at)}</td>
                <td>{row.actor}</td>
                <td>{row.action}</td>
                <td>{row.module}</td>
                <td>{row.entity_id}</td>
                <td>{row.result}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

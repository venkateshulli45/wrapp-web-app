import { inr } from "@/lib/format";
import { guardAdmin } from "@/lib/guards";
import { customerRows } from "@/lib/staff-data";

export default async function AdminCustomers() {
  await guardAdmin("canCustomers");
  const rows = await customerRows();
  return (
    <>
      <h1>Customers</h1>
      <p className="muted">Contact details for order support.</p>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Name</th><th>Mobile</th><th>Orders</th><th>Lifetime spend</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={4} className="empty">No customers yet.</td></tr> : rows.map((row) => (
              <tr key={row.id}><td>{row.full_name}</td><td>{row.phone}</td><td>{row.orders}</td><td>{inr(Number(row.spent))}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

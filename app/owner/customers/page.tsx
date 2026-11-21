import { inr } from "@/lib/format";
import { customerRows } from "@/lib/staff-data";

export default async function OwnerCustomers() {
  const rows = await customerRows();
  return (
    <>
      <h1>Customers</h1>
      <p className="muted">Profiles, contact details and purchase history.</p>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Name</th><th>Mobile</th><th>Email</th><th>Orders</th><th>Lifetime spend</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td>{row.full_name}</td>
                <td>{row.phone}</td>
                <td>{row.email || "—"}</td>
                <td>{row.orders}</td>
                <td>{inr(Number(row.spent))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

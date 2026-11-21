import { saveOperator } from "@/app/actions/staff";
import { Flash, Pill } from "@/components/flash";
import { operators } from "@/lib/staff-data";

export default async function OperatorsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const rows = await operators();
  return (
    <>
      <h1>App-Admins</h1>
      <p className="muted">Create operator accounts and assign least-privilege access.</p>
      <Flash error={query.error} notice={query.notice} />
      <form action={saveOperator} className="panel" style={{ marginBottom: 16 }}>
        <div className="formgrid">
          <div className="field"><label>Name</label><input name="name" required /></div>
          <div className="field"><label>Email</label><input name="email" type="email" required /></div>
          <div className="field"><label>Password</label><input name="password" type="password" minLength={8} required /></div>
        </div>
        <div className="chips" style={{ justifyContent: "flex-start" }}>
          <label className="chip"><input type="checkbox" name="canProducts" /> Products</label>
          <label className="chip"><input type="checkbox" name="canInventory" /> Inventory</label>
          <label className="chip"><input type="checkbox" name="canOrders" /> Orders</label>
          <label className="chip"><input type="checkbox" name="canReturns" /> Returns</label>
          <label className="chip"><input type="checkbox" name="canCustomers" /> Customers</label>
          <label className="chip"><input type="checkbox" name="canLogistics" /> Logistics</label>
        </div>
        <button className="btn solid" type="submit">Add App-Admin</button>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Operator</th><th>Email</th><th>Access</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((row) => {
              const access = [
                row.can_products ? "Products" : "",
                row.can_inventory ? "Inventory" : "",
                row.can_orders ? "Orders" : "",
                row.can_returns ? "Returns" : "",
                row.can_customers ? "Customers" : "",
                row.can_logistics ? "Logistics" : "",
              ].filter(Boolean).join(", ");
              return (
                <tr key={row.id}>
                  <td>{row.full_name}</td>
                  <td>{row.email}</td>
                  <td>{access || "None"}</td>
                  <td><Pill value={row.status} /></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

import { adjustStock } from "@/app/actions/staff";
import { Flash, Pill } from "@/components/flash";
import { guardAdmin } from "@/lib/guards";
import { inventoryRows } from "@/lib/staff-data";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await guardAdmin("canInventory");
  const query = await searchParams;
  const rows = await inventoryRows();
  return (
    <>
      <h1>Inventory</h1>
      <p className="muted">Update available quantities by size. Low stock is at or below the threshold.</p>
      <Flash error={query.error} notice={query.notice} />
      <div className="tablewrap">
        <table>
          <thead><tr><th>Product</th><th>SKU</th><th>Size</th><th>Available</th><th>Status</th><th>Adjust</th></tr></thead>
          <tbody>
            {rows.map((row) => {
              const state = row.stock_qty === 0 ? "out" : row.stock_qty <= row.low_stock_threshold ? "low" : "in_stock";
              return (
                <tr key={row.id}>
                  <td><b>{row.product_name}</b><div className="muted">{row.color}</div></td>
                  <td>{row.sku}</td>
                  <td>{row.size}</td>
                  <td>{row.stock_qty}</td>
                  <td><Pill value={state === "in_stock" ? "in_stock" : state === "out" ? "out" : "low"} /></td>
                  <td>
                    <form action={adjustStock} style={{ display: "flex", gap: 6 }}>
                      <input type="hidden" name="variantId" value={row.id} />
                      <input name="stock" type="number" min={0} defaultValue={row.stock_qty} style={{ width: 80 }} />
                      <input name="note" placeholder="Note" style={{ width: 140 }} />
                      <button className="btn" type="submit">Save</button>
                    </form>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </>
  );
}

import { adjustStock } from "@/app/actions/staff";
import { Flash, Pill } from "@/components/flash";
import { inventoryRows } from "@/lib/staff-data";

export default async function OwnerInventory({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const rows = await inventoryRows();
  return (
    <>
      <h1>Inventory and sizes</h1>
      <p className="muted">Available stock by colour and size.</p>
      <Flash error={query.error} notice={query.notice} />
      <div className="tablewrap">
        <table>
          <thead><tr><th>Product</th><th>SKU</th><th>Size</th><th>Available</th><th>Threshold</th><th>Status</th><th></th></tr></thead>
          <tbody>
            {rows.map((row) => {
              const state = row.stock_qty === 0 ? "out" : row.stock_qty <= row.low_stock_threshold ? "low" : "in_stock";
              return (
                <tr key={row.id}>
                  <td>{row.product_name}</td>
                  <td>{row.sku}</td>
                  <td>{row.size}</td>
                  <td>{row.stock_qty}</td>
                  <td>{row.low_stock_threshold}</td>
                  <td><Pill value={state} /></td>
                  <td>
                    <form action={adjustStock} style={{ display: "flex", gap: 6 }}>
                      <input type="hidden" name="variantId" value={row.id} />
                      <input name="stock" type="number" min={0} defaultValue={row.stock_qty} style={{ width: 80 }} />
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

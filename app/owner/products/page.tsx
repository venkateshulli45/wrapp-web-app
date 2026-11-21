import { decideProduct } from "@/app/actions/staff";
import { Flash, Pill } from "@/components/flash";
import { ProductForm } from "@/components/product-form";
import { listCategories } from "@/lib/data";
import { inr } from "@/lib/format";
import { adminProducts } from "@/lib/staff-data";

export default async function OwnerProducts({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const [products, categories] = await Promise.all([adminProducts(), listCategories()]);
  const pending = products.filter((product) => product.status === "pending_approval");
  return (
    <>
      <h1>Products</h1>
      <p className="muted">Create the catalogue and approve what App-Admin submits.</p>
      <Flash error={query.error} notice={query.notice} />
      {pending.length > 0 ? (
        <div className="panel" style={{ marginBottom: 16 }}>
          <h3>Waiting for approval</h3>
          {pending.map((product) => (
            <div className="line" key={product.id}>
              <span>{product.name} · {product.sku}</span>
              <span>
                <form action={decideProduct} style={{ display: "inline" }}>
                  <input type="hidden" name="sku" value={product.sku} />
                  <input type="hidden" name="decision" value="approve" />
                  <button className="btn solid" type="submit">Approve</button>
                </form>
                <form action={decideProduct} style={{ display: "inline", marginLeft: 8 }}>
                  <input type="hidden" name="sku" value={product.sku} />
                  <input type="hidden" name="decision" value="draft" />
                  <button className="btn" type="submit">Send back</button>
                </form>
              </span>
            </div>
          ))}
        </div>
      ) : null}
      <ProductForm categories={categories} owner />
      <div className="tablewrap">
        <table>
          <thead><tr><th>Product</th><th>SKU</th><th>Price</th><th>MRP</th><th>Stock</th><th>Status</th></tr></thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td><b>{product.name}</b></td>
                <td>{product.sku}</td>
                <td>{inr(product.sale_paise)}</td>
                <td>{inr(product.mrp_paise)}</td>
                <td>{product.stock}</td>
                <td><Pill value={product.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

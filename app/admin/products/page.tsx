import { Flash, Pill } from "@/components/flash";
import { ProductForm } from "@/components/product-form";
import { listCategories } from "@/lib/data";
import { inr } from "@/lib/format";
import { guardAdmin } from "@/lib/guards";
import { adminProducts } from "@/lib/staff-data";

export default async function AdminProducts({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  await guardAdmin("canProducts");
  const query = await searchParams;
  const [products, categories] = await Promise.all([adminProducts(), listCategories()]);
  return (
    <>
      <h1>Products</h1>
      <p className="muted">View catalogue details and submit product updates.</p>
      <Flash error={query.error} notice={query.notice} />
      <ProductForm categories={categories} />
      <div className="tablewrap">
        <table>
          <thead><tr><th>Product</th><th>SKU</th><th>Category</th><th>Price</th><th>Stock</th><th>Status</th></tr></thead>
          <tbody>
            {products.map((product) => (
              <tr key={product.id}>
                <td><b>{product.name}</b></td>
                <td>{product.sku}</td>
                <td>{product.category}</td>
                <td>{inr(product.sale_paise)}</td>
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

import Link from "next/link";
import { notFound } from "next/navigation";
import { addToCart, toggleWish } from "@/app/actions/store";
import { Flash } from "@/components/flash";
import { getProduct, getSettings, wishlistIds } from "@/lib/data";
import { discountPercent, inr } from "@/lib/format";
import { getSession } from "@/lib/session";

const GUIDES: Record<string, [string, string][]> = {
  "t-shirts": [["S", "36–38 in"], ["M", "38–40 in"], ["L", "40–42 in"], ["XL", "42–44 in"]],
  shirts: [["S", "36–38 in"], ["M", "38–40 in"], ["L", "40–42 in"], ["XL", "42–44 in"]],
  hoodies: [["M", "38–40 in"], ["L", "40–42 in"], ["XL", "42–44 in"]],
  bottoms: [["30", "30 waist"], ["32", "32 waist"], ["34", "34 waist"], ["36", "36 waist"]],
};

export default async function ProductPage({
  params,
  searchParams,
}: {
  params: Promise<{ sku: string }>;
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const { sku } = await params;
  const query = await searchParams;
  const product = await getProduct(sku);
  if (!product) notFound();
  const [settings, session] = await Promise.all([getSettings(), getSession()]);
  const wished = session?.role === "customer" ? (await wishlistIds(session.userId)).has(product.id) : false;
  const off = discountPercent(product.mrpPaise, product.salePaise);
  const guide = GUIDES[product.categorySlug] ?? GUIDES["t-shirts"];
  return (
    <section className="page">
      <div className="muted">HOME / {product.category.toUpperCase()} / {product.name.toUpperCase()}</div>
      <Flash error={query.error} notice={query.notice} />
      <div className="detail" style={{ marginTop: 18 }}>
        <div className="detail-photo">
          {product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : null}
        </div>
        <div>
          <div className="eyebrow">{product.category} · {product.sku}</div>
          <h1 style={{ fontSize: 46, margin: "8px 0" }}>{product.name}</h1>
          <div className="price" style={{ fontSize: 18 }}>
            <del>{inr(product.mrpPaise)}</del> <b>{inr(product.salePaise)}</b>
            {off ? <span className="off">{off}% OFF</span> : null}
          </div>
          <p>{product.description}</p>
          <p><b>Colour</b><br />{product.color}</p>
          {product.fitNote ? <p className="muted">{product.fitNote}</p> : null}
          <form action={addToCart}>
            <input type="hidden" name="sku" value={product.sku} />
            <div className="field">
              <label>Select size</label>
              <div className="sizes">
                {product.variants.map((variant) => (
                  <label key={variant.id} className="size">
                    <input type="radio" name="variantId" value={variant.id} disabled={variant.stock === 0} required />
                    {variant.size}
                  </label>
                ))}
              </div>
            </div>
            <button className="btn solid" type="submit">Add to bag</button>
          </form>
          <form action={toggleWish} style={{ marginTop: 10 }}>
            <input type="hidden" name="productId" value={product.id} />
            <input type="hidden" name="back" value={`/product/${product.sku}`} />
            <button className="btn" type="submit">{wished ? "♥ Wishlisted" : "♡ Wishlist"}</button>
          </form>
          <div className="muted" style={{ marginTop: 18 }}>Secure checkout · Prepaid and cash on delivery</div>
          <div className="muted">Delivery tracking available after dispatch</div>
          {settings.openBox ? <div className="muted">Open-box delivery is available on eligible shipments.</div> : null}
          <div style={{ marginTop: 16 }}><b>Fabric</b> · {product.fabric}</div>
          <div><b>Wash and care</b> · {product.care}</div>
          <h3>Size guide</h3>
          <table className="guide">
            <tbody>
              {guide.map(([size, measure]) => (
                <tr key={size}><td>{size}</td><td>{measure}</td></tr>
              ))}
            </tbody>
          </table>
          <p><Link href="/policies">Shipping and returns</Link></p>
        </div>
      </div>
    </section>
  );
}

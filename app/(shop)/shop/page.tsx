import Link from "next/link";
import { Flash } from "@/components/flash";
import { ProductCardView } from "@/components/product-card";
import { listProducts, wishlistIds } from "@/lib/data";
import { getSession } from "@/lib/session";

const groups = [
  ["all", "All"],
  ["new", "New arrivals"],
  ["best", "Best sellers"],
  ["t-shirts", "T-shirts"],
  ["shirts", "Shirts"],
  ["hoodies", "Hoodies"],
  ["bottoms", "Bottoms"],
] as const;

export default async function ShopPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; group?: string; sort?: string; error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const [products, session] = await Promise.all([
    listProducts(query),
    getSession(),
  ]);
  const wished = session?.role === "customer" ? await wishlistIds(session.userId) : new Set<string>();
  const title = groups.find((group) => group[0] === query.group)?.[1] ?? "Shop all";
  return (
    <section className="page">
      <div className="page-title">
        <div>
          <div className="muted">WRRAP WEAR / COLLECTION</div>
          <h1>{title}</h1>
          <div className="muted">{products.length} pieces</div>
        </div>
      </div>
      <Flash error={query.error} notice={query.notice} />
      <form className="tools" action="/shop" style={{ marginBottom: 18 }}>
        <input name="q" defaultValue={query.q} placeholder="Search products..." style={{ maxWidth: 280 }} />
        {query.group ? <input type="hidden" name="group" value={query.group} /> : null}
        <select name="sort" defaultValue={query.sort || "featured"}>
          <option value="featured">Featured</option>
          <option value="low">Price: low to high</option>
          <option value="high">Price: high to low</option>
        </select>
        <button className="btn" type="submit">Apply</button>
      </form>
      <div className="chips" style={{ justifyContent: "flex-start" }}>
        {groups.map(([value, name]) => (
          <Link key={value} className={`chip ${(!query.group && value === "all") || query.group === value ? "on" : ""}`} href={value === "all" ? "/shop" : `/shop?group=${value}`}>
            {name}
          </Link>
        ))}
      </div>
      {products.length === 0 ? <div className="empty">No products found.</div> : (
        <div className="grid">
          {products.map((product) => (
            <ProductCardView key={product.id} product={product} wished={wished.has(product.id)} />
          ))}
        </div>
      )}
    </section>
  );
}

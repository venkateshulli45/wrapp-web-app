import Link from "next/link";
import { ProductCardView } from "@/components/product-card";
import { getBanner, listProducts, wishlistIds } from "@/lib/data";
import { getSession } from "@/lib/session";

export default async function HomePage() {
  const [banner, products, session] = await Promise.all([
    getBanner(),
    listProducts({}),
    getSession(),
  ]);
  const wished = session?.role === "customer" ? await wishlistIds(session.userId) : new Set<string>();
  return (
    <>
      <section
        className="hero"
        style={{ backgroundImage: `linear-gradient(90deg, rgba(0,0,0,.55), rgba(0,0,0,.05)), url('${banner?.image_url ?? ""}')` }}
      >
        <div className="hero-copy">
          <div className="eyebrow">{banner?.eyebrow || "THE NEW EVERYDAY"}</div>
          <h1>{banner?.title || "Wear your own rhythm."}</h1>
          <p>{banner?.body}</p>
          <Link className="btn solid" href="/shop" style={{ display: "inline-block", marginTop: 12, background: "white", color: "#171717" }}>
            Explore collection
          </Link>
        </div>
      </section>
      <section className="section wrap">
        <div className="center">
          <div className="eyebrow">Curated for you</div>
          <h2>Shop the collection</h2>
          <p className="muted">Pieces you will reach for, again and again.</p>
        </div>
        <div className="chips">
          <Link className="chip on" href="/shop">All</Link>
          <Link className="chip" href="/shop?group=t-shirts">T-shirts</Link>
          <Link className="chip" href="/shop?group=shirts">Shirts</Link>
          <Link className="chip" href="/shop?group=hoodies">Hoodies</Link>
          <Link className="chip" href="/shop?group=bottoms">Bottoms</Link>
        </div>
        <div className="grid">
          {products.map((product) => (
            <ProductCardView key={product.id} product={product} wished={wished.has(product.id)} />
          ))}
        </div>
      </section>
      <section className="wrap banner">
        <img src="https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1200&q=80" alt="WRRAP WEAR studio" />
        <div>
          <div className="eyebrow">Our philosophy</div>
          <h2>Less, but better.</h2>
          <p className="muted">WRRAP WEAR is built around versatile pieces, considered comfort and a more intentional everyday wardrobe.</p>
          <Link className="btn" href="/shop">Find your fit</Link>
        </div>
      </section>
    </>
  );
}

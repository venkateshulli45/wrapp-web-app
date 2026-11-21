import Link from "next/link";
import { toggleWish } from "@/app/actions/store";
import { discountPercent, inr } from "@/lib/format";
import type { ProductCard } from "@/lib/types";

export function ProductCardView({ product, wished }: { product: ProductCard; wished: boolean }) {
  const off = discountPercent(product.mrpPaise, product.salePaise);
  return (
    <article className="card">
      <div className="photo">
        <Link href={`/product/${product.sku}`}>
          {product.imageUrl ? <img src={product.imageUrl} alt={product.name} /> : <div style={{ height: "100%" }} />}
        </Link>
        {product.isBest ? <span className="tag">BEST SELLER</span> : product.isNew ? <span className="tag">NEW</span> : null}
        <form action={toggleWish}>
          <input type="hidden" name="productId" value={product.id} />
          <input type="hidden" name="back" value="/shop" />
          <button className="heart" type="submit" aria-label="Wishlist">{wished ? "♥" : "♡"}</button>
        </form>
      </div>
      <Link href={`/product/${product.sku}`}><h3>{product.name}</h3></Link>
      <div className="price">
        <del>{inr(product.mrpPaise)}</del>
        <b>{inr(product.salePaise)}</b>
        {off ? <span className="off">{off}% OFF</span> : null}
      </div>
      <div className="muted" style={{ fontSize: 13, marginTop: 4 }}>{product.color}</div>
    </article>
  );
}

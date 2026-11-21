import Link from "next/link";
import { ProductCardView } from "@/components/product-card";
import { listWishlist } from "@/lib/data";
import { getSession } from "@/lib/session";

export default async function WishlistPage() {
  const session = await getSession();
  if (!session || session.role !== "customer") {
    return (
      <section className="page empty">
        <h1>Your wishlist</h1>
        <p>Sign in with your mobile number to save pieces.</p>
        <Link className="btn solid" href="/login?next=/wishlist">Login</Link>
      </section>
    );
  }
  const products = await listWishlist(session.userId);
  return (
    <section className="page">
      <h1>Your wishlist</h1>
      {products.length === 0 ? (
        <div className="empty">
          <h2>Save the pieces you love.</h2>
          <Link className="btn solid" href="/shop">Explore products</Link>
        </div>
      ) : (
        <div className="grid">
          {products.map((product) => <ProductCardView key={product.id} product={product} wished />)}
        </div>
      )}
    </section>
  );
}

import Link from "next/link";
import { applyCoupon, updateQty } from "@/app/actions/store";
import { Flash } from "@/components/flash";
import { quoteCart } from "@/lib/cart";
import { inr } from "@/lib/format";

export default async function CartPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const prepaid = await quoteCart("prepaid");
  const cod = await quoteCart("cod");
  return (
    <section className="page">
      <div className="muted">HOME / YOUR BAG</div>
      <div className="page-title"><h1>Your bag ({prepaid.lines.reduce((sum, line) => sum + line.qty, 0)})</h1></div>
      <Flash error={query.error} notice={query.notice} />
      {prepaid.lines.length === 0 ? (
        <div className="empty">
          <h2>Your bag is waiting.</h2>
          <Link className="btn solid" href="/shop">Continue shopping</Link>
        </div>
      ) : (
        <div className="split">
          <div>
            {prepaid.lines.map((line) => (
              <div className="cart-row" key={line.variantId}>
                {line.imageUrl ? <img src={line.imageUrl} alt="" /> : <div />}
                <div>
                  <b>{line.name}</b>
                  <div className="muted">Size: {line.size} · {line.color}</div>
                  <div>{inr(line.salePaise)}</div>
                  <div className="qty">
                    <form action={updateQty}>
                      <input type="hidden" name="variantId" value={line.variantId} />
                      <input type="hidden" name="qty" value={line.qty - 1} />
                      <button type="submit" aria-label="Decrease">−</button>
                    </form>
                    <span>{line.qty}</span>
                    <form action={updateQty}>
                      <input type="hidden" name="variantId" value={line.variantId} />
                      <input type="hidden" name="qty" value={line.qty + 1} />
                      <button type="submit" aria-label="Increase" disabled={line.qty >= line.stock}>+</button>
                    </form>
                    <form action={updateQty}>
                      <input type="hidden" name="variantId" value={line.variantId} />
                      <input type="hidden" name="qty" value={0} />
                      <button className="btn" type="submit">Remove</button>
                    </form>
                  </div>
                </div>
                <b>{inr(line.salePaise * line.qty)}</b>
              </div>
            ))}
          </div>
          <aside>
            <h3 className="serif">Order summary</h3>
            <form action={applyCoupon} className="field">
              <label htmlFor="code">Promo code</label>
              <div style={{ display: "flex", gap: 8 }}>
                <input id="code" name="code" defaultValue={prepaid.code} placeholder="Enter code" />
                <button className="btn solid" type="submit">Apply</button>
              </div>
            </form>
            {prepaid.couponError ? <div className="notice bad">{prepaid.couponError}</div> : null}
            <div className="line"><span>Subtotal</span><b>{inr(prepaid.subtotal)}</b></div>
            <div className="line"><span>Discount</span><b>−{inr(prepaid.discount)}</b></div>
            <div className="line"><span>Prepaid total</span><b>{inr(prepaid.total)}</b></div>
            <div className="line"><span>Cash on delivery total</span><b>{inr(cod.total)}</b></div>
            <p className="muted">Prepaid orders of {inr(prepaid.settings.freeThresholdPaise)} or more ship free. Other orders pay {inr(prepaid.settings.shippingFeePaise)}.</p>
            <Link className="btn solid" href="/checkout" style={{ display: "inline-block" }}>Proceed to checkout</Link>
          </aside>
        </div>
      )}
    </section>
  );
}

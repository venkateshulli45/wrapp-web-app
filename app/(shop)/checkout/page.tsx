import Link from "next/link";
import { redirect } from "next/navigation";
import { placeOrder } from "@/app/actions/store";
import { Flash } from "@/components/flash";
import { quoteCart } from "@/lib/cart";
import { listAddresses } from "@/lib/data";
import { inr } from "@/lib/format";
import { getSession } from "@/lib/session";

export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const session = await getSession();
  if (!session || session.role !== "customer") redirect("/login?next=/checkout");
  const query = await searchParams;
  const [quote, addresses] = await Promise.all([quoteCart("prepaid"), listAddresses(session.userId)]);
  if (quote.lines.length === 0) redirect("/cart");
  const address = addresses[0];
  const profilePhone = address?.phone ?? "";
  return (
    <section className="page">
      <div className="muted">HOME / BAG / CHECKOUT</div>
      <h1>Checkout</h1>
      <Flash error={query.error} notice={query.notice} />
      <div className="split">
        <form action={placeOrder}>
          <h3>Delivery address</h3>
          <div className="formgrid">
            <div className="field"><label>Full name</label><input name="name" required defaultValue={address?.full_name ?? ""} /></div>
            <div className="field"><label>Mobile number</label><input name="phone" required pattern="[6-9][0-9]{9}" defaultValue={profilePhone} placeholder="10-digit mobile" /></div>
            <div className="field full"><label>Address</label><textarea name="address" required rows={3} defaultValue={address?.line1 ?? ""} /></div>
            <div className="field"><label>City</label><input name="city" required defaultValue={address?.city ?? ""} /></div>
            <div className="field"><label>PIN code</label><input name="pin" required pattern="[0-9]{6}" defaultValue={address?.pin ?? ""} /></div>
            <div className="field full"><label>State</label><input name="state" required defaultValue={address?.state ?? ""} /></div>
          </div>
          <h3>Payment method</h3>
          <label><input type="radio" name="payment" value="prepaid" defaultChecked /> Prepaid payment</label>
          <label style={{ marginLeft: 16 }}><input type="radio" name="payment" value="cod" /> Cash on delivery</label>
          <div className="notice">Demo checkout. Prepaid is recorded as paid without a payment gateway. Cash on delivery is collected when the order arrives. A 6-digit PIN is accepted for delivery.</div>
          <button className="btn solid" type="submit">Place order</button>
        </form>
        <aside>
          <h3 className="serif">Order summary</h3>
          {quote.lines.map((line) => (
            <div className="line" key={line.variantId}><span>{line.name} · {line.size} × {line.qty}</span><b>{inr(line.salePaise * line.qty)}</b></div>
          ))}
          <div className="line"><span>Subtotal</span><b>{inr(quote.subtotal)}</b></div>
          <div className="line"><span>Discount {quote.code ? `(${quote.code})` : ""}</span><b>−{inr(quote.discount)}</b></div>
          <p className="muted">Prepaid total {inr(quote.total)}. COD uses the shipping fee when the prepaid free-shipping rule does not apply.</p>
          <Link href="/cart">Edit bag</Link>
        </aside>
      </div>
    </section>
  );
}

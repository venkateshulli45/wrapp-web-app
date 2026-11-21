import Link from "next/link";
import { StoreHeader } from "@/components/store-header";
import { cartCount } from "@/lib/cart";
import { getSettings } from "@/lib/data";
import { getSession } from "@/lib/session";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [settings, session, count] = await Promise.all([getSettings(), getSession(), cartCount()]);
  if (settings.storeStatus === "maintenance" && session?.role !== "owner" && session?.role !== "app_admin") {
    return (
      <main className="page" style={{ minHeight: "100vh" }}>
        <div className="eyebrow">{settings.storeName}</div>
        <h1 className="serif" style={{ fontSize: 56 }}>The store is in maintenance.</h1>
        <p>Please check back soon. {settings.supportEmail}</p>
        <Link className="btn solid" href="/staff/login">Staff login</Link>
      </main>
    );
  }
  return (
    <>
      <div className="announcement">{settings.announcement}</div>
      <StoreHeader count={count} session={session} />
      <main>{children}</main>
      <footer className="footer">
        <div className="footer-inner footgrid">
          <div>
            <div className="logo">WRRAP WEAR</div>
            <p>Thoughtful essentials. Considered fits. Made for everyday movement.</p>
          </div>
          <div>
            <h4>EXPLORE</h4>
            <p><Link href="/shop">Shop all</Link><br /><Link href="/shop?group=new">New arrivals</Link><br /><Link href="/shop?group=best">Best sellers</Link></p>
          </div>
          <div>
            <h4>HELP</h4>
            <p><Link href="/track">Track order</Link><br /><Link href="/policies">Shipping, returns and FAQ</Link></p>
          </div>
          <div>
            <h4>CONTACT</h4>
            <p>{settings.supportEmail}<br />{settings.supportPhone || "Mon–Sat, 10 AM–6 PM"}<br /><Link href="/staff/login">Staff</Link></p>
          </div>
        </div>
        <div className="footer-inner legal">© {new Date().getFullYear()} WRRAP WEAR. All rights reserved.</div>
      </footer>
    </>
  );
}

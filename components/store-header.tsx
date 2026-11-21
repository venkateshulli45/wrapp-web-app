import Link from "next/link";
import { logout } from "@/app/actions/store";
import type { Session } from "@/lib/types";

export function StoreHeader({
  count,
  session,
}: {
  count: number;
  session: Session | null;
}) {
  return (
    <header>
      <div className="topbar">
        <Link href="/" className="logo">WRRAP WEAR<small>EVERYDAY, ELEVATED</small></Link>
        <nav className="nav">
          <Link href="/shop">Shop all</Link>
          <Link href="/shop?group=new">New arrivals</Link>
          <Link href="/shop?group=best">Best sellers</Link>
          <Link href="/policies">Help</Link>
        </nav>
        <div className="tools">
          <Link href="/shop">Search</Link>
          <Link href="/wishlist">Wishlist</Link>
          <Link href="/cart">Bag<span className="count">{count}</span></Link>
          {session?.role === "customer" ? <Link href="/account">Account</Link> : <Link href="/login">Login</Link>}
          {session?.role === "owner" ? <Link href="/owner">Owner</Link> : null}
          {session?.role === "app_admin" ? <Link href="/admin">Admin</Link> : null}
          {session ? (
            <form action={logout}>
              <button className="btn" type="submit">Log out</button>
            </form>
          ) : null}
        </div>
      </div>
    </header>
  );
}

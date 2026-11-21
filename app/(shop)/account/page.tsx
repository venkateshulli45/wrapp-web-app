import Link from "next/link";
import { logout } from "@/app/actions/store";
import { getProfile } from "@/lib/data";
import { getSession } from "@/lib/session";

export default async function AccountPage() {
  const session = await getSession();
  const profile = session ? await getProfile(session.userId) : null;
  return (
    <section className="page">
      <h1>My account</h1>
      {session?.role === "customer" && profile ? (
        <div className="panel" style={{ maxWidth: 480 }}>
          <h3>{profile.full_name || "Customer"}</h3>
          <p>{profile.phone}</p>
          <form action={logout}><button className="btn" type="submit">Log out</button></form>
        </div>
      ) : (
        <p>Sign in with your mobile number to view your account and orders.</p>
      )}
      {!session ? <Link className="btn solid" href="/login">Login / Sign up</Link> : null}
      <div style={{ display: "flex", gap: 10, marginTop: 18 }}>
        <Link className="btn" href="/track">Track orders</Link>
        <Link className="btn" href="/wishlist">Wishlist</Link>
      </div>
    </section>
  );
}

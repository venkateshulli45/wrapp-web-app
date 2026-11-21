import Link from "next/link";
import { logout } from "@/app/actions/store";
import { ConsoleNav } from "@/components/console";

export function ConsoleShell({
  eyebrow,
  signedIn,
  items,
  children,
}: {
  eyebrow: string;
  signedIn: string;
  items: { href: string; label: string }[];
  children: React.ReactNode;
}) {
  return (
    <div className="console">
      <input id="nav-toggle" className="nav-toggle" type="checkbox" />
      <aside>
        <div className="logo" style={{ color: "white", padding: "8px 12px 22px" }}>
          WRRAP WEAR<small style={{ color: "#aaa" }}>{eyebrow}</small>
        </div>
        <ConsoleNav items={items} />
        <div className="sidefoot">
          Signed in as <b style={{ color: "white" }}>{signedIn}</b>
          <form action={logout}><button className="btn" style={{ marginTop: 10, color: "white" }} type="submit">Log out</button></form>
        </div>
      </aside>
      <div className="work">
        <div className="worktop">
          <label className="nav-open btn" htmlFor="nav-toggle">Menu</label>
          <span className="muted">WRRAP WEAR</span>
          <Link href="/">View store</Link>
        </div>
        <div className="workbody">{children}</div>
      </div>
    </div>
  );
}

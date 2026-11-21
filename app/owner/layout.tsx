import { ConsoleShell } from "@/components/console-shell";
import { guardOwner } from "@/lib/guards";

const ITEMS = [
  { href: "/owner", label: "Dashboard" },
  { href: "/owner/products", label: "Products" },
  { href: "/owner/inventory", label: "Inventory and sizes" },
  { href: "/owner/orders", label: "Orders" },
  { href: "/owner/returns", label: "Returns and refunds" },
  { href: "/owner/customers", label: "Customers" },
  { href: "/owner/offers", label: "Offers and coupons" },
  { href: "/owner/reports", label: "Reports" },
  { href: "/owner/logistics", label: "Logistics" },
  { href: "/owner/operators", label: "App-Admins" },
  { href: "/owner/settings", label: "Store settings" },
  { href: "/owner/audit", label: "Audit log" },
];

export default async function OwnerLayout({ children }: { children: React.ReactNode }) {
  await guardOwner();
  return (
    <ConsoleShell eyebrow="OWNER CONSOLE" signedIn="Store Owner" items={ITEMS}>
      {children}
    </ConsoleShell>
  );
}

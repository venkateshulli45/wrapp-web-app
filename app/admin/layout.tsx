import { ConsoleShell } from "@/components/console-shell";
import { guardAdmin, getPermissions } from "@/lib/guards";

const ALL = [
  { href: "/admin", label: "Overview", flag: "" },
  { href: "/admin/products", label: "Products", flag: "canProducts" },
  { href: "/admin/inventory", label: "Inventory", flag: "canInventory" },
  { href: "/admin/orders", label: "Orders", flag: "canOrders" },
  { href: "/admin/returns", label: "Returns and refunds", flag: "canReturns" },
  { href: "/admin/customers", label: "Customers", flag: "canCustomers" },
  { href: "/admin/logistics", label: "Logistics", flag: "canLogistics" },
  { href: "/admin/tasks", label: "My tasks", flag: "" },
  { href: "/admin/help", label: "Help and policies", flag: "" },
] as const;

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await guardAdmin();
  const permissions = await getPermissions(session.userId);
  const items = ALL.filter((item) => !item.flag || permissions[item.flag]).map(({ href, label }) => ({ href, label }));
  return (
    <ConsoleShell eyebrow="OPERATIONS CONSOLE" signedIn="App-Admin" items={items}>
      {children}
    </ConsoleShell>
  );
}

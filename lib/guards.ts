import { redirect } from "next/navigation";
import { pool } from "./db";
import { getSession } from "./session";
import type { Permissions } from "./types";

export async function getPermissions(userId: string): Promise<Permissions> {
  const { rows } = await pool.query<{
    can_products: boolean;
    can_inventory: boolean;
    can_orders: boolean;
    can_returns: boolean;
    can_customers: boolean;
    can_logistics: boolean;
  }>(
    `SELECT can_products, can_inventory, can_orders, can_returns, can_customers, can_logistics
     FROM wrapp.ww_staff_permissions WHERE user_id = $1`,
    [userId],
  );
  const row = rows[0];
  return {
    canProducts: row?.can_products ?? false,
    canInventory: row?.can_inventory ?? false,
    canOrders: row?.can_orders ?? false,
    canReturns: row?.can_returns ?? false,
    canCustomers: row?.can_customers ?? false,
    canLogistics: row?.can_logistics ?? false,
  };
}

export async function guardAdmin(flag?: keyof Permissions) {
  const session = await getSession();
  if (!session) redirect("/staff/login?next=/admin");
  if (session.role === "owner") redirect("/owner");
  if (session.role !== "app_admin") redirect("/");
  if (flag) {
    const permissions = await getPermissions(session.userId);
    if (!permissions[flag]) {
      redirect("/admin?error=That%20area%20is%20not%20assigned%20to%20your%20login.");
    }
  }
  return session;
}

export async function guardOwner() {
  const session = await getSession();
  if (!session) redirect("/staff/login?next=/owner");
  if (session.role === "app_admin") redirect("/admin");
  if (session.role !== "owner") redirect("/");
  return session;
}

export async function guardCustomer() {
  const session = await getSession();
  if (!session || session.role !== "customer") redirect("/login?next=/checkout");
  return session;
}

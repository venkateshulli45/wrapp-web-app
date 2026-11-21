"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { audit, listCategories } from "@/lib/data";
import { pool, withTx } from "@/lib/db";
import { NEXT_STATUS } from "@/lib/orders";
import { getSession } from "@/lib/session";
import { getPermissions } from "@/lib/guards";

function fail(path: string, error: string): never {
  redirect(`${path}?error=${encodeURIComponent(error)}`);
}

async function actor(flag?: "canProducts" | "canInventory" | "canOrders" | "canReturns" | "canCustomers" | "canLogistics") {
  const session = await getSession();
  if (!session || (session.role !== "owner" && session.role !== "app_admin")) {
    redirect("/staff/login");
  }
  if (session.role === "app_admin" && flag) {
    const permissions = await getPermissions(session.userId);
    if (!permissions[flag]) fail("/admin", "That area is not assigned to your login.");
  }
  return session;
}

function rupeesToPaise(value: FormDataEntryValue | null) {
  const amount = Number(value);
  if (!Number.isFinite(amount) || amount < 0) return null;
  return Math.round(amount * 100);
}

export async function saveProduct(formData: FormData) {
  const session = await actor("canProducts");
  const back = session.role === "owner" ? "/owner/products" : "/admin/products";
  const name = String(formData.get("name") || "").trim();
  const sku = String(formData.get("sku") || "").trim().toUpperCase();
  const categoryId = String(formData.get("categoryId") || "");
  const color = String(formData.get("color") || "").trim();
  const sizes = String(formData.get("sizes") || "")
    .split(",")
    .map((size) => size.trim())
    .filter(Boolean);
  const mrp = rupeesToPaise(formData.get("mrp"));
  const sale = rupeesToPaise(formData.get("sale"));
  const stock = Number(formData.get("stock") || 0);
  const imageUrl = String(formData.get("imageUrl") || "").trim();
  const description = String(formData.get("description") || "").trim();
  const fabric = String(formData.get("fabric") || "").trim();
  const care = String(formData.get("care") || "").trim();
  if (!name || !sku || !color || sizes.length === 0 || mrp === null || sale === null) {
    fail(back, "Name, SKU, colour, sizes and prices are required.");
  }
  if (sale > mrp) fail(back, "Selling price cannot be higher than MRP.");
  if (!Number.isInteger(stock) || stock < 0) fail(back, "Stock must be a whole number.");
  const categories = await listCategories();
  if (!categories.some((category) => category.id === categoryId)) fail(back, "Choose a category.");
  const status = session.role === "owner" ? (formData.get("status") === "draft" ? "draft" : "active") : "pending_approval";

  try {
    await withTx(async (client) => {
      const product = await client.query<{ id: string }>(
        `INSERT INTO wrapp.ww_products (
           sku, name, category_id, description, fabric, care, mrp_paise, sale_paise, status, created_by, approved_by, approved_at
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, CASE WHEN $9 = 'active' THEN now() ELSE NULL END)
         RETURNING id`,
        [
          sku,
          name,
          categoryId,
          description,
          fabric,
          care,
          mrp,
          sale,
          status,
          session.userId,
          status === "active" ? session.userId : null,
        ],
      );
      const productId = product.rows[0].id;
      if (imageUrl) {
        await client.query(
          `INSERT INTO wrapp.ww_product_images (product_id, color, url, alt, sort_order) VALUES ($1, $2, $3, $4, 0)`,
          [productId, color, imageUrl, name],
        );
      }
      for (const size of sizes) {
        const variantSku = `${sku}-${size}`.replace(/\s+/g, "").toUpperCase();
        await client.query(
          `INSERT INTO wrapp.ww_variants (product_id, sku, color, size, stock_qty) VALUES ($1, $2, $3, $4, $5)`,
          [productId, variantSku, color, size, stock],
        );
      }
      await audit(client, {
        actorId: session.userId,
        action: "Created product",
        module: "Products",
        entityId: sku,
        after: { status, sale },
      });
    });
  } catch {
    fail(back, "Could not save the product. The SKU may already exist.");
  }
  redirect(`${back}?notice=Product%20saved`);
}

export async function decideProduct(formData: FormData) {
  const session = await actor();
  if (session.role !== "owner") fail("/admin", "Only the owner can approve products.");
  const sku = String(formData.get("sku") || "");
  const decision = String(formData.get("decision") || "");
  const status = decision === "approve" ? "active" : "draft";
  await pool.query(
    `UPDATE wrapp.ww_products
     SET status = $2, approved_by = $3, approved_at = CASE WHEN $2 = 'active' THEN now() ELSE NULL END
     WHERE sku = $1`,
    [sku, status, session.userId],
  );
  await audit(pool, {
    actorId: session.userId,
    action: status === "active" ? "Approved product" : "Returned product to draft",
    module: "Products",
    entityId: sku,
  });
  redirect("/owner/products?notice=Product%20updated");
}

export async function adjustStock(formData: FormData) {
  const session = await actor("canInventory");
  const back = session.role === "owner" ? "/owner/inventory" : "/admin/inventory";
  const variantId = String(formData.get("variantId") || "");
  const newQty = Number(formData.get("stock"));
  const note = String(formData.get("note") || "").trim();
  if (!variantId || !Number.isInteger(newQty) || newQty < 0) fail(back, "Enter a valid quantity.");
  await withTx(async (client) => {
    const current = await client.query<{ stock_qty: number; sku: string }>(
      `SELECT stock_qty, sku FROM wrapp.ww_variants WHERE id = $1 FOR UPDATE`,
      [variantId],
    );
    const row = current.rows[0];
    if (!row) return;
    await client.query(`UPDATE wrapp.ww_variants SET stock_qty = $2 WHERE id = $1`, [variantId, newQty]);
    await client.query(
      `INSERT INTO wrapp.ww_inventory_adjustments (variant_id, previous_qty, new_qty, note, actor_id)
       VALUES ($1, $2, $3, $4, $5)`,
      [variantId, row.stock_qty, newQty, note || "Stock adjustment", session.userId],
    );
    await audit(client, {
      actorId: session.userId,
      action: "Adjusted stock",
      module: "Inventory",
      entityId: row.sku,
      before: { stock: row.stock_qty },
      after: { stock: newQty, note },
    });
  });
  redirect(`${back}?notice=Stock%20updated`);
}

export async function updateOrderStatus(formData: FormData) {
  const session = await actor("canOrders");
  const orderNumber = String(formData.get("orderNumber") || "");
  const next = String(formData.get("status") || "");
  const tracking = String(formData.get("tracking") || "").trim();
  const note = String(formData.get("note") || "").trim();
  const back = `/admin/orders/${orderNumber}`;
  await withTx(async (client) => {
    const order = await client.query<{ id: string; status: string }>(
      `SELECT id, status FROM wrapp.ww_orders WHERE order_number = $1 FOR UPDATE`,
      [orderNumber],
    );
    const current = order.rows[0];
    if (!current) return;
    if (!NEXT_STATUS[current.status]?.includes(next)) {
      throw new Error("ILLEGAL");
    }
    if (next === "shipped" && !tracking) throw new Error("TRACKING");
    await client.query(`UPDATE wrapp.ww_orders SET status = $2 WHERE id = $1`, [current.id, next]);
    await client.query(
      `INSERT INTO wrapp.ww_order_status_events (order_id, from_status, to_status, actor_id, note)
       VALUES ($1, $2, $3, $4, $5)`,
      [current.id, current.status, next, session.userId, note || null],
    );
    if (next === "shipped") {
      await client.query(
        `INSERT INTO wrapp.ww_shipments (order_id, courier, tracking_ref, status, last_event_at)
         VALUES ($1, 'Delhivery', $2, 'in_transit', now())
         ON CONFLICT (order_id) DO UPDATE SET tracking_ref = EXCLUDED.tracking_ref, status = 'in_transit', last_event_at = now()`,
        [current.id, tracking],
      );
    }
    if (next === "delivered") {
      await client.query(
        `UPDATE wrapp.ww_shipments SET status = 'delivered', last_event_at = now() WHERE order_id = $1`,
        [current.id],
      );
    }
    await audit(client, {
      actorId: session.userId,
      action: "Updated order status",
      module: "Orders",
      entityId: orderNumber,
      before: { status: current.status },
      after: { status: next, tracking },
    });
  }).catch((error: Error) => {
    if (error.message === "ILLEGAL") fail(back, "That status change skips a fulfilment step.");
    if (error.message === "TRACKING") fail(back, "Add a tracking reference before marking the order shipped.");
    throw error;
  });
  redirect(`${back}?notice=Order%20updated`);
}

export async function updateReturn(formData: FormData) {
  const session = await actor("canReturns");
  const id = String(formData.get("id") || "");
  const pickup = String(formData.get("pickup") || "");
  const allowed = ["waiting_pickup", "scheduled", "picked_up", "pickup_failed"];
  if (!allowed.includes(pickup)) fail("/admin/returns", "Choose a pickup status.");
  await pool.query(
    `UPDATE wrapp.ww_returns
     SET pickup_status = $2,
         pickup_confirmed_at = CASE WHEN $2 = 'picked_up' THEN coalesce(pickup_confirmed_at, now()) ELSE pickup_confirmed_at END,
         refund_status = CASE
           WHEN $2 = 'picked_up' AND refund_status IN ('pending', 'awaiting_review') THEN 'ready_for_owner'
           ELSE refund_status
         END
     WHERE id = $1 AND refund_status <> 'refund_confirmed'`,
    [id, pickup],
  );
  await audit(pool, {
    actorId: session.userId,
    action: "Updated return pickup",
    module: "Returns",
    entityId: id,
    after: { pickup },
  });
  redirect("/admin/returns?notice=Return%20updated");
}

export async function decideRefund(formData: FormData) {
  const session = await actor();
  if (session.role !== "owner") fail("/admin", "Only the owner can confirm a refund.");
  const id = String(formData.get("id") || "");
  const decision = String(formData.get("decision") || "");
  const amount = rupeesToPaise(formData.get("amount"));
  if (decision === "confirm" && (amount === null || amount < 0)) fail("/owner/returns", "Enter the refund amount.");
  await withTx(async (client) => {
    const row = await client.query<{ order_id: string; return_number: string }>(
      `SELECT order_id, return_number FROM wrapp.ww_returns WHERE id = $1 FOR UPDATE`,
      [id],
    );
    const current = row.rows[0];
    if (!current) return;
    if (decision === "reject") {
      await client.query(
        `UPDATE wrapp.ww_returns SET refund_status = 'rejected', decided_at = now(), decided_by = $2 WHERE id = $1`,
        [id, session.userId],
      );
    } else {
      await client.query(
        `UPDATE wrapp.ww_returns
         SET refund_status = 'refund_confirmed', refund_amount_paise = $2, decided_at = now(), decided_by = $3
         WHERE id = $1`,
        [id, amount, session.userId],
      );
      await client.query(
        `UPDATE wrapp.ww_orders SET payment_status = 'refunded' WHERE id = $1`,
        [current.order_id],
      );
    }
    await audit(client, {
      actorId: session.userId,
      action: decision === "reject" ? "Rejected refund" : "Confirmed refund",
      module: "Returns",
      entityId: current.return_number,
      after: { amount },
    });
  });
  redirect("/owner/returns?notice=Refund%20decision%20saved");
}

export async function saveCoupon(formData: FormData) {
  const session = await actor();
  if (session.role !== "owner") fail("/admin", "Only the owner can create coupons.");
  const code = String(formData.get("code") || "").trim().toUpperCase();
  const discountType = String(formData.get("discountType") || "percent");
  const value = Number(formData.get("value"));
  const limit = String(formData.get("usageLimit") || "").trim();
  const firstOrder = formData.get("firstOrder") === "on";
  const prepaidOnly = formData.get("prepaidOnly") === "on";
  const validUntil = String(formData.get("validUntil") || "").trim();
  if (!/^[A-Z0-9]{4,20}$/.test(code)) fail("/owner/offers", "Use 4–20 letters or numbers for the code.");
  if (discountType !== "percent" && discountType !== "flat") fail("/owner/offers", "Choose a discount type.");
  if (!Number.isInteger(value) || value <= 0 || (discountType === "percent" && value > 100)) {
    fail("/owner/offers", "Enter a valid discount.");
  }
  const discountValue = discountType === "flat" ? value * 100 : value;
  try {
    await pool.query(
      `INSERT INTO wrapp.ww_coupons (
         code, discount_type, discount_value, first_order_only, prepaid_only, usage_limit, valid_until
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [
        code,
        discountType,
        discountValue,
        firstOrder,
        prepaidOnly,
        limit ? Number(limit) : null,
        validUntil || null,
      ],
    );
  } catch {
    fail("/owner/offers", "That code already exists.");
  }
  await audit(pool, {
    actorId: session.userId,
    action: "Created coupon",
    module: "Offers",
    entityId: code,
  });
  redirect("/owner/offers?notice=Coupon%20created");
}

export async function saveOperator(formData: FormData) {
  const session = await actor();
  if (session.role !== "owner") fail("/admin", "Only the owner can add an App-Admin.");
  const name = String(formData.get("name") || "").trim();
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  if (!name || !/^\S+@\S+\.\S+$/.test(email) || password.length < 8) {
    fail("/owner/operators", "Name, a valid email and a password of 8 or more characters are required.");
  }
  const flags = {
    products: formData.get("canProducts") === "on",
    inventory: formData.get("canInventory") === "on",
    orders: formData.get("canOrders") === "on",
    returns: formData.get("canReturns") === "on",
    customers: formData.get("canCustomers") === "on",
    logistics: formData.get("canLogistics") === "on",
  };
  if (!Object.values(flags).some(Boolean)) fail("/owner/operators", "Assign at least one area.");
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    const user = await pool.query<{ id: string }>(
      `INSERT INTO wrapp.ww_users (role, full_name, email, password_hash, status)
       VALUES ('app_admin', $1, $2, $3, 'active') RETURNING id`,
      [name, email, passwordHash],
    );
    await pool.query(
      `INSERT INTO wrapp.ww_staff_permissions (
         user_id, can_products, can_inventory, can_orders, can_returns, can_customers, can_logistics
       ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
      [user.rows[0].id, flags.products, flags.inventory, flags.orders, flags.returns, flags.customers, flags.logistics],
    );
  } catch {
    fail("/owner/operators", "That email is already in use.");
  }
  await audit(pool, {
    actorId: session.userId,
    action: "Invited App-Admin",
    module: "App-Admins",
    entityId: email,
    after: flags,
  });
  redirect("/owner/operators?notice=App-Admin%20added");
}

export async function saveSettings(formData: FormData) {
  const session = await actor();
  if (session.role !== "owner") fail("/admin", "Only the owner can change store settings.");
  const storeName = String(formData.get("storeName") || "").trim();
  const supportEmail = String(formData.get("supportEmail") || "").trim();
  const supportPhone = String(formData.get("supportPhone") || "").trim();
  const storeStatus = String(formData.get("storeStatus") || "live");
  const threshold = rupeesToPaise(formData.get("threshold"));
  const fee = rupeesToPaise(formData.get("fee"));
  const announcement = String(formData.get("announcement") || "").trim();
  const openBox = formData.get("openBox") === "on";
  if (!storeName || !supportEmail || threshold === null || fee === null) {
    fail("/owner/settings", "Store name, support email and shipping amounts are required.");
  }
  if (storeStatus !== "live" && storeStatus !== "maintenance") fail("/owner/settings", "Choose a store status.");
  await pool.query(
    `UPDATE wrapp.ww_store_settings
     SET store_name = $1, support_email = $2, support_phone = $3, store_status = $4,
         shipping_free_threshold_paise = $5, shipping_fee_paise = $6, announcement = $7, open_box_enabled = $8
     WHERE id = 1`,
    [storeName, supportEmail, supportPhone, storeStatus, threshold, fee, announcement, openBox],
  );
  await audit(pool, {
    actorId: session.userId,
    action: "Updated store settings",
    module: "Settings",
    after: { storeStatus, threshold, fee, openBox },
  });
  redirect("/owner/settings?notice=Settings%20saved");
}

"use server";

import { createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { addVariant, getCouponCode, mergeCookieCart, quoteCart, setCouponCode, setVariantQty } from "@/lib/cart";
import { audit, getSettings } from "@/lib/data";
import { pool, withTx } from "@/lib/db";
import { safeNext } from "@/lib/format";
import { NEXT_STATUS } from "@/lib/orders";
import { resolveCoupon, shippingPaise } from "@/lib/pricing";
import { log } from "@/lib/log";
import { clearSession, getSession, recordFailedStaffLogin, setSession, staffLoginBlocked } from "@/lib/session";

function bounce(path: string, error: string): never {
  redirect(`${path}${path.includes("?") ? "&" : "?"}error=${encodeURIComponent(error)}`);
}

function isRedirect(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    String((error as { digest?: string }).digest).includes("NEXT_REDIRECT")
  );
}

export async function requestOtp(formData: FormData) {
  const phone = String(formData.get("phone") || "").trim();
  if (!/^[6-9]\d{9}$/.test(phone)) {
    return { error: "Enter a 10-digit mobile number starting with 6–9." };
  }
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const hash = createHash("sha256").update(`${phone}:${code}`).digest("hex");
  await pool.query(
    `INSERT INTO wrapp.ww_otp_challenges (phone, code_hash, expires_at)
     VALUES ($1, $2, now() + interval '10 minutes')`,
    [phone, hash],
  );
  log("otp issued", { phone });
  return { phone, code };
}

export async function verifyOtp(formData: FormData) {
  const phone = String(formData.get("phone") || "").trim();
  const code = String(formData.get("otp") || "").trim();
  const nextPath = safeNext(String(formData.get("next") || ""), "/account");
  const { rows } = await pool.query<{
    id: string;
    code_hash: string;
    attempts: number;
    consumed_at: string | null;
    expires_at: string;
  }>(
    `SELECT id, code_hash, attempts, consumed_at, expires_at
     FROM wrapp.ww_otp_challenges WHERE phone = $1 ORDER BY created_at DESC LIMIT 1`,
    [phone],
  );
  const challenge = rows[0];
  const hash = createHash("sha256").update(`${phone}:${code}`).digest("hex");
  if (!challenge || challenge.consumed_at || new Date(challenge.expires_at).getTime() < Date.now()) {
    return { error: "That code has expired. Request a new one." };
  }
  if (challenge.attempts >= 5 || challenge.code_hash !== hash) {
    await pool.query(`UPDATE wrapp.ww_otp_challenges SET attempts = attempts + 1 WHERE id = $1`, [challenge.id]);
    return { error: "That code does not match." };
  }
  await pool.query(`UPDATE wrapp.ww_otp_challenges SET consumed_at = now() WHERE id = $1`, [challenge.id]);

  const existing = await pool.query<{ id: string }>(
    `SELECT id FROM wrapp.ww_users WHERE phone = $1 AND role = 'customer'`,
    [phone],
  );
  let userId = existing.rows[0]?.id;
  if (!userId) {
    const created = await pool.query<{ id: string }>(
      `INSERT INTO wrapp.ww_users (role, phone, full_name, status)
       VALUES ('customer', $1, 'Customer', 'active') RETURNING id`,
      [phone],
    );
    userId = created.rows[0].id;
  }
  await mergeCookieCart(userId);
  await setSession(userId, "customer");
  redirect(nextPath);
}

export async function logout() {
  await clearSession();
  redirect("/");
}

export async function addToCart(formData: FormData) {
  const variantId = String(formData.get("variantId") || "");
  const sku = String(formData.get("sku") || "");
  if (!variantId) bounce(`/product/${sku}`, "Select a size first.");
  const error = await addVariant(variantId, 1);
  if (error) bounce(`/product/${sku}`, error);
  redirect("/cart?notice=Added%20to%20your%20bag");
}

export async function updateQty(formData: FormData) {
  const variantId = String(formData.get("variantId") || "");
  const qty = Number(formData.get("qty"));
  if (!variantId || !Number.isInteger(qty)) redirect("/cart");
  await setVariantQty(variantId, qty);
  redirect("/cart");
}

export async function toggleWish(formData: FormData) {
  const productId = String(formData.get("productId") || "");
  const session = await getSession();
  if (!session || session.role !== "customer") redirect("/login?next=/wishlist");
  const existing = await pool.query(
    `SELECT 1 FROM wrapp.ww_wishlists WHERE user_id = $1 AND product_id = $2`,
    [session.userId, productId],
  );
  if (existing.rowCount) {
    await pool.query(`DELETE FROM wrapp.ww_wishlists WHERE user_id = $1 AND product_id = $2`, [
      session.userId,
      productId,
    ]);
  } else {
    await pool.query(`INSERT INTO wrapp.ww_wishlists (user_id, product_id) VALUES ($1, $2)`, [
      session.userId,
      productId,
    ]);
  }
  redirect(safeNext(String(formData.get("back") || ""), "/wishlist"));
}

export async function applyCoupon(formData: FormData) {
  const code = String(formData.get("code") || "").trim().toUpperCase();
  if (!code) {
    await setCouponCode("");
    redirect("/cart?notice=Code%20removed");
  }
  const quote = await quoteCart("prepaid");
  const result = await resolveCoupon(pool, {
    code,
    userId: null,
    subtotal: quote.subtotal,
    payment: "prepaid",
  });
  if (!result.ok) bounce("/cart", result.error);
  await setCouponCode(result.code);
  redirect("/cart?notice=Code%20applied");
}

export async function placeOrder(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "customer") redirect("/login?next=/checkout");
  const name = String(formData.get("name") || "").trim();
  const phone = String(formData.get("phone") || "").trim();
  const address = String(formData.get("address") || "").trim();
  const city = String(formData.get("city") || "").trim();
  const state = String(formData.get("state") || "").trim();
  const pin = String(formData.get("pin") || "").trim();
  const payment = String(formData.get("payment") || "");
  if (!name || !address || !city || !state) bounce("/checkout", "Complete the delivery address.");
  if (!/^[6-9]\d{9}$/.test(phone)) bounce("/checkout", "Enter a 10-digit mobile number.");
  if (!/^\d{6}$/.test(pin)) bounce("/checkout", "Enter a 6-digit PIN code.");
  if (payment !== "prepaid" && payment !== "cod") bounce("/checkout", "Choose prepaid or cash on delivery.");

  try {
    const orderNumber = await withTx(async (client) => {
      const { rows } = await client.query<{
        variant_id: string;
        qty: number;
        name: string;
        sku: string;
        color: string;
        size: string;
        mrp_paise: number;
        sale_paise: number;
        stock_qty: number;
      }>(
        `SELECT v.id AS variant_id, ci.qty, p.name, v.sku, v.color, v.size, p.mrp_paise, p.sale_paise, v.stock_qty
         FROM wrapp.ww_cart_items ci
         JOIN wrapp.ww_carts c ON c.id = ci.cart_id
         JOIN wrapp.ww_variants v ON v.id = ci.variant_id
         JOIN wrapp.ww_products p ON p.id = v.product_id
         WHERE c.user_id = $1
         ORDER BY v.id
         FOR UPDATE OF v`,
        [session.userId],
      );
      if (rows.length === 0) throw new Error("EMPTY");
      for (const line of rows) {
        if (line.qty > line.stock_qty) throw new Error(`STOCK:${line.name} ${line.size}`);
      }
      const subtotal = rows.reduce((sum, line) => sum + line.sale_paise * line.qty, 0);
      const settings = await getSettings();
      const couponCode = await getCouponCode();
      const coupon = await resolveCoupon(client, {
        code: couponCode,
        userId: session.userId,
        subtotal,
        payment,
      });
      if (!coupon.ok) throw new Error(`COUPON:${coupon.error}`);
      const shipping = shippingPaise(settings, subtotal, payment);
      const total = subtotal - coupon.discount + shipping;
      const inserted = await client.query<{ id: string; order_number: string }>(
        `INSERT INTO wrapp.ww_orders (
           order_number, user_id, status, payment_method, payment_status,
           subtotal_paise, discount_paise, shipping_paise, total_paise, coupon_id,
           ship_name, ship_phone, ship_line1, ship_city, ship_state, ship_pin
         ) VALUES (
           'WR' || nextval('wrapp.ww_order_number_seq'), $1, 'placed', $2, $3,
           $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
         ) RETURNING id, order_number`,
        [
          session.userId,
          payment,
          payment === "prepaid" ? "paid" : "pending",
          subtotal,
          coupon.discount,
          shipping,
          total,
          coupon.couponId,
          name,
          phone,
          address,
          city,
          state,
          pin,
        ],
      );
      const order = inserted.rows[0];
      for (const line of rows) {
        await client.query(
          `INSERT INTO wrapp.ww_order_items (
             order_id, variant_id, product_name, sku, color, size, unit_mrp_paise, unit_sale_paise, qty, line_total_paise
           ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
          [
            order.id,
            line.variant_id,
            line.name,
            line.sku,
            line.color,
            line.size,
            line.mrp_paise,
            line.sale_paise,
            line.qty,
            line.sale_paise * line.qty,
          ],
        );
        await client.query(
          `UPDATE wrapp.ww_variants SET stock_qty = stock_qty - $2 WHERE id = $1`,
          [line.variant_id, line.qty],
        );
        await client.query(
          `INSERT INTO wrapp.ww_inventory_adjustments (variant_id, previous_qty, new_qty, note, actor_id)
           VALUES ($1, $2, $3, $4, $5)`,
          [line.variant_id, line.stock_qty, line.stock_qty - line.qty, `Order ${order.order_number}`, session.userId],
        );
      }
      if (coupon.couponId) {
        const updated = await client.query(
          `UPDATE wrapp.ww_coupons SET used_count = used_count + 1
           WHERE id = $1 AND (usage_limit IS NULL OR used_count < usage_limit)`,
          [coupon.couponId],
        );
        if (!updated.rowCount) throw new Error("COUPON:This code has reached its usage limit.");
        await client.query(
          `INSERT INTO wrapp.ww_coupon_redemptions (coupon_id, user_id, order_id) VALUES ($1, $2, $3)`,
          [coupon.couponId, session.userId, order.id],
        );
      }
      await client.query(
        `INSERT INTO wrapp.ww_order_status_events (order_id, to_status, actor_id, note)
         VALUES ($1, 'placed', $2, 'Order placed')`,
        [order.id, session.userId],
      );
      await client.query(`DELETE FROM wrapp.ww_cart_items WHERE cart_id IN (SELECT id FROM wrapp.ww_carts WHERE user_id = $1)`, [
        session.userId,
      ]);
      await client.query(
        `UPDATE wrapp.ww_users SET full_name = $2 WHERE id = $1`,
        [session.userId, name],
      );
      await client.query(`UPDATE wrapp.ww_addresses SET is_default = false WHERE user_id = $1`, [session.userId]);
      await client.query(
        `INSERT INTO wrapp.ww_addresses (user_id, full_name, phone, line1, city, state, pin, is_default)
         VALUES ($1, $2, $3, $4, $5, $6, $7, true)`,
        [session.userId, name, phone, address, city, state, pin],
      );
      await audit(client, {
        actorId: session.userId,
        action: "Placed order",
        module: "Orders",
        entityType: "order",
        entityId: order.order_number,
        after: { total, payment },
      });
      return order.order_number;
    });
    await setCouponCode("");
    redirect(`/order/${orderNumber}?notice=Your%20order%20is%20placed`);
  } catch (error) {
    if (isRedirect(error)) throw error;
    const message = error instanceof Error ? error.message : "Could not place the order.";
    if (message === "EMPTY") bounce("/cart", "Your bag is empty.");
    if (message.startsWith("STOCK:")) bounce("/cart", `Not enough stock for ${message.slice(6)}.`);
    if (message.startsWith("COUPON:")) bounce("/checkout", message.slice(7));
    bounce("/checkout", "Could not place the order. Check the address and try again.");
  }
}

export async function cancelOrder(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "customer") redirect("/login");
  const orderNumber = String(formData.get("orderNumber") || "");
  await withTx(async (client) => {
    const order = await client.query<{ id: string; status: string; coupon_id: string | null }>(
      `SELECT id, status, coupon_id FROM wrapp.ww_orders
       WHERE order_number = $1 AND user_id = $2 FOR UPDATE`,
      [orderNumber, session.userId],
    );
    const current = order.rows[0];
    if (!current || !NEXT_STATUS[current.status]?.includes("cancelled")) return;
    const items = await client.query<{ variant_id: string; qty: number; stock_qty: number }>(
      `SELECT i.variant_id, i.qty, v.stock_qty
       FROM wrapp.ww_order_items i
       JOIN wrapp.ww_variants v ON v.id = i.variant_id
       WHERE i.order_id = $1 AND i.variant_id IS NOT NULL`,
      [current.id],
    );
    for (const item of items.rows) {
      await client.query(`UPDATE wrapp.ww_variants SET stock_qty = stock_qty + $2 WHERE id = $1`, [
        item.variant_id,
        item.qty,
      ]);
    }
    await client.query(
      `UPDATE wrapp.ww_orders SET status = 'cancelled', cancelled_at = now() WHERE id = $1`,
      [current.id],
    );
    await client.query(
      `INSERT INTO wrapp.ww_order_status_events (order_id, from_status, to_status, actor_id, note)
       VALUES ($1, $2, 'cancelled', $3, 'Cancelled by customer')`,
      [current.id, current.status, session.userId],
    );
    if (current.coupon_id) {
      await client.query(`UPDATE wrapp.ww_coupons SET used_count = greatest(used_count - 1, 0) WHERE id = $1`, [
        current.coupon_id,
      ]);
      await client.query(`DELETE FROM wrapp.ww_coupon_redemptions WHERE order_id = $1`, [current.id]);
    }
  });
  redirect(`/order/${orderNumber}?notice=Order%20cancelled`);
}

export async function requestReturn(formData: FormData) {
  const session = await getSession();
  if (!session || session.role !== "customer") redirect("/login");
  const orderNumber = String(formData.get("orderNumber") || "");
  const reason = String(formData.get("reason") || "").trim();
  const details = String(formData.get("details") || "").trim();
  if (!reason) bounce(`/order/${orderNumber}`, "Choose a return reason.");
  const order = await pool.query<{ id: string; status: string }>(
    `SELECT id, status FROM wrapp.ww_orders WHERE order_number = $1 AND user_id = $2`,
    [orderNumber, session.userId],
  );
  const current = order.rows[0];
  if (!current || current.status !== "delivered") {
    bounce(`/order/${orderNumber}`, "A return can start after the order is delivered.");
  }
  const open = await pool.query(
    `SELECT 1 FROM wrapp.ww_returns WHERE order_id = $1 AND refund_status <> 'rejected'`,
    [current.id],
  );
  if (open.rowCount) bounce(`/order/${orderNumber}`, "A return is already open for this order.");
  await pool.query(
    `INSERT INTO wrapp.ww_returns (return_number, order_id, user_id, reason, details)
     VALUES ('RET-' || nextval('wrapp.ww_return_number_seq'), $1, $2, $3, $4)`,
    [current.id, session.userId, reason, details],
  );
  await audit(pool, {
    actorId: session.userId,
    action: "Requested return",
    module: "Returns",
    entityId: orderNumber,
    after: { reason },
  });
  redirect(`/order/${orderNumber}?notice=Return%20requested`);
}

export async function staffLogin(formData: FormData) {
  const email = String(formData.get("email") || "").trim().toLowerCase();
  const password = String(formData.get("password") || "");
  const { rows } = await pool.query<{
    id: string;
    role: "app_admin" | "owner";
    password_hash: string | null;
    status: string;
    failed_login_attempts: number;
  }>(
    `SELECT id, role, password_hash, status, failed_login_attempts FROM wrapp.ww_users
     WHERE lower(email) = $1 AND role IN ('app_admin', 'owner')`,
    [email],
  );
  const user = rows[0];
  if (user && staffLoginBlocked(user.failed_login_attempts)) {
    bounce("/staff/login", "Too many sign-in attempts. Please try again later.");
  }
  const bcrypt = await import("bcryptjs");
  const matches = user?.password_hash ? await bcrypt.compare(password, user.password_hash) : false;
  if (!user || user.status !== "active" || !matches) {
    if (user) await recordFailedStaffLogin(user.id);
    bounce("/staff/login", "Email or password is incorrect.");
  }
  await setSession(user.id, user.role);
  redirect(user.role === "owner" ? "/owner" : "/admin");
}

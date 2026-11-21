import { cookies } from "next/headers";
import { pool } from "./db";
import { getSettings } from "./data";
import { sizeSort } from "./sizes";
import { resolveCoupon, shippingPaise } from "./pricing";
import { getSession } from "./session";
import type { CartLine } from "./types";

const CART_COOKIE = "ww_cart";
const COUPON_COOKIE = "ww_coupon";

type CookieItem = { variantId: string; qty: number };

async function readCookieCart(): Promise<CookieItem[]> {
  const jar = await cookies();
  const raw = jar.get(CART_COOKIE)?.value;
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as CookieItem[];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item.variantId && item.qty > 0);
  } catch {
    return [];
  }
}

export async function writeCookieCart(items: CookieItem[]) {
  const jar = await cookies();
  jar.set(CART_COOKIE, JSON.stringify(items), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export async function getCouponCode() {
  const jar = await cookies();
  return jar.get(COUPON_COOKIE)?.value ?? "";
}

export async function setCouponCode(code: string) {
  const jar = await cookies();
  if (!code) jar.delete(COUPON_COOKIE);
  else {
    jar.set(COUPON_COOKIE, code, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  }
}

async function linesForVariants(items: CookieItem[]): Promise<CartLine[]> {
  if (items.length === 0) return [];
  const { rows } = await pool.query<{
    variant_id: string;
    product_id: string;
    sku: string;
    name: string;
    color: string;
    size: string;
    stock_qty: number;
    mrp_paise: number;
    sale_paise: number;
    image_url: string | null;
  }>(
    `SELECT v.id AS variant_id, p.id AS product_id, p.sku, p.name, v.color, v.size, v.stock_qty,
            p.mrp_paise, p.sale_paise,
            (SELECT i.url FROM wrapp.ww_product_images i WHERE i.product_id = p.id ORDER BY i.sort_order LIMIT 1) AS image_url
     FROM wrapp.ww_variants v
     JOIN wrapp.ww_products p ON p.id = v.product_id
     WHERE v.id = ANY($1::uuid[]) AND p.status = 'active'`,
    [items.map((item) => item.variantId)],
  );
  return rows.map((row) => {
    const wanted = items.find((item) => item.variantId === row.variant_id)?.qty ?? 1;
    return {
      variantId: row.variant_id,
      productId: row.product_id,
      sku: row.sku,
      name: row.name,
      color: row.color,
      size: row.size,
      qty: Math.min(wanted, row.stock_qty),
      stock: row.stock_qty,
      mrpPaise: row.mrp_paise,
      salePaise: row.sale_paise,
      imageUrl: row.image_url,
    };
  }).filter((line) => line.qty > 0);
}

async function ensureCart(userId: string) {
  const existing = await pool.query<{ id: string }>(
    `SELECT id FROM wrapp.ww_carts WHERE user_id = $1`,
    [userId],
  );
  if (existing.rows[0]) return existing.rows[0].id;
  const created = await pool.query<{ id: string }>(
    `INSERT INTO wrapp.ww_carts (user_id) VALUES ($1) RETURNING id`,
    [userId],
  );
  return created.rows[0].id;
}

export async function getCart(): Promise<CartLine[]> {
  const session = await getSession();
  if (!session) return linesForVariants(await readCookieCart());
  const { rows } = await pool.query<{
    variant_id: string;
    product_id: string;
    sku: string;
    name: string;
    color: string;
    size: string;
    qty: number;
    stock_qty: number;
    mrp_paise: number;
    sale_paise: number;
    image_url: string | null;
  }>(
    `SELECT v.id AS variant_id, p.id AS product_id, p.sku, p.name, v.color, v.size, ci.qty, v.stock_qty,
            p.mrp_paise, p.sale_paise,
            (SELECT i.url FROM wrapp.ww_product_images i WHERE i.product_id = p.id ORDER BY i.sort_order LIMIT 1) AS image_url
     FROM wrapp.ww_cart_items ci
     JOIN wrapp.ww_carts c ON c.id = ci.cart_id
     JOIN wrapp.ww_variants v ON v.id = ci.variant_id
     JOIN wrapp.ww_products p ON p.id = v.product_id
     WHERE c.user_id = $1
     ORDER BY p.name, ${sizeSort("v.size")}`,
    [session.userId],
  );
  return rows.map((row) => ({
    variantId: row.variant_id,
    productId: row.product_id,
    sku: row.sku,
    name: row.name,
    color: row.color,
    size: row.size,
    qty: row.qty,
    stock: row.stock_qty,
    mrpPaise: row.mrp_paise,
    salePaise: row.sale_paise,
    imageUrl: row.image_url,
  }));
}

export async function cartCount() {
  const lines = await getCart();
  return lines.reduce((sum, line) => sum + line.qty, 0);
}

export async function quoteCart(payment: "prepaid" | "cod" = "prepaid") {
  const [lines, settings, session] = await Promise.all([getCart(), getSettings(), getSession()]);
  const subtotal = lines.reduce((sum, line) => sum + line.salePaise * line.qty, 0);
  const code = await getCouponCode();
  const coupon = await resolveCoupon(pool, {
    code,
    userId: session?.role === "customer" ? session.userId : null,
    subtotal,
    payment,
  });
  const discount = coupon.ok ? coupon.discount : 0;
  const shipping = shippingPaise(settings, subtotal, payment);
  return {
    lines,
    settings,
    subtotal,
    discount,
    shipping,
    total: subtotal - discount + shipping,
    code,
    couponError: coupon.ok ? "" : coupon.error,
    payment,
  };
}

export async function addVariant(variantId: string, qty = 1) {
  const session = await getSession();
  const variant = await pool.query<{ stock_qty: number; status: string }>(
    `SELECT v.stock_qty, p.status FROM wrapp.ww_variants v
     JOIN wrapp.ww_products p ON p.id = v.product_id WHERE v.id = $1`,
    [variantId],
  );
  const row = variant.rows[0];
  if (!row || row.status !== "active") return "That size is no longer available.";
  if (row.stock_qty < 1) return "That size is out of stock.";

  if (!session) {
    const items = await readCookieCart();
    const found = items.find((item) => item.variantId === variantId);
    const nextQty = (found?.qty ?? 0) + qty;
    if (nextQty > row.stock_qty) return `Only ${row.stock_qty} left in that size.`;
    if (found) found.qty = nextQty;
    else items.push({ variantId, qty });
    await writeCookieCart(items);
    return "";
  }

  const cartId = await ensureCart(session.userId);
  const current = await pool.query<{ qty: number }>(
    `SELECT qty FROM wrapp.ww_cart_items WHERE cart_id = $1 AND variant_id = $2`,
    [cartId, variantId],
  );
  const nextQty = (current.rows[0]?.qty ?? 0) + qty;
  if (nextQty > row.stock_qty) return `Only ${row.stock_qty} left in that size.`;
  await pool.query(
    `INSERT INTO wrapp.ww_cart_items (cart_id, variant_id, qty)
     VALUES ($1, $2, $3)
     ON CONFLICT (cart_id, variant_id) DO UPDATE SET qty = EXCLUDED.qty`,
    [cartId, variantId, nextQty],
  );
  return "";
}

export async function setVariantQty(variantId: string, qty: number) {
  const session = await getSession();
  if (!session) {
    const items = (await readCookieCart()).filter((item) => item.variantId !== variantId);
    if (qty > 0) items.push({ variantId, qty });
    await writeCookieCart(items);
    return;
  }
  const cartId = await ensureCart(session.userId);
  if (qty <= 0) {
    await pool.query(`DELETE FROM wrapp.ww_cart_items WHERE cart_id = $1 AND variant_id = $2`, [
      cartId,
      variantId,
    ]);
    return;
  }
  await pool.query(
    `INSERT INTO wrapp.ww_cart_items (cart_id, variant_id, qty)
     VALUES ($1, $2, $3)
     ON CONFLICT (cart_id, variant_id) DO UPDATE SET qty = EXCLUDED.qty`,
    [cartId, variantId, qty],
  );
}

export async function mergeCookieCart(userId: string) {
  const items = await readCookieCart();
  if (items.length === 0) return;
  const cartId = await ensureCart(userId);
  for (const item of items) {
    await pool.query(
      `INSERT INTO wrapp.ww_cart_items (cart_id, variant_id, qty)
       VALUES ($1, $2, $3)
       ON CONFLICT (cart_id, variant_id)
       DO UPDATE SET qty = ww_cart_items.qty + EXCLUDED.qty`,
      [cartId, item.variantId, item.qty],
    );
  }
  await writeCookieCart([]);
}

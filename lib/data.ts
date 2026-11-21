import { pool, type Sql } from "./db";
import { sizeSort } from "./sizes";
import type { ProductCard, ProductDetail, Settings, Variant } from "./types";

const FALLBACK_SETTINGS: Settings = {
  storeName: "WRRAP WEAR",
  supportEmail: "support@wrrapwear.com",
  supportPhone: "",
  storeStatus: "live",
  freeThresholdPaise: 150000,
  shippingFeePaise: 9900,
  returnWindowDays: 7,
  refundTargetHours: 3,
  openBox: false,
  announcement: "Use WELCOME10 for 10% off your first prepaid order.",
};

export async function getSettings(): Promise<Settings> {
  const { rows } = await pool.query<{
    store_name: string;
    support_email: string;
    support_phone: string | null;
    store_status: "live" | "maintenance";
    shipping_free_threshold_paise: number;
    shipping_fee_paise: number;
    return_window_days: number;
    refund_target_hours: number;
    open_box_enabled: boolean;
    announcement: string | null;
  }>(
    `SELECT store_name, support_email, support_phone, store_status,
            shipping_free_threshold_paise, shipping_fee_paise, return_window_days,
            refund_target_hours, open_box_enabled, announcement
     FROM wrapp.ww_store_settings WHERE id = 1`,
  );
  const row = rows[0];
  if (!row) return FALLBACK_SETTINGS;
  return {
    storeName: row.store_name,
    supportEmail: row.support_email,
    supportPhone: row.support_phone ?? "",
    storeStatus: row.store_status,
    freeThresholdPaise: row.shipping_free_threshold_paise,
    shippingFeePaise: row.shipping_fee_paise,
    returnWindowDays: row.return_window_days,
    refundTargetHours: row.refund_target_hours,
    openBox: row.open_box_enabled,
    announcement: row.announcement || FALLBACK_SETTINGS.announcement,
  };
}

export async function getBanner() {
  const { rows } = await pool.query<{
    eyebrow: string | null;
    title: string;
    body: string | null;
    image_url: string | null;
  }>(
    `SELECT eyebrow, title, body, image_url
     FROM wrapp.ww_banners WHERE is_active ORDER BY sort_order LIMIT 1`,
  );
  return rows[0] ?? null;
}

function mapCard(row: {
  id: string;
  sku: string;
  name: string;
  category: string | null;
  category_slug: string | null;
  color: string | null;
  image_url: string | null;
  mrp_paise: number;
  sale_paise: number;
  is_new_arrival: boolean;
  is_best_seller: boolean;
  stock: string | number;
}): ProductCard {
  return {
    id: row.id,
    sku: row.sku,
    name: row.name,
    category: row.category ?? "Collection",
    categorySlug: row.category_slug ?? "",
    color: row.color ?? "",
    imageUrl: row.image_url,
    mrpPaise: row.mrp_paise,
    salePaise: row.sale_paise,
    isNew: row.is_new_arrival,
    isBest: row.is_best_seller,
    stock: Number(row.stock),
  };
}

const CARD_SQL = `
  SELECT p.id, p.sku, p.name, p.mrp_paise, p.sale_paise, p.is_new_arrival, p.is_best_seller,
         c.name AS category, c.slug AS category_slug,
         (SELECT v.color FROM wrapp.ww_variants v WHERE v.product_id = p.id ORDER BY v.sku LIMIT 1) AS color,
         (SELECT i.url FROM wrapp.ww_product_images i WHERE i.product_id = p.id ORDER BY i.sort_order, i.id LIMIT 1) AS image_url,
         (SELECT coalesce(sum(v.stock_qty), 0) FROM wrapp.ww_variants v WHERE v.product_id = p.id) AS stock
  FROM wrapp.ww_products p
  LEFT JOIN wrapp.ww_categories c ON c.id = p.category_id
`;

export async function listProducts(query: { q?: string; group?: string; sort?: string }) {
  const q = query.q?.trim() || null;
  const group = query.group && query.group !== "all" ? query.group : null;
  const sort = query.sort === "low" || query.sort === "high" ? query.sort : "featured";
  const { rows } = await pool.query(
    `${CARD_SQL}
     WHERE p.status = 'active'
       AND ($1::text IS NULL OR p.name ILIKE '%' || $1 || '%' OR p.sku ILIKE '%' || $1 || '%')
       AND (
         $2::text IS NULL
         OR c.slug = $2
         OR ($2 = 'new' AND p.is_new_arrival)
         OR ($2 = 'best' AND p.is_best_seller)
       )
     ORDER BY
       CASE WHEN $3 = 'low' THEN p.sale_paise END ASC NULLS LAST,
       CASE WHEN $3 = 'high' THEN p.sale_paise END DESC NULLS LAST,
       p.name`,
    [q, group, sort],
  );
  return rows.map(mapCard);
}

export async function getProduct(sku: string): Promise<ProductDetail | null> {
  const { rows } = await pool.query<{
    id: string;
    sku: string;
    name: string;
    category: string | null;
    category_slug: string | null;
    color: string | null;
    image_url: string | null;
    mrp_paise: number;
    sale_paise: number;
    is_new_arrival: boolean;
    is_best_seller: boolean;
    stock: string;
    description: string | null;
    fabric: string | null;
    care: string | null;
    fit_note: string | null;
  }>(
    `SELECT p.id, p.sku, p.name, p.mrp_paise, p.sale_paise, p.is_new_arrival, p.is_best_seller,
            p.description, p.fabric, p.care, p.fit_note,
            c.name AS category, c.slug AS category_slug,
            (SELECT v.color FROM wrapp.ww_variants v WHERE v.product_id = p.id ORDER BY v.sku LIMIT 1) AS color,
            (SELECT i.url FROM wrapp.ww_product_images i WHERE i.product_id = p.id ORDER BY i.sort_order, i.id LIMIT 1) AS image_url,
            (SELECT coalesce(sum(v.stock_qty), 0)::text FROM wrapp.ww_variants v WHERE v.product_id = p.id) AS stock
     FROM wrapp.ww_products p
     LEFT JOIN wrapp.ww_categories c ON c.id = p.category_id
     WHERE p.sku = $1 AND p.status = 'active'`,
    [sku],
  );
  const row = rows[0];
  if (!row) return null;
  const variants = await pool.query<{
    id: string;
    sku: string;
    color: string;
    size: string;
    stock_qty: number;
    low_stock_threshold: number;
  }>(
    `SELECT id, sku, color, size, stock_qty, low_stock_threshold
     FROM wrapp.ww_variants WHERE product_id = $1
     ORDER BY ${sizeSort("size")}`,
    [row.id],
  );
  return {
    ...mapCard(row),
    description: row.description ?? "",
    fabric: row.fabric ?? "",
    care: row.care ?? "",
    fitNote: row.fit_note ?? "",
    variants: variants.rows.map(
      (variant): Variant => ({
        id: variant.id,
        sku: variant.sku,
        color: variant.color,
        size: variant.size,
        stock: variant.stock_qty,
        threshold: variant.low_stock_threshold,
      }),
    ),
  };
}

export async function listCategories() {
  const { rows } = await pool.query<{ id: string; slug: string; name: string }>(
    `SELECT id, slug, name FROM wrapp.ww_categories ORDER BY sort_order, name`,
  );
  return rows;
}

export async function getProfile(userId: string) {
  const { rows } = await pool.query<{
    full_name: string | null;
    phone: string | null;
    email: string | null;
    role: string;
  }>(`SELECT full_name, phone, email, role FROM wrapp.ww_users WHERE id = $1`, [userId]);
  return rows[0] ?? null;
}

export async function listAddresses(userId: string) {
  const { rows } = await pool.query<{
    full_name: string;
    phone: string;
    line1: string;
    city: string;
    state: string;
    pin: string;
    is_default: boolean;
  }>(
    `SELECT full_name, phone, line1, city, state, pin, is_default
     FROM wrapp.ww_addresses WHERE user_id = $1
     ORDER BY is_default DESC, created_at DESC`,
    [userId],
  );
  return rows;
}

export async function wishlistIds(userId: string) {
  const { rows } = await pool.query<{ product_id: string }>(
    `SELECT product_id FROM wrapp.ww_wishlists WHERE user_id = $1`,
    [userId],
  );
  return new Set(rows.map((row) => row.product_id));
}

export async function listWishlist(userId: string) {
  const { rows } = await pool.query(
    `${CARD_SQL}
     JOIN wrapp.ww_wishlists w ON w.product_id = p.id
     WHERE w.user_id = $1 AND p.status = 'active'
     ORDER BY w.created_at DESC`,
    [userId],
  );
  return rows.map(mapCard);
}

export async function audit(
  db: Sql,
  entry: {
    actorId: string | null;
    action: string;
    module: string;
    entityType?: string;
    entityId?: string;
    before?: unknown;
    after?: unknown;
  },
) {
  await db.query(
    `INSERT INTO wrapp.ww_audit_logs (actor_id, action, module, entity_type, entity_id, before_data, after_data)
     VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7::jsonb)`,
    [
      entry.actorId,
      entry.action,
      entry.module,
      entry.entityType ?? null,
      entry.entityId ?? null,
      entry.before ? JSON.stringify(entry.before) : null,
      entry.after ? JSON.stringify(entry.after) : null,
    ],
  );
}

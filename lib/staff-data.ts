import { pool } from "./db";
import { sizeSort } from "./sizes";

export async function adminProducts() {
  const { rows } = await pool.query<{
    id: string;
    sku: string;
    name: string;
    status: string;
    sale_paise: number;
    mrp_paise: number;
    category: string | null;
    stock: string;
  }>(
    `SELECT p.id, p.sku, p.name, p.status, p.sale_paise, p.mrp_paise, c.name AS category,
            (SELECT coalesce(sum(v.stock_qty), 0)::text FROM wrapp.ww_variants v WHERE v.product_id = p.id) AS stock
     FROM wrapp.ww_products p
     LEFT JOIN wrapp.ww_categories c ON c.id = p.category_id
     ORDER BY p.created_at DESC`,
  );
  return rows;
}

export async function inventoryRows() {
  const { rows } = await pool.query<{
    id: string;
    sku: string;
    product_name: string;
    color: string;
    size: string;
    stock_qty: number;
    low_stock_threshold: number;
  }>(
    `SELECT v.id, v.sku, p.name AS product_name, v.color, v.size, v.stock_qty, v.low_stock_threshold
     FROM wrapp.ww_variants v
     JOIN wrapp.ww_products p ON p.id = v.product_id
     ORDER BY p.name, ${sizeSort("v.size")}`,
  );
  return rows;
}

export async function adminOrders(q?: string) {
  const term = q?.trim() || null;
  const { rows } = await pool.query<{
    order_number: string;
    placed_at: string;
    status: string;
    payment_method: string;
    payment_status: string;
    total_paise: number;
    ship_name: string;
    ship_phone: string;
  }>(
    `SELECT order_number, placed_at, status, payment_method, payment_status, total_paise, ship_name, ship_phone
     FROM wrapp.ww_orders
     WHERE ($1::text IS NULL OR order_number ILIKE '%' || $1 || '%' OR ship_name ILIKE '%' || $1 || '%' OR ship_phone ILIKE '%' || $1 || '%')
     ORDER BY placed_at DESC
     LIMIT 200`,
    [term],
  );
  return rows;
}

export async function returnRows() {
  const { rows } = await pool.query<{
    id: string;
    return_number: string;
    order_number: string;
    ship_name: string;
    reason: string;
    pickup_status: string;
    refund_status: string;
    refund_amount_paise: number | null;
    total_paise: number;
    requested_at: string;
    pickup_confirmed_at: string | null;
  }>(
    `SELECT r.id, r.return_number, o.order_number, o.ship_name, r.reason, r.pickup_status, r.refund_status,
            r.refund_amount_paise, o.total_paise, r.requested_at, r.pickup_confirmed_at
     FROM wrapp.ww_returns r
     JOIN wrapp.ww_orders o ON o.id = r.order_id
     ORDER BY r.requested_at DESC`,
  );
  return rows;
}

export async function customerRows() {
  const { rows } = await pool.query<{
    id: string;
    full_name: string | null;
    phone: string | null;
    email: string | null;
    orders: string;
    spent: string;
  }>(
    `SELECT u.id, u.full_name, u.phone, u.email,
            count(o.id)::text AS orders,
            coalesce(sum(o.total_paise) FILTER (WHERE o.status <> 'cancelled'), 0)::text AS spent
     FROM wrapp.ww_users u
     LEFT JOIN wrapp.ww_orders o ON o.user_id = u.id
     WHERE u.role = 'customer'
     GROUP BY u.id
     ORDER BY spent DESC, u.created_at DESC`,
  );
  return rows;
}

export async function shipmentRows() {
  const { rows } = await pool.query<{
    order_number: string;
    courier: string;
    tracking_ref: string | null;
    status: string;
    last_event_at: string | null;
    ship_name: string;
  }>(
    `SELECT o.order_number, s.courier, s.tracking_ref, s.status, s.last_event_at, o.ship_name
     FROM wrapp.ww_shipments s
     JOIN wrapp.ww_orders o ON o.id = s.order_id
     ORDER BY s.created_at DESC`,
  );
  return rows;
}

export async function taskSnapshot() {
  const { rows } = await pool.query<{
    new_orders: string;
    to_pack: string;
    returns_open: string;
    low_stock: string;
    exceptions: string;
  }>(
    `SELECT
       (SELECT count(*) FROM wrapp.ww_orders WHERE status = 'placed')::text AS new_orders,
       (SELECT count(*) FROM wrapp.ww_orders WHERE status = 'processing')::text AS to_pack,
       (SELECT count(*) FROM wrapp.ww_returns WHERE refund_status NOT IN ('refund_confirmed', 'rejected'))::text AS returns_open,
       (SELECT count(*) FROM wrapp.ww_low_stock)::text AS low_stock,
       (SELECT count(*) FROM wrapp.ww_shipments WHERE status = 'exception')::text AS exceptions`,
  );
  return rows[0];
}

export async function ownerDashboard() {
  const { rows } = await pool.query<{
    sales: string;
    orders: string;
    customers: string;
    refunds: string;
    placed: string;
    processing: string;
    packed: string;
    shipped: string;
    delivered: string;
    cancelled: string;
  }>(
    `SELECT
       coalesce(sum(total_paise) FILTER (WHERE status <> 'cancelled'), 0)::text AS sales,
       count(*) FILTER (WHERE status <> 'cancelled')::text AS orders,
       (SELECT count(*) FROM wrapp.ww_users WHERE role = 'customer')::text AS customers,
       (SELECT count(*) FROM wrapp.ww_returns WHERE refund_status NOT IN ('refund_confirmed', 'rejected'))::text AS refunds,
       count(*) FILTER (WHERE status = 'placed')::text AS placed,
       count(*) FILTER (WHERE status = 'processing')::text AS processing,
       count(*) FILTER (WHERE status = 'packed')::text AS packed,
       count(*) FILTER (WHERE status = 'shipped')::text AS shipped,
       count(*) FILTER (WHERE status = 'delivered')::text AS delivered,
       count(*) FILTER (WHERE status = 'cancelled')::text AS cancelled
     FROM wrapp.ww_orders`,
  );
  return rows[0];
}

export async function coupons() {
  const { rows } = await pool.query<{
    id: string;
    code: string;
    discount_type: string;
    discount_value: number;
    used_count: number;
    usage_limit: number | null;
    valid_until: string | null;
    status: string;
    first_order_only: boolean;
  }>(
    `SELECT id, code, discount_type, discount_value, used_count, usage_limit, valid_until, status, first_order_only
     FROM wrapp.ww_coupons ORDER BY created_at DESC`,
  );
  return rows;
}

export async function operators() {
  const { rows } = await pool.query<{
    id: string;
    full_name: string | null;
    email: string | null;
    status: string;
    can_products: boolean | null;
    can_inventory: boolean | null;
    can_orders: boolean | null;
    can_returns: boolean | null;
    can_customers: boolean | null;
    can_logistics: boolean | null;
  }>(
    `SELECT u.id, u.full_name, u.email, u.status,
            p.can_products, p.can_inventory, p.can_orders, p.can_returns, p.can_customers, p.can_logistics
     FROM wrapp.ww_users u
     LEFT JOIN wrapp.ww_staff_permissions p ON p.user_id = u.id
     WHERE u.role = 'app_admin'
     ORDER BY u.created_at`,
  );
  return rows;
}

export async function auditRows() {
  const { rows } = await pool.query<{
    created_at: string;
    action: string;
    module: string;
    entity_id: string | null;
    result: string;
    actor: string | null;
  }>(
    `SELECT a.created_at, a.action, a.module, a.entity_id, a.result,
            coalesce(u.full_name, u.email, 'System') AS actor
     FROM wrapp.ww_audit_logs a
     LEFT JOIN wrapp.ww_users u ON u.id = a.actor_id
     ORDER BY a.created_at DESC
     LIMIT 100`,
  );
  return rows;
}

export async function reportNumbers() {
  const { rows } = await pool.query<{
    gross: string;
    discounts: string;
    orders: string;
    returns: string;
    prepaid: string;
    cod: string;
  }>(
    `SELECT
       coalesce(sum(subtotal_paise) FILTER (WHERE status <> 'cancelled'), 0)::text AS gross,
       coalesce(sum(discount_paise) FILTER (WHERE status <> 'cancelled'), 0)::text AS discounts,
       count(*) FILTER (WHERE status <> 'cancelled')::text AS orders,
       (SELECT count(*) FROM wrapp.ww_returns WHERE refund_status = 'refund_confirmed')::text AS returns,
       coalesce(sum(total_paise) FILTER (WHERE status <> 'cancelled' AND payment_method = 'prepaid'), 0)::text AS prepaid,
       coalesce(sum(total_paise) FILTER (WHERE status <> 'cancelled' AND payment_method = 'cod'), 0)::text AS cod
     FROM wrapp.ww_orders`,
  );
  return rows[0];
}

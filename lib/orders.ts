import { pool } from "./db";

export async function listMyOrders(userId: string) {
  const { rows } = await pool.query<{
    order_number: string;
    placed_at: string;
    status: string;
    payment_method: string;
    payment_status: string;
    total_paise: number;
    ship_name: string;
  }>(
    `SELECT order_number, placed_at, status, payment_method, payment_status, total_paise, ship_name
     FROM wrapp.ww_orders WHERE user_id = $1 ORDER BY placed_at DESC`,
    [userId],
  );
  return rows;
}

export async function getOrder(orderNumber: string, userId?: string) {
  const { rows } = await pool.query<{
    id: string;
    order_number: string;
    user_id: string;
    placed_at: string;
    status: string;
    payment_method: string;
    payment_status: string;
    subtotal_paise: number;
    discount_paise: number;
    shipping_paise: number;
    total_paise: number;
    ship_name: string;
    ship_phone: string;
    ship_line1: string;
    ship_city: string;
    ship_state: string;
    ship_pin: string;
    customer_name: string | null;
  }>(
    `SELECT o.id, o.order_number, o.user_id, o.placed_at, o.status, o.payment_method, o.payment_status,
            o.subtotal_paise, o.discount_paise, o.shipping_paise, o.total_paise,
            o.ship_name, o.ship_phone, o.ship_line1, o.ship_city, o.ship_state, o.ship_pin,
            u.full_name AS customer_name
     FROM wrapp.ww_orders o
     JOIN wrapp.ww_users u ON u.id = o.user_id
     WHERE o.order_number = $1 AND ($2::uuid IS NULL OR o.user_id = $2)`,
    [orderNumber, userId ?? null],
  );
  const order = rows[0];
  if (!order) return null;
  const items = await pool.query<{
    product_name: string;
    sku: string;
    color: string;
    size: string;
    qty: number;
    unit_sale_paise: number;
    line_total_paise: number;
  }>(
    `SELECT product_name, sku, color, size, qty, unit_sale_paise, line_total_paise
     FROM wrapp.ww_order_items WHERE order_id = $1`,
    [order.id],
  );
  const events = await pool.query<{ to_status: string; created_at: string; note: string | null }>(
    `SELECT to_status, created_at, note FROM wrapp.ww_order_status_events
     WHERE order_id = $1 ORDER BY created_at`,
    [order.id],
  );
  const shipment = await pool.query<{ courier: string; tracking_ref: string | null; status: string }>(
    `SELECT courier, tracking_ref, status FROM wrapp.ww_shipments WHERE order_id = $1`,
    [order.id],
  );
  const returns = await pool.query<{
    return_number: string;
    reason: string;
    pickup_status: string;
    refund_status: string;
    refund_amount_paise: number | null;
  }>(
    `SELECT return_number, reason, pickup_status, refund_status, refund_amount_paise
     FROM wrapp.ww_returns WHERE order_id = $1 ORDER BY requested_at DESC`,
    [order.id],
  );
  return { ...order, items: items.rows, events: events.rows, shipment: shipment.rows[0] ?? null, returns: returns.rows };
}

export const ORDER_FLOW = ["placed", "processing", "packed", "shipped", "delivered"] as const;

export const NEXT_STATUS: Record<string, string[]> = {
  placed: ["processing", "cancelled"],
  processing: ["packed", "cancelled"],
  packed: ["shipped"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

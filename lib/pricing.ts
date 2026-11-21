import type { Sql } from "./db";
import type { Settings } from "./types";

export function shippingPaise(settings: Settings, subtotal: number, payment: "prepaid" | "cod") {
  if (payment === "prepaid" && subtotal >= settings.freeThresholdPaise) return 0;
  return settings.shippingFeePaise;
}

export async function resolveCoupon(
  db: Sql,
  input: {
    code: string;
    userId: string | null;
    subtotal: number;
    payment: "prepaid" | "cod";
  },
) {
  const code = input.code.trim().toUpperCase();
  if (!code) return { ok: true as const, discount: 0, couponId: null, code: "" };

  const { rows } = await db.query<{
    id: string;
    discount_type: "percent" | "flat";
    discount_value: number;
    min_subtotal_paise: number;
    first_order_only: boolean;
    prepaid_only: boolean;
    usage_limit: number | null;
    per_customer_limit: number;
    used_count: number;
    valid_from: string | null;
    valid_until: string | null;
    status: string;
  }>(
    `SELECT id, discount_type, discount_value, min_subtotal_paise, first_order_only, prepaid_only,
            usage_limit, per_customer_limit, used_count, valid_from, valid_until, status
     FROM wrapp.ww_coupons WHERE lower(code) = lower($1)`,
    [code],
  );
  const coupon = rows[0];
  if (!coupon || coupon.status !== "active") return { ok: false as const, error: "This code is not active." };
  const now = Date.now();
  if (coupon.valid_from && new Date(coupon.valid_from).getTime() > now) {
    return { ok: false as const, error: "This code is not active yet." };
  }
  if (coupon.valid_until && new Date(coupon.valid_until).getTime() < now) {
    return { ok: false as const, error: "This code has expired." };
  }
  if (coupon.usage_limit !== null && coupon.used_count >= coupon.usage_limit) {
    return { ok: false as const, error: "This code has reached its usage limit." };
  }
  if (input.subtotal < coupon.min_subtotal_paise) {
    return { ok: false as const, error: "Your bag has not reached this code's minimum." };
  }
  if (coupon.prepaid_only && input.payment !== "prepaid") {
    return { ok: false as const, error: "This code applies to prepaid orders." };
  }
  if (input.userId && coupon.first_order_only) {
    const prior = await db.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM wrapp.ww_orders
       WHERE user_id = $1 AND status <> 'cancelled'`,
      [input.userId],
    );
    if (Number(prior.rows[0]?.count ?? 0) > 0) {
      return { ok: false as const, error: "This code is for a first order." };
    }
  }
  if (input.userId) {
    const used = await db.query<{ count: string }>(
      `SELECT count(*)::text AS count FROM wrapp.ww_coupon_redemptions
       WHERE coupon_id = $1 AND user_id = $2`,
      [coupon.id, input.userId],
    );
    if (Number(used.rows[0]?.count ?? 0) >= coupon.per_customer_limit) {
      return { ok: false as const, error: "You have already used this code." };
    }
  }

  const discount =
    coupon.discount_type === "percent"
      ? Math.round((input.subtotal * coupon.discount_value) / 100)
      : coupon.discount_value;
  return {
    ok: true as const,
    discount: Math.min(discount, input.subtotal),
    couponId: coupon.id,
    code,
  };
}

-- WRRAP WEAR initial objects. Idempotent. Schema: wrapp. Prefix: ww_
CREATE SCHEMA IF NOT EXISTS wrapp;

CREATE OR REPLACE FUNCTION wrapp.ww_set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE TABLE IF NOT EXISTS wrapp.ww_users (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role          text NOT NULL,
  full_name     text,
  email         text,
  phone         text,
  password_hash text,
  status        text NOT NULL DEFAULT 'active',
  created_at    timestamptz NOT NULL DEFAULT now(),
  updated_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_users_role_chk CHECK (role IN ('customer', 'app_admin', 'owner')),
  CONSTRAINT ww_users_status_chk CHECK (status IN ('active', 'inactive')),
  CONSTRAINT ww_users_phone_chk CHECK (phone IS NULL OR phone ~ '^[6-9][0-9]{9}$'),
  CONSTRAINT ww_users_identity_chk CHECK (
    (role = 'customer' AND phone IS NOT NULL)
    OR (role IN ('app_admin', 'owner') AND email IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS ww_users_email_uidx
  ON wrapp.ww_users (lower(email)) WHERE email IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ww_users_phone_uidx
  ON wrapp.ww_users (phone) WHERE phone IS NOT NULL;

CREATE TABLE IF NOT EXISTS wrapp.ww_otp_challenges (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  phone       text NOT NULL,
  code_hash   text NOT NULL,
  expires_at  timestamptz NOT NULL,
  consumed_at timestamptz,
  attempts    integer NOT NULL DEFAULT 0,
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_otp_phone_chk CHECK (phone ~ '^[6-9][0-9]{9}$'),
  CONSTRAINT ww_otp_attempts_chk CHECK (attempts >= 0)
);
CREATE INDEX IF NOT EXISTS ww_otp_phone_idx ON wrapp.ww_otp_challenges (phone, created_at DESC);

CREATE TABLE IF NOT EXISTS wrapp.ww_staff_permissions (
  user_id        uuid PRIMARY KEY REFERENCES wrapp.ww_users (id) ON DELETE CASCADE,
  can_products   boolean NOT NULL DEFAULT false,
  can_inventory  boolean NOT NULL DEFAULT false,
  can_orders     boolean NOT NULL DEFAULT false,
  can_returns    boolean NOT NULL DEFAULT false,
  can_customers  boolean NOT NULL DEFAULT false,
  can_logistics  boolean NOT NULL DEFAULT false,
  updated_at     timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS wrapp.ww_addresses (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id    uuid NOT NULL REFERENCES wrapp.ww_users (id) ON DELETE CASCADE,
  full_name  text NOT NULL,
  phone      text NOT NULL,
  line1      text NOT NULL,
  line2      text,
  city       text NOT NULL,
  state      text NOT NULL,
  pin        text NOT NULL,
  is_default boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_addresses_phone_chk CHECK (phone ~ '^[6-9][0-9]{9}$'),
  CONSTRAINT ww_addresses_pin_chk CHECK (pin ~ '^[0-9]{6}$')
);
CREATE INDEX IF NOT EXISTS ww_addresses_user_idx ON wrapp.ww_addresses (user_id);
CREATE UNIQUE INDEX IF NOT EXISTS ww_addresses_one_default_uidx
  ON wrapp.ww_addresses (user_id) WHERE is_default;

CREATE TABLE IF NOT EXISTS wrapp.ww_categories (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug       text NOT NULL UNIQUE,
  name       text NOT NULL,
  sort_order integer NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS wrapp.ww_products (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sku             text NOT NULL UNIQUE,
  name            text NOT NULL,
  category_id     uuid REFERENCES wrapp.ww_categories (id),
  description     text,
  fabric          text,
  care            text,
  fit_note        text,
  is_new_arrival  boolean NOT NULL DEFAULT false,
  is_best_seller  boolean NOT NULL DEFAULT false,
  mrp_paise       integer NOT NULL,
  sale_paise      integer NOT NULL,
  status          text NOT NULL DEFAULT 'draft',
  created_by      uuid REFERENCES wrapp.ww_users (id),
  approved_by     uuid REFERENCES wrapp.ww_users (id),
  approved_at     timestamptz,
  created_at      timestamptz NOT NULL DEFAULT now(),
  updated_at      timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_products_money_chk CHECK (mrp_paise >= 0 AND sale_paise >= 0 AND sale_paise <= mrp_paise),
  CONSTRAINT ww_products_status_chk CHECK (status IN ('draft', 'pending_approval', 'active', 'archived'))
);
CREATE INDEX IF NOT EXISTS ww_products_category_idx ON wrapp.ww_products (category_id);
CREATE INDEX IF NOT EXISTS ww_products_status_idx ON wrapp.ww_products (status);

CREATE TABLE IF NOT EXISTS wrapp.ww_product_images (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES wrapp.ww_products (id) ON DELETE CASCADE,
  color      text,
  url        text NOT NULL,
  alt        text,
  sort_order integer NOT NULL DEFAULT 0
);
CREATE INDEX IF NOT EXISTS ww_product_images_product_idx ON wrapp.ww_product_images (product_id, sort_order);

CREATE TABLE IF NOT EXISTS wrapp.ww_variants (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id           uuid NOT NULL REFERENCES wrapp.ww_products (id) ON DELETE CASCADE,
  sku                  text NOT NULL UNIQUE,
  color                text NOT NULL,
  size                 text NOT NULL,
  stock_qty            integer NOT NULL DEFAULT 0,
  low_stock_threshold  integer NOT NULL DEFAULT 10,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_variants_stock_chk CHECK (stock_qty >= 0 AND low_stock_threshold >= 0),
  CONSTRAINT ww_variants_color_size_uidx UNIQUE (product_id, color, size)
);
CREATE INDEX IF NOT EXISTS ww_variants_product_idx ON wrapp.ww_variants (product_id);

CREATE TABLE IF NOT EXISTS wrapp.ww_inventory_adjustments (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id    uuid NOT NULL REFERENCES wrapp.ww_variants (id) ON DELETE CASCADE,
  previous_qty  integer NOT NULL,
  new_qty       integer NOT NULL,
  note          text,
  actor_id      uuid REFERENCES wrapp.ww_users (id),
  created_at    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_inventory_qty_chk CHECK (previous_qty >= 0 AND new_qty >= 0)
);
CREATE INDEX IF NOT EXISTS ww_inventory_variant_idx
  ON wrapp.ww_inventory_adjustments (variant_id, created_at DESC);

CREATE TABLE IF NOT EXISTS wrapp.ww_carts (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     uuid REFERENCES wrapp.ww_users (id) ON DELETE CASCADE,
  guest_token text,
  created_at  timestamptz NOT NULL DEFAULT now(),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_carts_owner_chk CHECK (user_id IS NOT NULL OR guest_token IS NOT NULL)
);
CREATE UNIQUE INDEX IF NOT EXISTS ww_carts_user_uidx ON wrapp.ww_carts (user_id) WHERE user_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS ww_carts_guest_uidx ON wrapp.ww_carts (guest_token) WHERE guest_token IS NOT NULL;

CREATE TABLE IF NOT EXISTS wrapp.ww_cart_items (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id    uuid NOT NULL REFERENCES wrapp.ww_carts (id) ON DELETE CASCADE,
  variant_id uuid NOT NULL REFERENCES wrapp.ww_variants (id),
  qty        integer NOT NULL,
  CONSTRAINT ww_cart_items_qty_chk CHECK (qty > 0),
  CONSTRAINT ww_cart_items_uidx UNIQUE (cart_id, variant_id)
);

CREATE TABLE IF NOT EXISTS wrapp.ww_wishlists (
  user_id    uuid NOT NULL REFERENCES wrapp.ww_users (id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES wrapp.ww_products (id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, product_id)
);

CREATE TABLE IF NOT EXISTS wrapp.ww_coupons (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code                 text NOT NULL UNIQUE,
  discount_type        text NOT NULL,
  discount_value       integer NOT NULL,
  min_subtotal_paise   integer NOT NULL DEFAULT 0,
  first_order_only     boolean NOT NULL DEFAULT false,
  prepaid_only         boolean NOT NULL DEFAULT false,
  usage_limit          integer,
  per_customer_limit   integer NOT NULL DEFAULT 1,
  used_count           integer NOT NULL DEFAULT 0,
  valid_from           timestamptz,
  valid_until          timestamptz,
  status               text NOT NULL DEFAULT 'active',
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_coupons_type_chk CHECK (discount_type IN ('percent', 'flat')),
  CONSTRAINT ww_coupons_value_chk CHECK (
    (discount_type = 'percent' AND discount_value BETWEEN 1 AND 100)
    OR (discount_type = 'flat' AND discount_value > 0)
  ),
  CONSTRAINT ww_coupons_limits_chk CHECK (
    min_subtotal_paise >= 0
    AND used_count >= 0
    AND per_customer_limit >= 1
    AND (usage_limit IS NULL OR usage_limit >= 0)
  ),
  CONSTRAINT ww_coupons_status_chk CHECK (status IN ('active', 'expired', 'disabled'))
);

CREATE TABLE IF NOT EXISTS wrapp.ww_orders (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number         text NOT NULL UNIQUE,
  user_id              uuid NOT NULL REFERENCES wrapp.ww_users (id),
  status               text NOT NULL DEFAULT 'placed',
  payment_method       text NOT NULL,
  payment_status       text NOT NULL DEFAULT 'pending',
  provider_order_id    text,
  provider_payment_id  text,
  subtotal_paise       integer NOT NULL,
  discount_paise       integer NOT NULL DEFAULT 0,
  shipping_paise       integer NOT NULL DEFAULT 0,
  total_paise          integer NOT NULL,
  coupon_id            uuid REFERENCES wrapp.ww_coupons (id),
  ship_name            text NOT NULL,
  ship_phone           text NOT NULL,
  ship_line1           text NOT NULL,
  ship_city            text NOT NULL,
  ship_state           text NOT NULL,
  ship_pin             text NOT NULL,
  internal_note        text,
  placed_at            timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  cancelled_at         timestamptz,
  CONSTRAINT ww_orders_status_chk CHECK (status IN ('placed', 'processing', 'packed', 'shipped', 'delivered', 'cancelled')),
  CONSTRAINT ww_orders_payment_method_chk CHECK (payment_method IN ('prepaid', 'cod')),
  CONSTRAINT ww_orders_payment_status_chk CHECK (payment_status IN ('pending', 'paid', 'failed', 'refunded', 'partial_refund')),
  CONSTRAINT ww_orders_money_chk CHECK (
    subtotal_paise >= 0 AND discount_paise >= 0 AND shipping_paise >= 0 AND total_paise >= 0
    AND total_paise = subtotal_paise - discount_paise + shipping_paise
  ),
  CONSTRAINT ww_orders_pin_chk CHECK (ship_pin ~ '^[0-9]{6}$'),
  CONSTRAINT ww_orders_phone_chk CHECK (ship_phone ~ '^[6-9][0-9]{9}$')
);
CREATE INDEX IF NOT EXISTS ww_orders_user_idx ON wrapp.ww_orders (user_id, placed_at DESC);
CREATE INDEX IF NOT EXISTS ww_orders_status_idx ON wrapp.ww_orders (status);

CREATE TABLE IF NOT EXISTS wrapp.ww_order_items (
  id               uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id         uuid NOT NULL REFERENCES wrapp.ww_orders (id) ON DELETE CASCADE,
  variant_id       uuid REFERENCES wrapp.ww_variants (id),
  product_name     text NOT NULL,
  sku              text NOT NULL,
  color            text NOT NULL,
  size             text NOT NULL,
  unit_mrp_paise   integer NOT NULL,
  unit_sale_paise  integer NOT NULL,
  qty              integer NOT NULL,
  line_total_paise integer NOT NULL,
  CONSTRAINT ww_order_items_qty_chk CHECK (qty > 0),
  CONSTRAINT ww_order_items_money_chk CHECK (
    unit_mrp_paise >= 0 AND unit_sale_paise >= 0 AND unit_sale_paise <= unit_mrp_paise
    AND line_total_paise = unit_sale_paise * qty
  )
);
CREATE INDEX IF NOT EXISTS ww_order_items_order_idx ON wrapp.ww_order_items (order_id);

CREATE TABLE IF NOT EXISTS wrapp.ww_coupon_redemptions (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  coupon_id  uuid NOT NULL REFERENCES wrapp.ww_coupons (id),
  user_id    uuid NOT NULL REFERENCES wrapp.ww_users (id),
  order_id   uuid NOT NULL UNIQUE REFERENCES wrapp.ww_orders (id),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ww_coupon_redemptions_user_idx
  ON wrapp.ww_coupon_redemptions (coupon_id, user_id);

CREATE TABLE IF NOT EXISTS wrapp.ww_order_status_events (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id    uuid NOT NULL REFERENCES wrapp.ww_orders (id) ON DELETE CASCADE,
  from_status text,
  to_status   text NOT NULL,
  actor_id    uuid REFERENCES wrapp.ww_users (id),
  note        text,
  created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ww_order_events_order_idx
  ON wrapp.ww_order_status_events (order_id, created_at);

CREATE SEQUENCE IF NOT EXISTS wrapp.ww_order_number_seq START 10000;
CREATE SEQUENCE IF NOT EXISTS wrapp.ww_return_number_seq START 1800;

CREATE TABLE IF NOT EXISTS wrapp.ww_shipments (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id             uuid NOT NULL UNIQUE REFERENCES wrapp.ww_orders (id) ON DELETE CASCADE,
  courier              text NOT NULL DEFAULT 'Delhivery',
  tracking_ref         text,
  provider_shipment_id text,
  status               text NOT NULL DEFAULT 'pickup_pending',
  last_event_at        timestamptz,
  created_at           timestamptz NOT NULL DEFAULT now(),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_shipments_status_chk CHECK (status IN ('pickup_pending', 'in_transit', 'out_for_delivery', 'delivered', 'exception'))
);
CREATE INDEX IF NOT EXISTS ww_shipments_tracking_idx ON wrapp.ww_shipments (tracking_ref);

CREATE TABLE IF NOT EXISTS wrapp.ww_returns (
  id                   uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  return_number        text NOT NULL UNIQUE,
  order_id             uuid NOT NULL REFERENCES wrapp.ww_orders (id),
  user_id              uuid NOT NULL REFERENCES wrapp.ww_users (id),
  reason               text NOT NULL,
  details              text,
  photo_urls           text[] NOT NULL DEFAULT '{}',
  pickup_status        text NOT NULL DEFAULT 'waiting_pickup',
  refund_status        text NOT NULL DEFAULT 'pending',
  refund_amount_paise  integer,
  requested_at         timestamptz NOT NULL DEFAULT now(),
  pickup_confirmed_at  timestamptz,
  decided_at           timestamptz,
  decided_by           uuid REFERENCES wrapp.ww_users (id),
  updated_at           timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_returns_pickup_chk CHECK (pickup_status IN ('waiting_pickup', 'scheduled', 'picked_up', 'pickup_failed')),
  CONSTRAINT ww_returns_refund_chk CHECK (refund_status IN ('pending', 'awaiting_review', 'ready_for_owner', 'refund_initiated', 'refund_confirmed', 'rejected')),
  CONSTRAINT ww_returns_amount_chk CHECK (refund_amount_paise IS NULL OR refund_amount_paise >= 0)
);
CREATE INDEX IF NOT EXISTS ww_returns_order_idx ON wrapp.ww_returns (order_id);
CREATE INDEX IF NOT EXISTS ww_returns_refund_idx ON wrapp.ww_returns (refund_status);

CREATE TABLE IF NOT EXISTS wrapp.ww_store_settings (
  id                            smallint PRIMARY KEY DEFAULT 1,
  store_name                    text NOT NULL DEFAULT 'WRRAP WEAR',
  support_email                 text NOT NULL DEFAULT 'support@wrrapwear.com',
  support_phone                 text,
  store_status                  text NOT NULL DEFAULT 'live',
  shipping_free_threshold_paise integer NOT NULL DEFAULT 150000,
  shipping_fee_paise            integer NOT NULL DEFAULT 9900,
  return_window_days            integer NOT NULL DEFAULT 7,
  refund_target_hours           integer NOT NULL DEFAULT 3,
  open_box_enabled              boolean NOT NULL DEFAULT false,
  announcement                  text,
  updated_at                    timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_store_settings_singleton_chk CHECK (id = 1),
  CONSTRAINT ww_store_settings_status_chk CHECK (store_status IN ('live', 'maintenance')),
  CONSTRAINT ww_store_settings_shipping_chk CHECK (
    shipping_free_threshold_paise >= 0 AND shipping_fee_paise >= 0
    AND return_window_days >= 0 AND refund_target_hours >= 0
  )
);

CREATE TABLE IF NOT EXISTS wrapp.ww_banners (
  id         uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  eyebrow    text,
  title      text NOT NULL,
  body       text,
  image_url  text,
  link_href  text,
  sort_order integer NOT NULL DEFAULT 0,
  is_active  boolean NOT NULL DEFAULT true
);

CREATE TABLE IF NOT EXISTS wrapp.ww_audit_logs (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id    uuid REFERENCES wrapp.ww_users (id),
  action      text NOT NULL,
  module      text NOT NULL,
  entity_type text,
  entity_id   text,
  before_data jsonb,
  after_data  jsonb,
  result      text NOT NULL DEFAULT 'success',
  created_at  timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ww_audit_result_chk CHECK (result IN ('success', 'failure'))
);
CREATE INDEX IF NOT EXISTS ww_audit_created_idx ON wrapp.ww_audit_logs (created_at DESC);
CREATE INDEX IF NOT EXISTS ww_audit_actor_idx ON wrapp.ww_audit_logs (actor_id);

CREATE TABLE IF NOT EXISTS wrapp.ww_schema_migrations (
  version    text PRIMARY KEY,
  applied_at timestamptz NOT NULL DEFAULT now()
);

CREATE OR REPLACE VIEW wrapp.ww_low_stock AS
SELECT
  v.id AS variant_id,
  v.sku,
  p.name AS product_name,
  v.color,
  v.size,
  v.stock_qty,
  v.low_stock_threshold
FROM wrapp.ww_variants v
JOIN wrapp.ww_products p ON p.id = v.product_id
WHERE v.stock_qty <= v.low_stock_threshold;

DO $$
DECLARE
  t text;
BEGIN
  FOREACH t IN ARRAY ARRAY[
    'ww_users', 'ww_staff_permissions', 'ww_products', 'ww_variants',
    'ww_carts', 'ww_coupons', 'ww_orders', 'ww_shipments',
    'ww_returns', 'ww_store_settings'
  ]
  LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS %I ON wrapp.%I', t || '_set_updated_at', t);
    EXECUTE format(
      'CREATE TRIGGER %I BEFORE UPDATE ON wrapp.%I FOR EACH ROW EXECUTE FUNCTION wrapp.ww_set_updated_at()',
      t || '_set_updated_at', t
    );
  END LOOP;
END $$;

INSERT INTO wrapp.ww_store_settings (id, announcement)
VALUES (1, 'Complimentary shipping on prepaid orders over ₹1,500. Use WELCOME10 for 10% off your first order.')
ON CONFLICT (id) DO NOTHING;

INSERT INTO wrapp.ww_categories (slug, name, sort_order) VALUES
  ('t-shirts', 'T-shirts', 1),
  ('shirts', 'Shirts', 2),
  ('hoodies', 'Hoodies', 3),
  ('bottoms', 'Bottoms', 4)
ON CONFLICT (slug) DO NOTHING;

INSERT INTO wrapp.ww_coupons (
  code, discount_type, discount_value, first_order_only, usage_limit, valid_until
) VALUES (
  'WELCOME10', 'percent', 10, true, 300, '2026-12-31'
)
ON CONFLICT (code) DO NOTHING;

INSERT INTO wrapp.ww_schema_migrations (version)
VALUES ('001_ww_init')
ON CONFLICT (version) DO NOTHING;

export type Role = "customer" | "app_admin" | "owner";

export type Session = {
  userId: string;
  role: Role;
  exp: number;
};

export type Permissions = {
  canProducts: boolean;
  canInventory: boolean;
  canOrders: boolean;
  canReturns: boolean;
  canCustomers: boolean;
  canLogistics: boolean;
};

export type Settings = {
  storeName: string;
  supportEmail: string;
  supportPhone: string;
  storeStatus: "live" | "maintenance";
  freeThresholdPaise: number;
  shippingFeePaise: number;
  returnWindowDays: number;
  refundTargetHours: number;
  openBox: boolean;
  announcement: string;
};

export type ProductCard = {
  id: string;
  sku: string;
  name: string;
  category: string;
  categorySlug: string;
  color: string;
  imageUrl: string | null;
  mrpPaise: number;
  salePaise: number;
  isNew: boolean;
  isBest: boolean;
  stock: number;
};

export type Variant = {
  id: string;
  sku: string;
  color: string;
  size: string;
  stock: number;
  threshold: number;
};

export type ProductDetail = ProductCard & {
  description: string;
  fabric: string;
  care: string;
  fitNote: string;
  variants: Variant[];
};

export type CartLine = {
  variantId: string;
  productId: string;
  sku: string;
  name: string;
  color: string;
  size: string;
  qty: number;
  stock: number;
  mrpPaise: number;
  salePaise: number;
  imageUrl: string | null;
};

export type OrderSummary = {
  orderNumber: string;
  placedAt: string;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  totalPaise: number;
  shipName: string;
};

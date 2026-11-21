import { guardOwner } from "@/lib/guards";
import { adminOrders } from "@/lib/staff-data";

export async function GET() {
  await guardOwner();
  const orders = await adminOrders();
  const header = "order_number,customer,phone,placed_at,payment,status,total_paise";
  const lines = orders.map((order) =>
    [order.order_number, order.ship_name, order.ship_phone, order.placed_at, order.payment_method, order.status, order.total_paise]
      .map((value) => `"${String(value).replaceAll('"', '""')}"`)
      .join(","),
  );
  return new Response([header, ...lines].join("\n"), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": "attachment; filename=ww-orders.csv",
    },
  });
}

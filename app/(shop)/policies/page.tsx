import { getSettings } from "@/lib/data";
import { inr } from "@/lib/format";

export default async function PoliciesPage() {
  const settings = await getSettings();
  return (
    <section className="page">
      <h1>Help and policies</h1>
      <div className="panel">
        <h3>Shipping policy</h3>
        <p className="muted">Prepaid orders of {inr(settings.freeThresholdPaise)} or more ship free. Other orders pay {inr(settings.shippingFeePaise)}. You can track an order after it is dispatched.</p>
        <h3>Returns and refunds</h3>
        <p className="muted">Delivered orders can be returned within {settings.returnWindowDays} days. After pickup is confirmed, the refund target is {settings.refundTargetHours} hours. The actual credit depends on the payment provider. The owner confirms the refund.</p>
        <h3>Open-box delivery</h3>
        <p className="muted">{settings.openBox ? "Open-box delivery is currently enabled where the courier supports it." : "Open-box delivery is currently turned off."}</p>
        <h3>Contact</h3>
        <p className="muted">{settings.supportEmail}{settings.supportPhone ? ` · ${settings.supportPhone}` : ""}</p>
        <h3>Privacy</h3>
        <p className="muted">Your mobile number, address and order details are used to complete the purchase and to fulfil returns.</p>
      </div>
    </section>
  );
}

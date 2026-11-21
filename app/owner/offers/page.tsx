import { saveCoupon } from "@/app/actions/staff";
import { Flash, Pill } from "@/components/flash";
import { coupons } from "@/lib/staff-data";

export default async function OffersPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const rows = await coupons();
  return (
    <>
      <h1>Offers and coupons</h1>
      <Flash error={query.error} notice={query.notice} />
      <form action={saveCoupon} className="panel" style={{ marginBottom: 16 }}>
        <h3>Create coupon</h3>
        <div className="formgrid">
          <div className="field"><label>Code</label><input name="code" required placeholder="WELCOME10" /></div>
          <div className="field">
            <label>Type</label>
            <select name="discountType"><option value="percent">Percent</option><option value="flat">Flat rupees</option></select>
          </div>
          <div className="field"><label>Value</label><input name="value" type="number" min={1} required /></div>
          <div className="field"><label>Usage limit</label><input name="usageLimit" type="number" min={1} /></div>
          <div className="field"><label>Valid until</label><input name="validUntil" type="date" /></div>
          <div className="field"><label><input type="checkbox" name="firstOrder" /> First order only</label></div>
          <div className="field"><label><input type="checkbox" name="prepaidOnly" /> Prepaid only</label></div>
        </div>
        <button className="btn solid" type="submit">Create offer</button>
      </form>
      <div className="tablewrap">
        <table>
          <thead><tr><th>Code</th><th>Discount</th><th>Usage</th><th>Rules</th><th>Status</th></tr></thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <td><b>{row.code}</b></td>
                <td>{row.discount_type === "percent" ? `${row.discount_value}%` : `₹${row.discount_value / 100}`}</td>
                <td>{row.used_count} / {row.usage_limit ?? "∞"}</td>
                <td>{row.first_order_only ? "First order" : "Any order"}</td>
                <td><Pill value={row.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

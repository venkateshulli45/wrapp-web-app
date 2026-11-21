import { inr } from "@/lib/format";
import { reportNumbers } from "@/lib/staff-data";

export default async function ReportsPage() {
  const data = await reportNumbers();
  const orders = Number(data?.orders ?? 0);
  const gross = Number(data?.gross ?? 0);
  const returns = Number(data?.returns ?? 0);
  return (
    <>
      <h1>Reports</h1>
      <p className="muted">Business performance from live orders.</p>
      <div className="stats">
        <div className="stat"><span className="muted">Gross sales</span><b>{inr(gross)}</b><div className="muted">Before discounts</div></div>
        <div className="stat"><span className="muted">Discounts</span><b>{inr(Number(data?.discounts ?? 0))}</b></div>
        <div className="stat"><span className="muted">Average order</span><b>{orders ? inr(Math.round(gross / orders)) : inr(0)}</b></div>
        <div className="stat"><span className="muted">Confirmed returns</span><b>{orders ? `${((returns / orders) * 100).toFixed(1)}%` : "0%"}</b></div>
      </div>
      <div className="panel">
        <h3>Revenue by payment</h3>
        <div className="line"><span>Prepaid</span><b>{inr(Number(data?.prepaid ?? 0))}</b></div>
        <div className="line"><span>Cash on delivery</span><b>{inr(Number(data?.cod ?? 0))}</b></div>
      </div>
    </>
  );
}

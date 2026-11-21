import { saveSettings } from "@/app/actions/staff";
import { Flash } from "@/components/flash";
import { getSettings } from "@/lib/data";

export default async function SettingsPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const query = await searchParams;
  const settings = await getSettings();
  return (
    <>
      <h1>Store settings</h1>
      <p className="muted">These values drive the storefront announcement, shipping and maintenance state.</p>
      <Flash error={query.error} notice={query.notice} />
      <form action={saveSettings} className="panel">
        <div className="formgrid">
          <div className="field"><label>Store name</label><input name="storeName" defaultValue={settings.storeName} required /></div>
          <div className="field"><label>Support email</label><input name="supportEmail" type="email" defaultValue={settings.supportEmail} required /></div>
          <div className="field"><label>Support phone</label><input name="supportPhone" defaultValue={settings.supportPhone} /></div>
          <div className="field">
            <label>Store status</label>
            <select name="storeStatus" defaultValue={settings.storeStatus}>
              <option value="live">Live</option>
              <option value="maintenance">Maintenance</option>
            </select>
          </div>
          <div className="field"><label>Free prepaid shipping from (₹)</label><input name="threshold" type="number" min={0} defaultValue={settings.freeThresholdPaise / 100} /></div>
          <div className="field"><label>Shipping fee (₹)</label><input name="fee" type="number" min={0} defaultValue={settings.shippingFeePaise / 100} /></div>
          <div className="field full"><label>Announcement</label><input name="announcement" defaultValue={settings.announcement} /></div>
          <div className="field"><label><input type="checkbox" name="openBox" defaultChecked={settings.openBox} /> Open-box delivery</label></div>
        </div>
        <button className="btn solid" type="submit">Save changes</button>
      </form>
    </>
  );
}

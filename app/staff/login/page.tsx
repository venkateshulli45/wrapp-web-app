import { staffLogin } from "@/app/actions/store";
import { Flash } from "@/components/flash";

export default async function StaffLoginPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const query = await searchParams;
  return (
    <main className="page" style={{ maxWidth: 520 }}>
      <div className="eyebrow">WRRAP WEAR staff</div>
      <h1>Sign in</h1>
      <Flash error={query.error} />
      <form action={staffLogin}>
        <div className="field"><label>Email</label><input name="email" type="email" required /></div>
        <div className="field"><label>Password</label><input name="password" type="password" required /></div>
        <button className="btn solid" type="submit">Continue</button>
      </form>
      <div className="notice">
        Owner: owner@wrrapwear.com / owner12345<br />
        App-Admin: ops@wrrapwear.com / ops12345
      </div>
    </main>
  );
}

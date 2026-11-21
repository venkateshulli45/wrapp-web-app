import { LoginPanel } from "@/components/login-panel";
import { safeNext } from "@/lib/format";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const query = await searchParams;
  return <LoginPanel nextPath={safeNext(query.next, "/account")} />;
}

export function log(event: string, details?: Record<string, string | number | null | undefined>) {
  const extra = details
    ? ` ${Object.entries(details)
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .map(([key, value]) => `${key}=${value}`)
        .join(" ")}`
    : "";
  console.log(`${new Date().toISOString()} ${event}${extra}`);
}

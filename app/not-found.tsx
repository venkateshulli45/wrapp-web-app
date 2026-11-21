import Link from "next/link";

export default function NotFound() {
  return (
    <main className="page">
      <h1>Page not found</h1>
      <Link className="btn solid" href="/">Back to WRRAP WEAR</Link>
    </main>
  );
}

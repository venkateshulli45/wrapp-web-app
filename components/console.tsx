"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

export function ConsoleNav({ items }: { items: { href: string; label: string }[] }) {
  const path = usePathname();
  return (
    <nav>
      {items.map((item) => {
        const active = path === item.href || (item.href.split("/").length > 2 && path.startsWith(item.href));
        return (
          <Link key={item.href} href={item.href} className={active ? "active" : ""}>
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}

"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { clsx } from "clsx";

const links = [
  { href: "/", label: "Simulation" },
  { href: "/recipes", label: "Recettes" },
  { href: "/inventory", label: "Inventaire" },
];

export function Nav() {
  const p = usePathname();
  return (
    <div className="flex gap-2 rounded-full bg-white/5 p-1 ring-1 ring-white/10">
      {links.map((l) => {
        const active = p === l.href;
        return (
          <Link
            key={l.href}
            href={l.href}
            className={clsx(
              "rounded-full px-4 py-2 text-sm font-semibold transition",
              active ? "bg-white text-brand-950" : "text-white/85 hover:text-white hover:bg-white/10"
            )}
          >
            {l.label}
          </Link>
        );
      })}
    </div>
  );
}

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState, type ReactNode } from "react";
import { Menu, Xmark } from "iconoir-react";
import { cn } from "@/lib/cn";

type Item = { href: string; label: string };

/** Nav marketing gaya HUD: mono kapital, halaman aktif = garis lime + kotak kecil di bawahnya. */
export function MarketingNav({ items, home, mobileExtra }: { items: Item[]; home: Item; mobileExtra?: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    setOpen(false);
  }
  const all = [home, ...items];
  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <>
      <div className="hidden flex-1 items-stretch justify-center self-stretch md:flex">
        {all.map((it) => {
          const active = isActive(it.href);
          return (
            <Link
              key={it.href}
              href={it.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex items-center px-4 font-mono text-[12px] uppercase tracking-[0.12em] transition-colors lg:px-5",
                active ? "text-signal" : "text-fg-2 hover:text-fg",
              )}
            >
              {it.label}
              {active && (
                <>
                  <span aria-hidden className="absolute inset-x-2 bottom-0 h-px bg-signal shadow-[0_0_8px_var(--color-signal)]" />
                  <span aria-hidden className="absolute bottom-2 left-1/2 size-1 -translate-x-1/2 bg-signal" />
                </>
              )}
            </Link>
          );
        })}
      </div>
      <button
        onClick={() => setOpen((v) => !v)}
        aria-label="Menu"
        aria-expanded={open}
        className="order-last grid size-11 place-items-center border border-line text-fg-2 hover:text-fg md:hidden"
      >
        {open ? <Xmark className="size-5" aria-hidden="true" /> : <Menu className="size-5" aria-hidden="true" />}
      </button>
      {open && (
        <div className="absolute inset-x-0 top-16 animate-pop-in border-b border-line bg-surface p-3 md:hidden">
          <div className="flex flex-col">
            {all.map((it) => (
              <Link
                key={it.href}
                href={it.href}
                aria-current={isActive(it.href) ? "page" : undefined}
                className={cn(
                  "flex h-12 items-center justify-between border-b border-line px-3 font-mono text-[13px] uppercase tracking-[0.12em] last:border-b-0",
                  isActive(it.href) ? "text-signal" : "text-fg-2",
                )}
              >
                {it.label}
                {isActive(it.href) && <span aria-hidden className="size-1.5 bg-signal" />}
              </Link>
            ))}
          </div>
          {mobileExtra && <div className="mt-3 border-t border-line px-1 pt-3">{mobileExtra}</div>}
        </div>
      )}
    </>
  );
}

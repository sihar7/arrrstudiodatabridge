"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import { DiscordMark } from "@/components/app/Discord";

// Rel vertikal kiri (desktop): teks "ikuti sinyal", tautan komunitas, batang progres gulir, nomor halaman.
// Satu listener scroll (rAF) yang hanya menulis transform — tanpa re-render React.
export function GridRail({ rail, scroll, discord, pages }: { rail: string; scroll: string; discord: string; pages: string[] }) {
  const pathname = usePathname();
  const index = Math.max(0, pages.findIndex((p) => (p === "/" ? pathname === "/" : pathname.startsWith(p))));
  const bar = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    let raf = 0;
    const update = () => {
      raf = 0;
      const max = document.documentElement.scrollHeight - window.innerHeight;
      bar.current?.style.setProperty("transform", `scaleY(${max > 0 ? Math.min(1, window.scrollY / max) : 0})`);
    };
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  return (
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-14 flex-col items-center border-r border-line bg-canvas/80 pb-6 pt-24 xl:flex">
      <span className="hud whitespace-nowrap [writing-mode:vertical-rl] rotate-180">{rail}</span>
      <a href={discord} target="_blank" rel="noopener" aria-label="Discord" className="mt-6 grid size-11 place-items-center text-fg-2 transition-colors hover:text-signal">
        <DiscordMark />
      </a>
      <span aria-hidden className="relative mt-6 w-px flex-1 bg-line">
        <span ref={bar} className="absolute inset-x-0 top-0 h-full origin-top bg-signal shadow-[0_0_8px_var(--color-signal)]" style={{ transform: "scaleY(0)" }} />
      </span>
      <span className="hud mt-6 whitespace-nowrap [writing-mode:vertical-rl] rotate-180">{scroll}</span>
      <span aria-hidden className="mt-4 size-2.5 rounded-full border border-signal bg-signal/30 shadow-[0_0_10px_var(--color-signal)]" />
      <span className="hud mt-4 text-center leading-tight">
        {String(index + 1).padStart(2, "0")}
        <br />/ {String(pages.length).padStart(2, "0")}
      </span>
    </aside>
  );
}

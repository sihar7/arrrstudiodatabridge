import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { LocaleSwitch } from "@/components/app/LocaleSwitch";
import { Spark } from "@/components/marketing/hud";
import { Logo } from "@/components/ui";
import { getMe } from "@/lib/server-api";

// Login/daftar "Grid": panel visual kiri (desktop) — potret avatar, kata bertekstur di area pudar bawah + garis data; formulir kanan.
export default async function AuthLayout({ children }: { children: ReactNode }) {
  if (await getMe()) redirect("/dashboard");
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,1fr)_minmax(0,560px)]">
      <div aria-hidden className="grid-sky" />
      <aside className="relative hidden overflow-hidden border-r border-line lg:block">
        <Image src="/grid/cta-zeze.webp" alt="" fill preload sizes="50vw" className="object-cover object-[50%_20%] [mask-image:linear-gradient(to_top,transparent_8%,#000_55%)]" />
        <div className="absolute inset-x-10 bottom-10 z-10 flex flex-col gap-5">
          <p className="text-grunge font-display text-[clamp(4.5rem,8vw,8rem)] font-black uppercase leading-[0.82]">DataBridge</p>
          <div className="flex items-end gap-4 border-t border-line pt-3">
            <span className="hud shrink-0 pb-1">{"// open cloud"}</span>
            <Spark seed={6} className="h-10" />
          </div>
        </div>
      </aside>
      <div className="flex min-h-dvh flex-col">
        <header className="flex h-16 w-full items-center justify-between border-b border-line px-5 sm:px-8">
          <Link href="/" aria-label="ARRR DataBridge home">
            <Logo />
          </Link>
          <LocaleSwitch />
        </header>
        <main className="flex flex-1 items-start justify-center px-5 pb-16 pt-10 sm:items-center sm:pt-0">{children}</main>
      </div>
    </div>
  );
}

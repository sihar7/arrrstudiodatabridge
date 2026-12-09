import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight } from "iconoir-react";
import { LocaleSwitch } from "@/components/app/LocaleSwitch";
import { GridRail } from "@/components/marketing/GridRail";
import { MarketingNav } from "@/components/marketing/MarketingNav";
import { btnPrimary } from "@/components/marketing/sections";
import { Logo } from "@/components/ui";
import { marketing } from "@/i18n/marketing";
import { getDict } from "@/i18n/server";
import { getHealth, getMe, getProviders } from "@/lib/server-api";
import { cn } from "@/lib/cn";

const ARR_DISCORD = "https://discord.gg/mtn3YmwjV";

// Layout publik "Grid": latar grid tetap · rel kiri (desktop) · header HUD (logo · nav · status sistem · CTA braket) · footer.
export default async function MarketingLayout({ children }: { children: ReactNode }) {
  const [{ t, locale }, me, online, providers] = await Promise.all([getDict(), getMe(), getHealth(), getProviders()]);
  const m = marketing[locale];
  const g = m.grid;
  const items = [
    { href: "/features", label: m.nav.features },
    { href: "/how-it-works", label: m.nav.how },
    { href: "/pricing", label: m.nav.pricing },
    { href: "/docs", label: m.nav.docs },
  ];
  const cta = me ? { href: "/dashboard", label: t.nav.dashboard } : { href: "/register", label: t.nav.getStarted };

  return (
    <div className="flex min-h-dvh flex-col xl:pl-14">
      <div aria-hidden className="grid-sky" />
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-surface-2 focus:px-4 focus:py-2">
        Skip to content
      </a>
      <GridRail rail={g.rail} scroll={g.scroll} discord={providers.discordInvite || ARR_DISCORD} pages={["/", ...items.map((i) => i.href)]} />

      <header className="sticky top-0 z-40 border-b border-line bg-canvas/90 backdrop-blur-sm">
        <nav className="relative mx-auto flex h-16 max-w-[1320px] items-center gap-4 px-5 sm:px-8" aria-label="Main">
          <Link href="/" aria-label="ARRR DataBridge home" className="shrink-0">
            <Logo />
          </Link>
          <MarketingNav items={items} home={{ href: "/", label: locale === "id" ? "Beranda" : "Home" }} mobileExtra={<LocaleSwitch />} />
          <div className="ml-auto flex items-center gap-3 md:ml-0">
            <span className="hidden sm:block">
              <LocaleSwitch />
            </span>
            <span className="hud hidden items-center gap-2 border border-line px-3 py-2 lg:flex">
              <span className={cn("size-1.5 rounded-full", online ? "animate-blink bg-signal shadow-[0_0_8px_var(--color-signal)]" : "bg-warn")} aria-hidden />
              {online ? g.online : g.offline}
            </span>
            {!me && (
              <Link href="/login" className="hud hidden h-10 items-center px-2 text-fg-2 transition-colors hover:text-fg sm:flex">
                {t.nav.signIn}
              </Link>
            )}
            <Link href={cta.href} className={cn(btnPrimary, "brackets h-10 max-sm:hidden")}>
              {cta.label}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
        </nav>
      </header>

      <main id="main" className="flex-1">
        {children}
      </main>

      <footer className="border-t border-line bg-surface">
        <div className="mx-auto grid max-w-[1320px] gap-8 px-5 py-12 sm:px-8 md:grid-cols-[1fr_auto_auto]">
          <div className="flex flex-col gap-3">
            <Logo />
            <p className="max-w-sm text-body-sm text-fg-3">{t.landing.footerTagline}</p>
          </div>
          <nav aria-label="Footer" className="grid grid-cols-2 gap-x-10 gap-y-1">
            {[...items, { href: "/login", label: t.nav.signIn }, { href: "/register", label: t.nav.getStarted }].map((it) => (
              <Link key={it.href} href={it.href} className="hud flex h-9 items-center text-fg-2 transition-colors hover:text-signal">
                {it.label}
              </Link>
            ))}
          </nav>
          <div className="flex flex-col gap-3 md:items-end">
            <LocaleSwitch />
            <p className="hud">
              © {new Date().getFullYear()} {t.landing.footerRights}
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

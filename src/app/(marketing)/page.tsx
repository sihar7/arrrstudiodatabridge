import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Play } from "iconoir-react";
import { GridClock, Globe, Spark } from "@/components/marketing/hud";
import { FeatureGrid, HowSteps, MigrationPreview, PricingGrid, SafetyBlock, Section, btnGhost, btnPrimary } from "@/components/marketing/sections";
import { TutorialVideo } from "@/components/marketing/TutorialVideo";
import { marketing } from "@/i18n/marketing";
import { getDict } from "@/i18n/server";
import { getMe } from "@/lib/server-api";

// Ikon kecil pita status (SVG garis lime).
const stripIcons = [
  <Spark key="s" seed={9} className="h-12" />,
  <svg key="h" viewBox="0 0 48 48" className="size-12" fill="none" stroke="var(--color-signal)" strokeWidth="1.2" aria-hidden="true">
    <path d="M24 3 42 13.5v21L24 45 6 34.5v-21Z" />
    <path d="M24 11 35 17.5v13L24 37 13 30.5v-13Z" strokeOpacity="0.6" />
    <path d="M24 19l5 3v6l-5 3-5-3v-6Z" fill="var(--color-signal)" fillOpacity="0.25" />
  </svg>,
  <svg key="r" viewBox="0 0 48 48" className="size-12" fill="none" aria-hidden="true">
    <circle cx="24" cy="24" r="20" stroke="var(--color-line-hover)" strokeWidth="3" />
    <circle cx="24" cy="24" r="20" stroke="var(--color-signal)" strokeWidth="3" strokeDasharray="100 126" transform="rotate(-90 24 24)" />
    <circle cx="24" cy="24" r="12" stroke="var(--color-signal)" strokeOpacity="0.5" strokeDasharray="2 3" />
  </svg>,
  <svg key="l" viewBox="0 0 48 48" className="size-12" fill="none" stroke="var(--color-signal)" strokeWidth="1.2" aria-hidden="true">
    <rect x="11" y="21" width="26" height="20" />
    <path d="M16 21v-6a8 8 0 0 1 16 0v6" />
    <path d="M24 28v6" strokeWidth="2" />
  </svg>,
];

export default async function Landing() {
  const [{ t, locale }, me] = await Promise.all([getDict(), getMe()]);
  const l = t.landing;
  const m = marketing[locale];
  const g = m.grid;
  const start = me ? "/dashboard" : "/register";

  return (
    <>
      {/* ══ Hero: judul bertekstur raksasa · potret avatar · panel arus data · pita status ══ */}
      <section className="relative mx-auto max-w-[1320px] overflow-hidden px-5 pt-10 sm:px-8 lg:pt-14">
        <div className="relative grid lg:min-h-[640px] lg:grid-cols-[1fr_300px] lg:gap-6">
          <div className="relative z-10 flex flex-col">
            <p className="hud flex items-center gap-2 text-signal">
              <span aria-hidden>▶</span> {l.eyebrow}
            </p>
            <h1 className="mt-5 font-display font-black uppercase leading-[0.84] tracking-[-0.01em]">
              <span className="text-grunge block text-[clamp(4rem,13vw,8.5rem)]">{g.heroTitle[0]}</span>
              <span className="text-grunge block text-[clamp(4rem,13vw,8.5rem)]">{g.heroTitle[1]}</span>
            </h1>
            <p className="mt-6 max-w-md text-sub text-fg">{g.heroLead}</p>
            <p className="mt-2 max-w-md text-body-sm text-fg-2">{l.subtitle}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href={start} className={`${btnPrimary} chamfer h-12 px-6`}>
                {me ? t.nav.dashboard : l.ctaPrimary}
                <ArrowRight className="size-4" aria-hidden="true" />
              </Link>
              <Link href="/how-it-works" className={`${btnGhost} h-12 px-6`}>
                {l.ctaSecondary}
              </Link>
            </div>
          </div>

          {/* Potret: di desktop di tengah-kanan, judul berakhir sebelum wajah; di HP di bawah teks. */}
          <div className="pointer-events-none relative -mx-5 mt-10 h-[420px] sm:-mx-8 lg:absolute lg:inset-y-0 lg:left-[38%] lg:right-[300px] lg:mx-0 lg:mt-0 lg:h-auto">
            <Image
              src="/grid/hero-arrr.webp"
              alt="Avatar Roblox MyNameIsArrr dengan visor siber hijau"
              fill
              priority
              sizes="(min-width: 1024px) 560px, 100vw"
              className="object-cover object-[50%_12%] [mask-image:radial-gradient(75%_70%_at_50%_40%,#000_55%,transparent_100%)]"
            />
          </div>

          <aside className="relative z-10 mt-8 flex flex-col border border-line bg-surface/85 backdrop-blur-sm lg:mt-0">
            <div className="flex items-center justify-between px-5 pt-4">
              <span className="hud">{g.feed}</span>
              <span className="hud tabular text-[10px]">X: 49.88 · Y: −73.56</span>
            </div>
            <div className="px-5 pt-2">
              <Spark seed={4} />
            </div>
            <div className="flex flex-col gap-2 border-b border-line px-5 pb-5 pt-3">
              <h2 className="font-mono text-[15px] uppercase tracking-[0.08em] text-fg">{g.feedTitle}</h2>
              <p className="font-mono text-[12px] leading-relaxed text-fg-2">{g.feedBody}</p>
              <Link href={me ? "/dashboard/connections?new=1" : "/register"} className="group mt-3 flex items-center justify-between gap-3 border border-signal-edge bg-forest/50 px-4 py-3 transition-colors hover:bg-forest">
                <span className="flex flex-col">
                  <span className="font-mono text-[12px] uppercase tracking-[0.1em] text-signal">{g.connect}</span>
                  <span className="hud text-[10px]">{g.connectSub}</span>
                </span>
                <ArrowUpRight className="size-5 shrink-0 text-signal transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" aria-hidden="true" />
              </Link>
            </div>
            <div className="flex flex-1 flex-col px-5 py-4">
              <span className="hud">{g.verify}</span>
              <div className="flex flex-1 items-end justify-between gap-2 pt-2">
                <Globe className="size-28 lg:size-36" />
                <div className="flex flex-col items-end gap-1 pb-2">
                  <span className="font-mono text-[28px] leading-none text-fg glow">{g.verifyValue}</span>
                  <span className="hud text-right">{g.verifyLabel}</span>
                  <span aria-hidden className="mt-1 flex gap-1">
                    {[0, 1, 2, 3, 4].map((i) => (
                      <span key={i} className="h-3 w-1 bg-signal" />
                    ))}
                  </span>
                </div>
              </div>
            </div>
          </aside>
        </div>

        <ul className="relative z-10 mt-6 grid border border-line bg-surface/90 backdrop-blur-sm sm:grid-cols-2 lg:-mt-2 lg:grid-cols-5">
          {g.strip.map((c, i) => (
            <li key={c.label} className="flex flex-col gap-3 border-line p-5 max-lg:border-b sm:max-lg:odd:border-r lg:border-r">
              <span className="hud">{c.label}</span>
              <div className="flex items-center gap-4">
                <span className="shrink-0">{stripIcons[i]}</span>
                {i === 0 ? null : <span className="font-mono text-[22px] leading-none text-fg">{c.value}</span>}
              </div>
              {i === 0 ? (
                <span className="flex items-baseline justify-between gap-2">
                  <span className="hud">{c.unit}</span>
                  <span className="font-mono text-[18px] text-fg tabular">{c.value}</span>
                </span>
              ) : (
                <span className="hud">{c.unit}</span>
              )}
            </li>
          ))}
          <li className="flex flex-col gap-3 p-5 max-lg:border-b-0 sm:col-span-2 lg:col-span-1">
            <span className="hud">{g.clock}</span>
            <GridClock zone={g.clockZone} />
          </li>
        </ul>
      </section>

      <Section first label={g.sectionLabel[4]} id="tutorial" title={m.landing.videoTitle} note={m.landing.videoBody}>
        <TutorialVideo locale={locale} label={m.landing.videoPlay} duration="1:30" />
      </Section>

      <Section label={g.sectionLabel[0]} title={l.featuresTitle} more={{ href: "/features", label: m.landing.allFeatures }}>
        <FeatureGrid l={l} soon={t.common.soon} />
      </Section>

      <Section label={g.sectionLabel[1]} title={l.howTitle} more={{ href: "/how-it-works", label: m.landing.fullHow }}>
        <HowSteps l={l} />
        <MigrationPreview l={l} />
      </Section>

      <Section label={g.sectionLabel[2]} title={l.safetyTitle}>
        <SafetyBlock l={l} />
      </Section>

      <Section label={g.sectionLabel[3]} title={l.pricingTitle} note={l.pricingNote} more={{ href: "/pricing#compare", label: m.landing.fullPricing }}>
        <PricingGrid l={l} ctaHref={me ? "/dashboard/settings" : "/register"} />
      </Section>

      {/* ══ Penutup ala poster: kata raksasa di belakang avatar Zeze ══ */}
      <section className="relative overflow-hidden border-t border-line">
        <div className="relative mx-auto grid max-w-[1320px] px-5 py-16 sm:px-8 lg:min-h-[560px] lg:grid-cols-[1fr_1fr] lg:items-end lg:py-20">
          <p aria-hidden className="text-grunge pointer-events-none absolute inset-x-0 top-10 select-none text-center font-display text-[clamp(4.5rem,17vw,15rem)] font-black uppercase leading-none tracking-[-0.01em] opacity-90">
            {g.ctaWord}
          </p>
          <div className="pointer-events-none relative order-first mx-auto h-[380px] w-full max-w-[440px] lg:absolute lg:inset-x-0 lg:bottom-0 lg:top-12 lg:h-auto">
            <Image
              src="/grid/cta-zeze.webp"
              alt="Avatar Roblox MyNameIsZeze dengan visor neon hijau"
              fill
              sizes="(min-width: 1024px) 440px, 90vw"
              className="object-cover object-top [mask-image:linear-gradient(to_bottom,#000_70%,transparent)]"
            />
          </div>
          <div className="relative z-10 flex max-w-sm flex-col gap-4 lg:pb-4">
            <h2 className="font-mono text-[18px] uppercase leading-snug tracking-[0.16em] text-fg">
              {g.ctaTitle[0]}
              <br />
              <span className="text-signal glow">{g.ctaTitle[1]}</span>
            </h2>
            <p className="text-body-sm text-fg-2">{g.ctaBody}</p>
            <Link href={start} className="chamfer mt-2 inline-flex h-12 w-fit items-center gap-3 border border-signal bg-canvas px-6 font-mono text-[13px] uppercase tracking-[0.16em] text-signal transition-colors hover:bg-signal hover:text-canvas">
              {g.ctaButton}
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
          </div>
          <div className="relative z-10 mt-8 flex flex-col gap-4 lg:mt-0 lg:items-end lg:pb-4 lg:text-right">
            <a href="#tutorial" className="group flex items-center gap-4">
              <span className="grid size-14 place-items-center rounded-full border border-signal text-signal transition-colors group-hover:bg-signal group-hover:text-canvas">
                <Play className="size-5" aria-hidden="true" />
              </span>
              <span className="font-mono text-[13px] uppercase leading-snug tracking-[0.16em] text-fg">
                {g.ctaWatch[0]}
                <br />
                {g.ctaWatch[1]}
              </span>
            </a>
          </div>
        </div>
      </section>
    </>
  );
}

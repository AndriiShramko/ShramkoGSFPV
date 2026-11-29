import type { Metadata } from "next";
import type { ReactNode } from "react";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AUTHOR, GOGGLES, GOGGLES_PAGE, REPO, flyPath } from "@/config/site";
import { VIDEOS } from "@/config/videos";
import type { Locale } from "@/i18n/routing";
import BgVideo from "@/components/BgVideo";
import BgVideos from "@/components/BgVideos";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import JsonLd from "@/components/JsonLd";
import { Ext } from "@/components/kit";
import StickyCTA from "@/components/StickyCTA";
import { pageMetadata } from "@/lib/meta";

/**
 * Shramko Goggles Link on the simulator's site: fly ShramkoGSFPV in DJI Goggles 3. A rewrite of the tool's page on the Drony
 * Bydgoszcz site, told from the simulator's side. Honest scope (the owner's facts for the campaign): checked live on DJI
 * Goggles 3 only (about 100 fps, 1080p, head pose 100 times a second to opentrack); Integra and Goggles 2 are "in the works",
 * never "supported"; no latency figure (not measured). The installer is not hosted here: the download buttons open the
 * Drony page, which asks for the e-mail first (GOGGLES.download). The demo video is a stored frame that links out to
 * YouTube: no frame, script or request to YouTube before a click, so the page needs no consent and no CSP change.
 */

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "goggles" });
  return pageMetadata({ locale: locale as Locale, page: GOGGLES_PAGE, title: t("title"), description: t("description") });
}

/** The tag of each row of "What you need", in the order of goggles.need.rows: required, checked live, in the works. */
const NEED_KINDS = ["req", "req", "ok", "req", "req", "plan"] as const;
const TAG: Record<(typeof NEED_KINDS)[number], string> = {
  req: "border-line-strong text-ink/85",
  ok: "border-accent/60 text-accent",
  plan: "border-warn/60 text-warn",
};

/** The sections in reading order; each h2 has the id `gg-<name>`. */
const H2 = "text-2xl font-semibold tracking-tight text-ink sm:text-3xl";
const COL = "mx-auto max-w-5xl px-4 sm:px-8";
const LINK = "link inline-flex min-h-11 items-center break-words";

function Section({ id, title, lead, children, tone = "plain" }: { id: string; title: string; lead?: string; children: ReactNode; tone?: "plain" | "surface" }) {
  return (
    <section aria-labelledby={`gg-${id}`} className={`border-t border-line ${tone === "surface" ? "bg-surface/50" : ""}`}>
      <div className={`${COL} py-14 sm:py-20`}>
        <h2 id={`gg-${id}`} className={`${H2} scroll-mt-20`}>
          {title}
        </h2>
        {lead ? <p className="mt-3 max-w-2xl text-lg text-muted">{lead}</p> : null}
        {children}
      </div>
    </section>
  );
}

type TD = { t: string; d: string };
type Row = { label: string; value: string; tag: string };

function Goggles({ locale }: { locale: Locale }) {
  const t = useTranslations();
  const why = t.raw("goggles.why.items") as TD[];
  const how = t.raw("goggles.how.items") as TD[];
  const steps = t.raw("goggles.steps.items") as string[];
  const rows = t.raw("goggles.need.rows") as Row[];
  const pills = t.raw("goggles.pills") as string[];
  const download = GOGGLES.download[locale];
  const newTab = <span className="sr-only"> {t("goggles.newTab")}</span>;
  const { scene } = VIDEOS.hero;
  const sceneTitle = t(`scenes.items.${scene}`);
  return (
    <>
      <JsonLd locale={locale} description={t("goggles.description")} />
      <BgVideos />
      <Header locale={locale} page={GOGGLES_PAGE} onLanding={false} />
      <main id="main" tabIndex={-1} className="pb-16 outline-none">
        {/* First screen: the promise and the two ways on (get the tool, fly the simulator). The simulator's Tunis loop behind it. */}
        <section aria-labelledby="gg-h1" className="relative isolate overflow-hidden">
          <BgVideo slot="hero" priority className="-z-20" />
          <div aria-hidden="true" className="absolute inset-0 -z-10 bg-bg/80 md:bg-transparent md:bg-gradient-to-r md:from-bg/95 md:via-bg/80 md:to-bg/40" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-bg" />
          <div className={`${COL} flex min-h-[calc(85svh-4rem)] flex-col justify-center py-14 sm:py-20`}>
            <p className="eyebrow">{t("goggles.eyebrow")}</p>
            <h1 id="gg-h1" className="mt-4 max-w-3xl text-4xl font-semibold leading-[1.08] tracking-tight text-ink [text-shadow:0_1px_12px_rgb(0_0_0/0.8)] sm:text-6xl">
              {t("goggles.h1")}
            </h1>
            <p className="mt-5 max-w-2xl text-lg text-ink/90 sm:text-xl">{t("goggles.lead")}</p>
            <ul className="mt-6 flex flex-wrap gap-2">
              {pills.map((p) => (
                <li key={p} className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-bg/60 px-3 py-1.5 text-sm text-ink/85">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
                  {p}
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
              <Ext href={download} className="btn-primary min-h-12 px-6">
                {t("goggles.get")}
                {newTab}
              </Ext>
              <a href={flyPath(locale)} data-track="fly_click" className="btn-secondary min-h-12 px-6">
                {t("nav.fly")}
              </a>
              <Ext href={GOGGLES.repo} className={`${LINK} sm:ml-2`}>
                {t("goggles.code")}
                {newTab}
              </Ext>
            </div>
            <p className="mt-4 max-w-2xl text-sm text-muted">{t("goggles.heroNote")}</p>
            <p className="mt-6 text-xs text-muted">
              {t("video.credit", { title: sceneTitle, name: AUTHOR.name })}{" "}
              <a href={`${flyPath(locale)}?scene=${scene}`} data-track="scene_open" data-p="showcase" className="link">
                {t("video.fly")}
                <span className="sr-only">: {sceneTitle}</span>
              </a>
            </p>
          </div>
        </section>

        <Section id="video" title={t("goggles.video.title")} lead={t("goggles.video.lead")} tone="surface">
          {/* a stored frame of the author's video; the click opens YouTube in a new tab (nothing is embedded) */}
          <a href={GOGGLES.video} target="_blank" rel="noopener noreferrer" className="group relative mt-8 block max-w-3xl overflow-hidden rounded-xl border border-line-strong">
            <img
              src="/media/goggles-demo-640.webp"
              srcSet="/media/goggles-demo-640.webp 640w, /media/goggles-demo-1280.webp 1280w"
              sizes="(min-width: 832px) 768px, calc(100vw - 2rem)"
              width={1280}
              height={720}
              loading="lazy"
              decoding="async"
              alt={t("goggles.video.alt")}
              className="block h-auto w-full"
            />
            <span aria-hidden="true" className="absolute inset-0 grid place-items-center bg-bg/20 transition-colors group-hover:bg-bg/0">
              <svg viewBox="0 0 68 48" width="68" height="48" className="drop-shadow-lg">
                <path d="M66.5 7.7c-.8-2.9-3-5.2-5.9-6C55.3.3 34 .3 34 .3S12.7.3 7.4 1.7c-2.9.8-5.1 3.1-5.9 6C.1 13 .1 24 .1 24s0 11 1.4 16.3c.8 2.9 3 5.2 5.9 6C12.7 47.7 34 47.7 34 47.7s21.3 0 26.6-1.4c2.9-.8 5.1-3.1 5.9-6C67.9 35 67.9 24 67.9 24s0-11-1.4-16.3z" className="fill-accent" />
                <path d="M27 34.3 45 24 27 13.7z" className="fill-accent-ink" />
              </svg>
            </span>
            <span className="sr-only">
              {t("goggles.video.play")} {t("goggles.newTab")}
            </span>
          </a>
          <ul className="mt-4 space-y-1">
            <li>
              <Ext href={GOGGLES.video} className={LINK}>
                {t("goggles.video.play")}
                {newTab}
              </Ext>
            </li>
            <li>
              <Ext href={GOGGLES.short} className={LINK}>
                {t("goggles.video.short")}
                {newTab}
              </Ext>
            </li>
          </ul>
          <p className="mt-3 max-w-2xl text-sm text-muted">{t("goggles.video.note")}</p>
        </Section>

        <Section id="why" title={t("goggles.why.title")} lead={t("goggles.why.lead")}>
          <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {why.map((x) => (
              <li key={x.t} className="rounded-xl border border-line bg-surface p-5">
                <h3 className="font-semibold text-ink">{x.t}</h3>
                <p className="mt-2 text-sm text-muted">{x.d}</p>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="steps" title={t("goggles.steps.title")} tone="surface">
          <ol className="mt-8 max-w-3xl space-y-4">
            {steps.map((s, i) => (
              <li key={s} className="flex gap-4">
                <span aria-hidden="true" className="grid h-8 w-8 shrink-0 place-items-center rounded-full border border-accent/70 font-mono text-sm text-accent">
                  {i + 1}
                </span>
                <span className="pt-1 text-ink/90">{s}</span>
              </li>
            ))}
          </ol>
          <p className="mt-6 flex flex-wrap gap-3">
            <Ext href={download} className="btn-primary min-h-12 px-5">
              {t("goggles.get")}
              {newTab}
            </Ext>
            <a href={flyPath(locale)} data-track="fly_click" className="btn-secondary min-h-12 px-5">
              {t("nav.fly")}
            </a>
          </p>
          <p className="mt-6 max-w-3xl rounded-md border border-line-strong px-4 py-3 text-sm text-muted">{t("goggles.steps.note")}</p>
        </Section>

        <Section id="need" title={t("goggles.need.title")} lead={t("goggles.need.lead")}>
          <ul className="mt-8 max-w-3xl space-y-2">
            {rows.map((r, i) => (
              <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 rounded-lg border border-line bg-surface px-4 py-3">
                <span className="font-semibold text-ink">{r.label}</span>
                <span className={`row-span-2 justify-self-end whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${TAG[NEED_KINDS[i] ?? "req"]}`}>{r.tag}</span>
                <span className="text-sm text-muted">{r.value}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section id="how" title={t("goggles.how.title")} lead={t("goggles.how.lead")} tone="surface">
          <ol className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            {how.map((x, i) => (
              <li key={x.t} className="rounded-xl border border-line bg-surface p-4">
                <span aria-hidden="true" className="font-mono text-sm text-accent">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-2 font-semibold text-ink">{x.t}</h3>
                <p className="mt-1 text-sm text-muted">{x.d}</p>
              </li>
            ))}
          </ol>
        </Section>

        <Section id="download" title={t("goggles.download.title")}>
          <div className="mt-6 max-w-3xl rounded-xl border border-accent/40 bg-surface p-6">
            <p className="text-ink/90">{t("goggles.download.text")}</p>
            <p className="mt-5">
              <Ext href={download} className="btn-primary min-h-12 px-6">
                {t("goggles.download.button")}
                {newTab}
              </Ext>
            </p>
          </div>
        </Section>

        <Section id="open" title={t("goggles.open.title")} tone="surface">
          <p className="mt-3 max-w-3xl text-ink/85">{t("goggles.open.text")}</p>
          <p className="mt-3 max-w-3xl text-ink/85">{t("goggles.open.more")}</p>
          <ul className="mt-4 space-y-1">
            <li>
              <Ext href={GOGGLES.repo} className={LINK}>
                {t("goggles.open.repo")}
                {newTab}
              </Ext>
            </li>
            <li>
              <Ext href={REPO} className={LINK} track="cta_click" p="github">
                {t("goggles.open.sim")}
                {newTab}
              </Ext>
            </li>
            <li>
              <a href={`mailto:${AUTHOR.email}`} data-track="cta_click" data-p="email" className={LINK}>
                {t("goggles.open.write")}: {AUTHOR.email}
              </a>
            </li>
          </ul>
        </Section>
      </main>
      <Footer locale={locale} page={GOGGLES_PAGE} />
      <StickyCTA locale={locale} label={t("sticky.cta")} note={t("sticky.note")} />
    </>
  );
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <Goggles locale={locale as Locale} />;
}

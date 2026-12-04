import type { Metadata } from "next";
import { useTranslations } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AGENT_PROMPT, AUTHOR, GOOD_FIRST_ISSUES, REPO, REPO_BLOB, flyPath, soundStartPath } from "@/config/site";
import type { Locale } from "@/i18n/routing";
import { Ext, Section } from "@/components/kit";
import BgVideo from "@/components/BgVideo";
import BgVideos from "@/components/BgVideos";
import CatalogGrid from "@/components/CatalogGrid";
import CopyBlock from "@/components/CopyBlock";
import DeferImages from "@/components/DeferImages";
import Footer from "@/components/Footer";
import Gallery from "@/components/Gallery";
import type { GalleryItem } from "@/components/Gallery";
import Header from "@/components/Header";
import HeroMedia from "@/components/HeroMedia";
import JsonLd from "@/components/JsonLd";
import LeadForm from "@/components/LeadForm";
import LiveNumbers from "@/components/LiveNumbers";
import Parallax from "@/components/Parallax";
import PressList from "@/components/PressList";
import RandomScene from "@/components/RandomScene";
import Roadmap from "@/components/Roadmap";
import type { RoadmapLabels } from "@/components/Roadmap";
import ScenePaste from "@/components/ScenePaste";
import ShareButtons from "@/components/ShareButtons";
import SettingsCatalog from "@/components/SettingsCatalog";
import ShotBackdrop from "@/components/ShotBackdrop";
import ShotBand from "@/components/ShotBand";
import ShotImage from "@/components/ShotImage";
import StickyCTA from "@/components/StickyCTA";
import Tour from "@/components/Tour";
import { VIDEOS } from "@/config/videos";
import type { VideoSlot } from "@/config/videos";
import { pageMetadata } from "@/lib/meta";
import { pressItems } from "@/lib/supporters";
import { SHOTS, absolute, full, panel, shot, shotDate } from "@/lib/shots";
import type { ShotCaption } from "@/lib/shots";
import catalogSnapshot from "@/generated/catalog.json";
import { buildBoard, parseRoadmap, viewItems } from "@/lib/roadmap";
import type { RoadmapItem } from "@/lib/roadmap";
import { keepTogether } from "@/lib/text";
import roadmapSnapshot from "@/generated/roadmap.json";

type TD = { t: string; d: string };
type QA = { q: string; a: string };
type CraftRow = { k: string; v: string; src: "manufacturer" | "measured" | "claim" | "estimate" };
type RadioRow = { browser: string; input: string; status: string; level: "sim" | "emu" | "none" | "view" };
type CompareRow = { k: string; cells: string[] };
type Thanks = { name: string; license: string; d: string; href: string };

/**
 * The roadmap the page is built with (src/generated/roadmap.json: the owner's store at build time, or the
 * seed; scripts/roadmap.mjs). The Roadmap component refreshes it in the browser. A snapshot with nothing to
 * show stops the build instead of shipping an empty board.
 */
const ROADMAP: RoadmapItem[] = (() => {
  const items = parseRoadmap(roadmapSnapshot.roadmap);
  if (!items?.length) throw new Error("src/generated/roadmap.json has no roadmap item to show (scripts/roadmap.mjs)");
  return items;
})();

/** Screenshots named in the structured data (the rest are on the page). */
const LD_SHOTS = ["flight-tunis", "voxels", "wizard-throttle", "pause", "drones", "settings", "crash", "cinema", "voxels-only", "walls", "betaflight", "keys", "m-touch", "picker", "superspl", "stats-card", "mode-chip", "crash-toast", "video-export"];

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "meta" });
  return pageMetadata({ locale: locale as Locale, page: "", title: t("title"), description: t("description"), ogTitle: t("ogTitle") });
}

const SRC_STYLE: Record<CraftRow["src"], string> = {
  manufacturer: "border-line-strong text-muted",
  measured: "border-accent/50 text-accent",
  claim: "border-warn/50 text-warn",
  estimate: "border-line-strong text-muted",
};

const LEVEL_STYLE: Record<RadioRow["level"], string> = {
  emu: "border-accent/50 text-accent",
  sim: "border-warn/50 text-warn",
  none: "border-warn/50 text-warn",
  view: "border-line-strong text-muted",
};

/**
 * A real flight behind a block: heavy veil under the text column, the flight clear on the right.
 * On a narrow screen the block is far taller than wide, so the 2:1 loop covers only its first
 * 80 % of a screen (cover over the whole block would show a blurred sliver), fading into the page.
 */
function VideoBackdrop({ slot }: { slot: VideoSlot }) {
  return (
    <div aria-hidden="true" className="absolute inset-0 -z-10">
      <BgVideo slot={slot} className="bottom-auto h-[80svh] lg:bottom-0 lg:h-auto" />
      <div className="absolute inset-x-0 top-[calc(80svh-12rem)] h-48 bg-gradient-to-b from-transparent to-bg lg:hidden" />
      <div className="absolute inset-0 bg-bg/75 lg:bg-transparent lg:bg-gradient-to-r lg:from-bg/95 lg:via-bg/75 lg:to-bg/30" />
      <div className="absolute inset-x-0 top-0 h-28 bg-gradient-to-b from-bg to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-t from-bg to-transparent" />
    </div>
  );
}

/** The scan a background flight was recorded in, credited like the showcase cards, with a link to fly it. */
function VideoCredit({ slot, locale, className = "" }: { slot: VideoSlot; locale: Locale; className?: string }) {
  const t = useTranslations();
  const { scene } = VIDEOS[slot];
  const title = t(`scenes.items.${scene}`);
  return (
    <p className={`text-xs text-muted ${className}`}>
      {t("video.credit", { title, name: AUTHOR.name })}{" "}
      <a href={`${flyPath(locale)}?scene=${scene}`} data-track="scene_open" data-p="showcase" className="link">
        {t("video.fly")}
        <span className="sr-only">: {title}</span>
      </a>
    </p>
  );
}

function Landing({ locale }: { locale: Locale }) {
  const t = useTranslations();
  const press = pressItems();
  const how = t.raw("how.steps") as TD[];
  const real = t.raw("real.items") as TD[];
  const craft = t.raw("real.craft.rows") as CraftRow[];
  const radios = t.raw("radios.rows") as RadioRow[];
  const compareCols = t.raw("compare.cols") as string[];
  const compareRows = t.raw("compare.rows") as CompareRow[];
  const risks = t.raw("risks.items") as TD[];
  const faq = t.raw("faq.items") as QA[];
  const thanks = t.raw("opensource.thanks") as Thanks[];
  const heroFacts = t.raw("hero.facts") as string[];
  const locItems = t.raw("locations.items") as TD[];
  const scaleSteps = t.raw("scale.steps") as string[];
  const scaleStops = t.raw("scale.stops") as { k: string; d: string }[];
  const featGroups = Object.entries(t.raw("features.groups") as Record<string, string>).map(([id, title]) => ({ id, title }));
  const roadmap = viewItems(ROADMAP, locale);
  const doneByGroup = Object.fromEntries(buildBoard(roadmap, featGroups.map((g) => g.id)).done.map((g) => [g.group ?? "more", g.items.length]));
  const roadmapLabels: RoadmapLabels = {
    status: { done: t("features.status.done"), in_progress: t("features.status.progress"), planned: t("features.status.planned") },
    count: { done: t("features.count.done"), in_progress: t("features.count.progress"), planned: t("features.count.planned") },
    nowTitle: t("features.nowTitle"),
    progressTitle: t("features.progressTitle"),
    progressNote: t("features.progressNote"),
    plannedTitle: t("features.plannedTitle"),
    plannedNote: t("features.plannedNote"),
    more: t("features.more"),
    pilot: t("features.pilot"),
    empty: t("features.empty"),
  };
  const fly = flyPath(locale);
  const caps = t.raw("shots.items") as Record<string, ShotCaption>;
  const shots = SHOTS.filter((s) => caps[s.id]);
  // the grid shows each menu as its crop (readable small), the lightbox the whole screen
  const gallery: GalleryItem[] = shots.map((s) => {
    const th = panel(s);
    return { id: s.id, t: caps[s.id].t, d: caps[s.id].d, open: t("shots.gallery.open", { title: caps[s.id].t }), phone: s.device === "mobile", thumb: { small: th.small, large: th.large }, full: s.large };
  });
  const ldShots = LD_SHOTS.filter((id) => caps[id]).map((id) => {
    const s = full(shot(id));
    return { url: absolute(s), caption: `${caps[id].t}: ${caps[id].d}`, width: s.large.w, height: s.large.h };
  });

  return (
    <>
      <JsonLd locale={locale} description={t("meta.description")} faq={faq} features={roadmap.filter((v) => v.status === "done").map((v) => v.title)} screenshots={ldShots} />
      <Parallax />
      <DeferImages />
      <BgVideos />
      <Header locale={locale} page="" onLanding />

      <main id="main" tabIndex={-1} className="outline-none">
        {/* 1. Hero */}
        <section id="top" aria-labelledby="top-title" className="relative isolate overflow-hidden">
          <HeroMedia />
          <div aria-hidden="true" className="absolute inset-0 bg-bg/75 md:bg-transparent md:bg-gradient-to-r md:from-bg/95 md:via-bg/75 md:to-bg/35" />
          <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-b from-transparent to-bg" />
          <div className="relative mx-auto flex min-h-[calc(100svh-4rem)] max-w-6xl flex-col justify-center px-4 py-16 sm:px-8 sm:py-24">
            <p className="eyebrow">{t("hero.eyebrow")}</p>
            <h1 id="top-title" className="mt-4 max-w-4xl text-[2.35rem] font-semibold leading-[1.05] tracking-tight text-ink sm:text-6xl lg:text-7xl">
              {t("hero.h1")}
            </h1>
            <p className="mt-6 max-w-2xl text-lg text-ink/85 sm:text-xl">{t("hero.sub")}</p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <a href={fly} data-track="fly_click" className="btn-primary min-h-14 px-7 text-lg">
                {t("hero.cta")}
                <span aria-hidden="true">→</span>
              </a>
              <p className="text-sm text-muted sm:ml-2 sm:max-w-xs">{t("hero.ctaNote")}</p>
            </div>
            <div className="mt-10">
              <ScenePaste locale={locale} label={t("hero.paste.label")} placeholder={t("hero.paste.placeholder")} button={t("hero.paste.button")} hint={t("hero.paste.hint")} empty={t("hero.paste.empty")} />
            </div>
            <ShareButtons where="hero" />
            <ul className="mt-12 flex flex-wrap gap-x-6 gap-y-2 font-mono text-[13px] text-muted">
              {heroFacts.map((f) => (
                <li key={f} className="flex items-center gap-2">
                  <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-accent" />
                  {f}
                </li>
              ))}
            </ul>
            <VideoCredit slot="hero" locale={locale} className="mt-4" />
          </div>
        </section>

        {/* 1. Fly by Sound: a band right after the first screen, no section number (01-17 stay as they are) */}
        <section id="fly-by-sound" aria-labelledby="fly-by-sound-title" className="scroll-mt-16 border-t border-line bg-surface/50">
          <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
            <p className="eyebrow">{t("soundBand.eyebrow")}</p>
            <h2 id="fly-by-sound-title" className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
              {t("soundBand.h2")}
            </h2>
            <p className="mt-4 max-w-2xl text-lg text-ink/85">{t("soundBand.text")}</p>
            {/* the band's main button starts the mode itself; the link tells who it is for */}
            <p className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
              <a href={soundStartPath(locale)} data-track="fly_click" data-p="sound-band" className="btn-primary inline-flex min-h-12 items-center px-5">
                {t("sound.start.button")}
              </a>
              <a href={`/${locale}/sound/#sound-who`} data-track="cta_click" data-p="sound-band" className="link inline-flex min-h-11 items-center text-lg">
                {t("soundBand.link")}
                <span aria-hidden="true" className="ml-2">→</span>
              </a>
            </p>
          </div>
        </section>

        {/* 1a. News: every walkable SuperSplat scan is a place to fly; random, next on crash, your own scan */}
        <Section id="locations" index="01" eyebrow={t("locations.eyebrow")} title={t("locations.h2")} lead={t("locations.lead")} backdrop={<VideoBackdrop slot="locations" />}>
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-start">
            <div>
              <ul className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
                {locItems.map((it) => (
                  <li key={it.t} className="border-l border-accent/50 pl-4">
                    <h3 className="text-lg font-semibold text-ink">{it.t}</h3>
                    <p className="mt-1.5 text-ink/80">{it.d}</p>
                  </li>
                ))}
              </ul>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <RandomScene href={fly} className="btn-primary min-h-14 px-7 text-lg sm:shrink-0">
                  {t("locations.random")}
                  <span aria-hidden="true">→</span>
                </RandomScene>
                <p className="text-sm text-muted sm:ml-2 sm:max-w-xs">{t("locations.randomNote")}</p>
              </div>
              <div className="mt-8">
                <ScenePaste id="scene-link-own" locale={locale} label={t("locations.own")} placeholder={t("hero.paste.placeholder")} button={t("hero.paste.button")} hint={t("locations.ownHint")} empty={t("hero.paste.empty")} />
              </div>
              <p className="mt-8 text-sm">
                <a href={`/${locale}/scenes/`} className="link inline-flex min-h-11 items-center">
                  {t("locations.scenesLink")}
                  <span aria-hidden="true">&nbsp;→</span>
                </a>
              </p>
            </div>
            <figure className="lg:mt-1">
              {/* the picker sits in the middle 60 % of the screen: the box (cover) shows that part, large enough to read */}
              <ShotImage shot={full(shot("superspl"))} defer sizes="(min-width: 1024px) 840px, 170vw" alt={t("locations.shotAlt")} className="aspect-[480/450]! w-full rounded-xl border border-line-strong bg-surface-2 object-cover shadow-2xl shadow-black/60" />
              <figcaption className="mt-3 text-sm text-muted">{caps.superspl?.d}</figcaption>
            </figure>
          </div>
          <VideoCredit slot="locations" locale={locale} className="mt-10" />
        </Section>

        {/* 1b. News: scene scale x0.25..x100, a room flown like a city */}
        {/* Press band after section 01 (its scan picture stays in the first screen's lazy range): articles and videos about the simulator (joined supporters' reviews + press.json), no section number */}
        {press.length ? (
          <section id="press" aria-labelledby="press-band-title" className="scroll-mt-16 border-t border-line" data-testid="press-band">
            <div className="mx-auto w-full max-w-6xl px-4 py-12 sm:px-8 sm:py-16">
              <p className="eyebrow">{t("pressBand.eyebrow")}</p>
              <h2 id="press-band-title" className="mt-3 max-w-3xl text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
                {t("pressBand.h2")}
              </h2>
              <p className="mt-4 max-w-2xl text-lg text-ink/85">{t("pressBand.text")}</p>
              <div className="mt-8">
                <PressList items={press} locale={locale} compact />
              </div>
              <p className="mt-6">
                <a href={`/${locale}/supporters/#press`} className="link inline-flex min-h-11 items-center text-lg">
                  {t("pressBand.link")}
                  <span aria-hidden="true" className="ml-2">→</span>
                </a>
              </p>
            </div>
          </section>
        ) : null}

        <Section id="scale" index="02" eyebrow={t("scale.eyebrow")} title={t("scale.h2")} lead={t("scale.lead")} backdrop={<VideoBackdrop slot="scale" />}>
          <div className="mt-10 grid gap-10 lg:grid-cols-[1.15fr_1fr] lg:items-start">
            <div>
              <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {scaleStops.map((s) => (
                  <div key={s.k} className="flex flex-col-reverse justify-end gap-1.5 rounded-xl border border-line-strong bg-bg/70 p-4 backdrop-blur-sm">
                    <dt className="text-sm leading-snug text-ink/80">{s.d}</dt>
                    <dd className="font-mono text-2xl font-semibold leading-none text-accent">{s.k}</dd>
                  </div>
                ))}
              </dl>
              <ol className="mt-8 grid gap-3">
                {scaleSteps.map((s, i) => (
                  <li key={s} className="flex gap-4">
                    <span aria-hidden="true" className="font-mono text-sm leading-7 text-accent">
                      0{i + 1}
                    </span>
                    <span className="text-ink/90">{s}</span>
                  </li>
                ))}
              </ol>
              <p className="mt-8 max-w-prose text-ink/80" data-testid="scale-macro">
                {t("scale.macro")}
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:items-center">
                <a href={`${fly}?scene=${VIDEOS.scale.scene}`} data-track="fly_click" className="btn-primary min-h-14 px-7 text-lg sm:shrink-0">
                  {t("scale.cta")}
                  <span aria-hidden="true">→</span>
                </a>
                <p className="text-sm text-muted sm:ml-2 sm:max-w-xs">{t("scale.ctaNote")}</p>
              </div>
            </div>
            <figure className="lg:mt-1">
              <ShotImage shot={panel(shot("scene-size"))} defer sizes="(min-width: 1024px) 500px, 100vw" alt={t("scale.shotAlt")} className="w-full rounded-xl border border-line-strong bg-surface-2 shadow-2xl shadow-black/60" />
              <figcaption className="mt-3 text-sm text-muted">{caps["scene-size"]?.d}</figcaption>
            </figure>
          </div>
          <VideoCredit slot="scale" locale={locale} className="mt-10" />
        </Section>

        {/* 1c. Real screenshots sliding with the scroll (decorative; the tour and gallery caption them) */}
        <ShotBand label={t("shots.band", { n: shots.length })} />

        {/* 1c. Tour: each feature group next to the screens that show it */}
        <Section id="tour" index="03" eyebrow={t("shots.tour.eyebrow")} title={t("shots.tour.h2")} lead={t("shots.tour.lead", { n: shots.length, date: shotDate(locale) })}>
          <Tour doneByGroup={doneByGroup} />
        </Section>

        {/* 1d. What you can set up: the roadmap (done / in progress / planned), from the owner's ideas store */}
        <Section id="features" index="04" eyebrow={t("features.eyebrow")} title={keepTogether(t("features.h2"))} lead={t("features.lead")} tone="surface">
          <Roadmap
            locale={locale}
            initial={roadmap}
            groups={featGroups}
            labels={roadmapLabels}
            nowNote={t.rich("features.nowNote", {
              link: (chunks) => (
                <a href="#radios" className="link">
                  {chunks}
                </a>
              ),
            })}
          />

          <div className="mt-8 flex flex-col gap-4 rounded-xl border border-accent/30 bg-bg p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
            <div>
              <p className="text-lg font-semibold text-ink">{t("features.suggest")}</p>
              <p className="mt-1 text-sm text-muted">{t("features.suggestNote")}</p>
            </div>
            <a href="#contact" data-feedback-open="idea" data-testid="roadmap-suggest" className="btn-secondary min-h-12 shrink-0 px-6">
              {t("features.suggestLink")}
              <span aria-hidden="true">→</span>
            </a>
          </div>
        </Section>

        {/* 1e. Every screen, one by one */}
        <Section id="gallery" index="05" eyebrow={t("shots.gallery.eyebrow")} title={t("shots.gallery.h2")} lead={t("shots.gallery.lead")}>
          <Gallery items={gallery} labels={{ label: t("shots.gallery.label"), prev: t("shots.gallery.prev"), next: t("shots.gallery.next"), close: t("shots.gallery.close"), count: t.raw("shots.gallery.count") as string, phone: t("shots.gallery.phone") }} />
        </Section>

        {/* 2. How it works */}
        <Section id="how" index="06" eyebrow={t("how.eyebrow")} title={t("how.h2")} lead={t("how.lead")} backdrop={<ShotBackdrop id="flight-garden" />}>
          <ol className="mt-10 grid gap-4 md:grid-cols-3">
            {how.map((s, i) => (
              <li key={s.t} className="rounded-xl border border-line bg-surface p-6">
                <p className="font-mono text-sm text-accent">0{i + 1}</p>
                <h3 className="mt-3 text-xl font-semibold text-ink">{s.t}</h3>
                <p className="mt-2 text-muted">{s.d}</p>
              </li>
            ))}
          </ol>
        </Section>

        {/* 3. Why it feels real */}
        <Section id="real" index="07" eyebrow={t("real.eyebrow")} title={t("real.h2")} lead={t("real.lead")} tone="surface" backdrop={<ShotBackdrop id="voxels-only" tone="voxel" drift={-70} />}>
          <div className="mt-10 grid gap-8 lg:grid-cols-[1.25fr_1fr]">
            <ul className="grid gap-x-8 gap-y-7 sm:grid-cols-2">
              {real.map((it) => (
                <li key={it.t} className="border-l border-accent/40 pl-4">
                  <h3 className="text-lg font-semibold text-ink">{it.t}</h3>
                  <p className="mt-1.5 text-muted">{it.d}</p>
                </li>
              ))}
            </ul>
            <article aria-labelledby="craft-title" className="self-start rounded-xl border border-line bg-bg p-5 sm:p-6">
              <p className="eyebrow text-muted">{t("real.craft.eyebrow")}</p>
              <h3 id="craft-title" className="mt-2 text-xl font-semibold text-ink">
                {t("real.craft.title")}
              </h3>
              <p className="mt-1 text-sm text-muted">{t("real.craft.sub")}</p>
              <dl className="mt-5 divide-y divide-line border-y border-line">
                {craft.map((r) => (
                  <div key={r.k} className="grid gap-x-4 gap-y-1 py-3 sm:grid-cols-[8.5rem_minmax(0,1fr)]">
                    <dt className="text-sm text-muted sm:pt-0.5">{r.k}</dt>
                    <dd className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                      <span className="font-mono text-[15px] text-ink">{r.v}</span>
                      <span className={`inline-flex whitespace-nowrap rounded-full border px-2 py-0.5 text-xs ${SRC_STYLE[r.src]}`}>{t(`real.craft.src.${r.src}`)}</span>
                    </dd>
                  </div>
                ))}
              </dl>
              <p className="mt-4 text-xs text-muted">{t("real.craft.note")}</p>
            </article>
          </div>
        </Section>

        {/* 3b. Every setting, key and drone: generated from the settings schema (scripts/gen-catalog.ts) */}
        <Section id="tune" index="08" eyebrow={t("tune.eyebrow")} title={keepTogether(t("tune.h2"))} lead={t("tune.lead")}>
          <SettingsCatalog locale={locale} />
        </Section>

        {/* 4. Live numbers */}
        <Section id="numbers" index="09" eyebrow={t("numbers.eyebrow")} title={t("numbers.h2")} lead={t("numbers.lead")} backdrop={<ShotBackdrop id="flight-villa" />}>
          <LiveNumbers />
        </Section>

        {/* 5. The published catalogue (the owner's admin): a build-time snapshot, refreshed from /api/catalog in the browser */}
        <Section id="scenes" index="10" eyebrow={t("scenes.eyebrow")} title={t("scenes.h2")} lead={t("scenes.lead")} tone="surface">
          <CatalogGrid
            initial={catalogSnapshot}
            locale={locale}
            labels={{
              kind: { interior: t("scenes.kind.interior"), exterior: t("scenes.kind.exterior"), other: t("scenes.kind.other") },
              by: t.raw("scenes.author") as string,
              walls: t("scenes.walls"),
              noWalls: t("scenes.noWalls"),
              fly: t("scenes.fly"),
              page: t("scenes.page"),
              alt: t.raw("scenes.alt") as string,
              titles: t.raw("scenes.items") as Record<string, string>,
            }}
          />
          <p className="mt-8">
            <a href={`/${locale}/scenes/`} className="btn-secondary min-h-12 px-6">
              {t("scenes.all")}
              <span aria-hidden="true">→</span>
            </a>
          </p>
        </Section>

        {/* 6. Works with your radio */}
        <Section id="radios" index="11" eyebrow={t("radios.eyebrow")} title={t("radios.h2")} lead={t("radios.lead")}>
          <div className="mt-10 overflow-hidden rounded-xl border border-line">
            <div aria-hidden="true" className="hidden grid-cols-[1fr_1.6fr_1.6fr] gap-6 border-b border-line bg-surface px-6 py-3 font-mono text-xs uppercase tracking-wider text-muted md:grid">
              <span>{t("radios.cols.browser")}</span>
              <span>{t("radios.cols.input")}</span>
              <span>{t("radios.cols.status")}</span>
            </div>
            <ul className="divide-y divide-line">
              {radios.map((r, i) => (
                <li key={i} className="grid gap-2 px-5 py-4 md:grid-cols-[1fr_1.6fr_1.6fr] md:gap-6 md:px-6">
                  <p className="text-sm text-muted md:text-base md:text-ink">
                    <span className="sr-only">{t("radios.cols.browser")}: </span>
                    {r.browser}
                  </p>
                  <p className="text-ink">
                    <span className="sr-only">{t("radios.cols.input")}: </span>
                    {r.input}
                  </p>
                  <p className="text-sm">
                    <span className="sr-only">{t("radios.cols.status")}: </span>
                    <span className={`inline-flex rounded-md border px-2.5 py-1 leading-snug ${LEVEL_STYLE[r.level]}`}>{r.status}</span>
                  </p>
                </li>
              ))}
            </ul>
          </div>
          <p className="mt-4 max-w-3xl text-sm text-muted">{t("radios.note")}</p>
        </Section>

        {/* 7. Why this is better */}
        <Section id="compare" index="12" eyebrow={t("compare.eyebrow")} title={t("compare.h2")} lead={t("compare.lead")} tone="surface">
          <p aria-hidden="true" className="mt-8 font-mono text-xs text-muted md:hidden">
            {t("compare.swipe")} →
          </p>
          <div role="region" aria-label={t("compare.caption")} tabIndex={0} className="mt-3 overflow-x-auto rounded-xl border border-line bg-bg md:mt-10">
            <table className="w-full min-w-[760px] border-collapse text-left text-sm">
              <caption className="sr-only">{t("compare.caption")}</caption>
              <thead>
                <tr className="border-b border-line">
                  <th scope="col" className="sticky left-0 z-10 w-40 bg-bg px-4 py-3 font-mono text-xs font-normal uppercase tracking-wider text-muted">
                    {t("compare.feature")}
                  </th>
                  {compareCols.map((c, i) => (
                    <th key={c} scope="col" className={`px-4 py-3 align-bottom font-semibold ${i === 0 ? "bg-accent/[0.07] text-accent" : "text-ink"}`}>
                      {c}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {compareRows.map((r) => (
                  <tr key={r.k}>
                    <th scope="row" className="sticky left-0 z-10 bg-bg px-4 py-3 align-top font-medium text-muted">
                      {r.k}
                    </th>
                    {r.cells.map((c, i) => (
                      <td key={i} className={`px-4 py-3 align-top ${i === 0 ? "bg-accent/[0.07] text-ink" : c === t("compare.unknown") ? "italic text-muted" : "text-ink/85"}`}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="mt-4 max-w-3xl text-sm text-muted">{t("compare.note")}</p>
        </Section>

        {/* 8. For your AI agent */}
        <Section id="agents" index="13" eyebrow={t("agents.eyebrow")} title={t("agents.h2")} lead={t("agents.lead")}>
          <div className="mt-10 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
            <CopyBlock id="agent-prompt" text={AGENT_PROMPT} label={t("agents.copy")} copied={t("agents.copied")} caption={t("agents.caption")} />
            <div>
              <h3 className="text-base font-semibold text-ink">{t("agents.docsTitle")}</h3>
              <ul className="mt-3 divide-y divide-line border-y border-line text-sm">
                <li className="py-2">
                  <Ext href={`${REPO_BLOB}/AGENTS.md`} className="link inline-flex min-h-11 items-center font-mono">
                    AGENTS.md
                  </Ext>
                  <p className="text-muted">{t("agents.agentsMd")}</p>
                </li>
                <li className="py-2">
                  <Ext href={`${REPO_BLOB}/AGENT_SETUP.md`} className="link inline-flex min-h-11 items-center font-mono">
                    AGENT_SETUP.md
                  </Ext>
                  <p className="text-muted">{t("agents.setupMd")}</p>
                </li>
                <li className="py-2">
                  <a href="/llms.txt" className="link inline-flex min-h-11 items-center font-mono">
                    llms.txt
                  </a>
                  <p className="text-muted">{t("agents.llms")}</p>
                </li>
              </ul>
            </div>
          </div>
        </Section>

        {/* 9. Risks & safety */}
        <Section id="risks" index="14" eyebrow={t("risks.eyebrow")} title={t("risks.h2")} lead={t("risks.lead")} tone="surface">
          <ul className="mt-10 grid gap-4 md:grid-cols-2">
            {risks.map((r) => (
              <li key={r.t} className="rounded-xl border border-line bg-bg p-5">
                <h3 className="flex items-start gap-3 font-semibold text-ink">
                  <span aria-hidden="true" className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-warn" />
                  {r.t}
                </h3>
                <p className="mt-1.5 pl-[18px] text-muted">{r.d}</p>
              </li>
            ))}
          </ul>
          <div className="mt-6 flex flex-wrap gap-x-6 text-sm">
            <Ext href={`${REPO_BLOB}/SECURITY.md`} className="link inline-flex min-h-11 items-center">
              {t("risks.security")}
            </Ext>
            <Ext href={`${REPO_BLOB}/docs/warnings.md`} className="link inline-flex min-h-11 items-center">
              {t("risks.warnings")}
            </Ext>
          </div>
        </Section>

        {/* 10. FAQ */}
        <Section id="faq" index="15" eyebrow={t("faq.eyebrow")} title={t("faq.h2")} backdrop={<ShotBackdrop id="voxels" drift={60} />}>
          <div className="mt-10 divide-y divide-line rounded-xl border border-line">
            {faq.map((f, i) => (
              <details key={i} className="group px-5 sm:px-6">
                <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-4 text-base font-semibold text-ink sm:text-lg">
                  <h3 className="font-semibold">{f.q}</h3>
                  <span aria-hidden="true" className="font-mono text-xl text-accent transition-transform group-open:rotate-45">
                    +
                  </span>
                </summary>
                <p className="max-w-3xl pb-5 text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </Section>

        {/* 11. Open source */}
        <Section id="opensource" index="16" eyebrow={t("opensource.eyebrow")} title={t("opensource.h2")} lead={t("opensource.lead")} tone="surface">
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Ext href={REPO} className="btn-primary min-h-12 px-6" track="cta_click" p="github">
              {t("opensource.repo")}
            </Ext>
            <Ext href={GOOD_FIRST_ISSUES} className="btn-secondary min-h-12 px-6">
              {t("opensource.issues")}
            </Ext>
          </div>
          <h3 className="mt-12 text-base font-semibold text-ink">{t("opensource.thanksTitle")}</h3>
          <ul className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {thanks.map((x) => (
              <li key={x.name} className="rounded-xl border border-line bg-bg p-5">
                <p className="flex flex-wrap items-baseline justify-between gap-2">
                  <Ext href={x.href} className="link inline-flex min-h-11 items-center font-semibold">
                    {x.name}
                  </Ext>
                  <span className="font-mono text-xs text-muted">{x.license}</span>
                </p>
                <p className="mt-2 text-sm text-muted">{x.d}</p>
              </li>
            ))}
          </ul>
        </Section>

        {/* 12. Contact */}
        <Section id="contact" index="17" eyebrow={t("contact.eyebrow")} title={t("contact.h2")} backdrop={<ShotBackdrop id="flight-tunis" />}>
          <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_1.15fr]">
            <div>
              <p className="text-xl font-semibold text-ink">{AUTHOR.name}</p>
              <p className="mt-1 text-muted">{t("contact.role")}</p>
              <p className="mt-6 border-l-2 border-accent pl-4 text-lg text-ink">{t("contact.open")}</p>
              <p className="mt-6 text-muted">{t("contact.partner")}</p>
              <ul className="mt-6 grid gap-1 text-base sm:grid-cols-2">
                <li>
                  <Ext href={AUTHOR.linkedin} className="link inline-flex min-h-11 items-center" track="cta_click" p="linkedin">
                    LinkedIn
                  </Ext>
                </li>
                <li>
                  <Ext href={AUTHOR.calendar} className="link inline-flex min-h-11 items-center" track="cta_click" p="calendar">
                    {t("contact.calendar")}
                  </Ext>
                </li>
                <li>
                  <a href={`mailto:${AUTHOR.email}`} data-track="cta_click" data-p="email" className="link inline-flex min-h-11 items-center">
                    {AUTHOR.email}
                  </a>
                </li>
                <li>
                  <Ext href={AUTHOR.github} className="link inline-flex min-h-11 items-center" track="cta_click" p="github">
                    GitHub
                  </Ext>
                </li>
              </ul>
            </div>
            <div>
              <h3 className="mb-4 text-lg font-semibold text-ink">{t("contact.formTitle")}</h3>
              <LeadForm />
            </div>
          </div>
        </Section>
      </main>

      <Footer locale={locale} page="" />
      <StickyCTA locale={locale} label={t("sticky.cta")} note={t("sticky.note")} />
    </>
  );
}

export default async function Page({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale as Locale);
  return <Landing locale={locale as Locale} />;
}

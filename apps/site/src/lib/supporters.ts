import data from "@gsfpv/i18n/supporters/people.json";
import press from "@gsfpv/i18n/supporters/press.json";
import type { Locale } from "@/i18n/routing";

/**
 * People invited to try the simulator and people who helped it (docs/wip/supporters.md). `invited`: a draft
 * page made before the first message (noindex, off the sitemap and the wall); `joined`: public.
 */
export type SupporterText = { role: string; about: string; why: string; offer: string[] };
export type SupporterLink = { label: string; href: string };
export type SupporterWork = { title: string; href: string; date: string };
/** A review they published; `thumb` is a local copy (the CSP allows images from this site only). */
export type SupporterReview = { kind: "video" | "post"; href: string; title: string; date: string; platform: string; thumb?: string; lang?: string };
export type Supporter = {
  slug: string;
  name: string;
  status: "invited" | "joined";
  since: string;
  lang: Locale;
  photo: string;
  /** No public photo was found: the picture is their initials (the draft says so instead of "from your profile"). */
  photoInitials?: boolean;
  links: SupporterLink[];
  works: SupporterWork[];
  /** A scene picked for them (their own public scan when they have one); the fly button opens it. */
  scene?: string;
  /** The scan's credit under its picture: «title» by author, licence, SuperSplat. */
  sceneCredit?: string;
  /** The scene's version on SuperSplat when it is not 1 (its poster lives under v<version>). */
  sceneVersion?: number;
  review: SupporterReview | null;
  text: Record<Locale, SupporterText>;
};

export const SUPPORTERS = (data as unknown as { people: Supporter[] }).people;

/** Joined people, newest review first (a card without a review sorts by the day it joined). */
export const joinedSupporters = (): Supporter[] =>
  SUPPORTERS.filter((p) => p.status === "joined").sort((a, b) => (b.review?.date ?? b.since).localeCompare(a.review?.date ?? a.since));

/** A publication about the simulator: a joined supporter's review or an extra piece from press.json. */
export type PressItem = SupporterReview & { outlet: string; photo?: string; slug?: string };
type PressExtra = SupporterReview & { slug?: string; outlet?: string; photo?: string };

/** Everything published about the simulator, newest first. A draft (invited) page is never linked from here. */
export const pressItems = (): PressItem[] => {
  const joined = joinedSupporters();
  const fromPeople: PressItem[] = joined.flatMap((p) => (p.review ? [{ ...p.review, outlet: p.name, photo: p.photo, slug: p.slug }] : []));
  const extras: PressItem[] = (press as unknown as { items: PressExtra[] }).items.map((x) => {
    const p = x.slug ? joined.find((s) => s.slug === x.slug) : undefined;
    return { ...x, outlet: x.outlet ?? p?.name ?? x.platform, photo: x.photo ?? p?.photo, slug: p?.slug };
  });
  const seen = new Set<string>();
  return [...fromPeople, ...extras]
    .filter((x) => (seen.has(x.href) ? false : (seen.add(x.href), true)))
    .sort((a, b) => b.date.localeCompare(a.date));
};

export const findSupporter = (slug: string): Supporter | undefined => SUPPORTERS.find((p) => p.slug === slug);

export const supporterPath = (locale: string, slug: string) => `/${locale}/supporters/${slug}/`;

// Public facts only. Contact values come from the owner's publication rules; no phone, no address.
import { sonicLinkPath } from "@gsfpv/scenes/sonic-link";
export const SITE = "https://gsfpv.flyreelstudio.eu";
export const REPO = "https://github.com/AndriiShramko/ShramkoGSFPV";
export const REPO_BLOB = `${REPO}/blob/main`;
export const REPO_TREE = `${REPO}/tree/main`;
/** The sound package of Fly by Sound (engine, lessons, session format, consent template), public; the simulator links it as a submodule. */
export const SOUND_REPO = "https://github.com/AndriiShramko/shramko-fly-by-sound-fpv";
export const GOOD_FIRST_ISSUES = `${REPO}/issues?q=is%3Aopen+label%3A%22good+first+issue%22`;
export const EVIDENCE_URL = `${REPO_TREE}/evidence`;

export const AUTHOR = {
  name: "Andrii Shramko",
  linkedin: "https://www.linkedin.com/in/andrii-shramko/",
  calendar: "https://calendar.app.google/Ff729HqGk4RpzPNDA",
  email: "zmei116@gmail.com",
  github: "https://github.com/AndriiShramko",
} as const;

export const LEAD_ENDPOINT = "/api/lead";
export const EVENT_ENDPOINT = "/api/e";
export const REPORT_ENDPOINT = "/api/report";

export const AGENT_PROMPT =
  "Set up ShramkoGSFPV for me by following https://github.com/AndriiShramko/ShramkoGSFPV/blob/main/AGENT_SETUP.md exactly. Install, run the checks, start the simulator locally and open it in Chrome. Do not change any system settings; ask me only if a step needs my password or a physical action.";

/** Andrii's showcase scans (CC BY 4.0). Titles are translated in messages under scenes.items.<id>. */
export const SHOWCASE = [
  { id: "39e63ce9", kind: "interior" },
  { id: "7a475d38", kind: "interior" },
  { id: "887f27aa", kind: "exterior" },
] as const;

export type ShowcaseId = (typeof SHOWCASE)[number]["id"];

/** A scene's poster on SuperSplat's image bucket; a re-uploaded scene keeps it under its own version (v2, …). */
export const posterUrl = (id: string, size: "m" | "l" | "xl" = "m", version = 1) =>
  `https://s3-eu-west-1.amazonaws.com/images.playcanvas.com/splat/${id}/v${version}/${size}.webp`;
export const superSplatUrl = (id: string) => `https://superspl.at/scene/${id}`;

/**
 * Shramko Goggles Link: the author's free Windows tool (AGPL-3.0-or-later) that shows the PC screen inside DJI Goggles 3 over
 * their USB cable, the angle of the /{lang}/dji-goggles/ page. This site never hosts the installer: it is handed out after an
 * e-mail on the Drony Bydgoszcz site (its #pobierz block), which has no Spanish page, so Spanish goes to the English one.
 * The demo is the author's own 35 s video on his YouTube channel; the page shows a stored frame of it and only links out.
 */
export const GOGGLES = {
  repo: "https://github.com/AndriiShramko/shramko-goggles-link",
  video: "https://youtu.be/kaMC9F0RkKg",
  short: "https://youtube.com/shorts/RdZ79kjE8KA",
  download: {
    en: "https://drony-bydgoszcz.flyreelstudio.eu/en/dji-goggles/#pobierz",
    es: "https://drony-bydgoszcz.flyreelstudio.eu/en/dji-goggles/#pobierz",
    pl: "https://drony-bydgoszcz.flyreelstudio.eu/pl/gogle-dji/#pobierz",
    ru: "https://drony-bydgoszcz.flyreelstudio.eu/ru/dji-goggles/#pobierz",
  },
} as const;
/** The page of Shramko Goggles Link on this site (the header's and the footer's "DJI Goggles 3"). */
export const GOGGLES_PAGE = "dji-goggles/";

export const flyPath = (locale: string) => `/${locale}/fly/`;

/**
 * The Fly by Sound start: the same kind of link a pilot's L copies in a lesson (@gsfpv/scenes sonic-link.ts), here for the start
 * screen and in the page's own language, with the mode's default sound.
 */
export const soundStartPath = (locale: string): string => sonicLinkPath({ lesson: "start", sound: {} }, flyPath(locale));

/**
 * The page's main button (the header's primary button on a wide screen, the bottom bar on a phone). Every page says what it
 * promises: `fly` the simulator's scene picker or a given address (a scene page: that scene), `sound` the Fly by Sound start.
 * The label follows the kind: `fly` is "Fly now", `sound` is "Fly by Sound".
 */
export type MainCta = { kind: "fly" | "sound"; href: string };

export const mainCta = (locale: string, kind: "fly" | "sound" = "fly", href?: string): MainCta => ({
  kind,
  href: href ?? (kind === "sound" ? soundStartPath(locale) : flyPath(locale)),
});

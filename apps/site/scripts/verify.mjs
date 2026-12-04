// End-to-end check of the built site. Needs a server on BASE serving a copy of out/
// (node scripts/serve.mjs 8138). Uses system Chrome through Playwright.
//   BASE=http://127.0.0.1:8138 node scripts/verify.mjs
// Static checks (files, lang, canonical, hreflang, JSON-LD, forbidden words) + browser checks
// (screenshots, overflow at 375 px, every language switcher, copy button, lead form against a
// mocked /api/lead, scene paste, whitelisted beacons, no Google requests without GA id, the roadmap board:
// built from its snapshot, refreshed from a mocked /api/roadmap, a failure keeps the snapshot) + the
// screenshots (files and byte caps, captions in 4 languages, parallax moves and stands still for
// reduced motion, no layout shift while scrolling, the gallery works from the keyboard).
import { chromium } from "playwright";
// system Chrome, or the bundled Chromium where there is none (the cloud); tools/bench/README.md
import { describeBrowser, pickBrowser } from "../../../tools/bench/src/chrome.mjs";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SITE_DIR = join(here, "..");
const OUT = join(SITE_DIR, "out");
const SHOTS = join(SITE_DIR, ".shots");
const BASE = process.env.BASE ?? "http://127.0.0.1:8138";
const ORIGIN = "https://gsfpv.flyreelstudio.eu";
const LOCALES = ["en", "es", "pl", "ru"];
const PAGES = ["", "privacy/", "licenses/", "supporters/", "sound/", "dji-goggles/"];
// people on the supporters pages (docs/wip/supporters.md): drafts for invited people, public pages for joined ones
const PEOPLE = JSON.parse(readFileSync(join(SITE_DIR, "..", "..", "packages", "i18n", "locales", "supporters", "people.json"), "utf8")).people;
const JOINED = PEOPLE.filter((p) => p.status === "joined").map((p) => `supporters/${p.slug}/`);
const DICT = Object.fromEntries(LOCALES.map((l) => [l, JSON.parse(readFileSync(join(SITE_DIR, "..", "..", "packages", "i18n", "locales", "site", `${l}.json`), "utf8"))]));
const SNAPSHOT = JSON.parse(readFileSync(join(SITE_DIR, "src", "generated", "catalog.json"), "utf8"));
const PROMPT = "Set up ShramkoGSFPV for me by following https://github.com/AndriiShramko/ShramkoGSFPV/blob/main/AGENT_SETUP.md exactly. Install, run the checks, start the simulator locally and open it in Chrome. Do not change any system settings; ask me only if a step needs my password or a physical action.";

const results = [];
const ok = (name, pass, detail = "") => {
  results.push({ name, pass, detail });
  console.log(`${pass ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

// ---------- static ----------
for (const f of ["sitemap.xml", "robots.txt", "llms.txt", "og.jpg", "index.html", "404.html", "icon.svg"]) ok(`out/${f} exists`, existsSync(join(OUT, f)));
const htmlFiles = [];
for (const l of LOCALES) for (const p of PAGES) {
  const f = join(OUT, l, p, "index.html");
  ok(`out/${l}/${p}index.html exists`, existsSync(f));
  if (!existsSync(f)) continue;
  htmlFiles.push(f);
  const html = readFileSync(f, "utf8");
  ok(`${l}/${p} <html lang="${l}">`, html.includes(`<html lang="${l}"`));
  const canon = `${ORIGIN}/${l}/${p}`;
  ok(`${l}/${p} canonical`, html.includes(`<link rel="canonical" href="${canon}"/>`), canon);
  const alts = [...html.matchAll(/<link rel="alternate" hrefLang="([^"]+)" href="([^"]+)"\/>/g)].map((m) => `${m[1]}=${m[2]}`);
  const want = [...LOCALES.map((x) => `${x}=${ORIGIN}/${x}/${p}`), `x-default=${ORIGIN}/en/${p}`];
  ok(`${l}/${p} hreflang 4+1`, want.every((w) => alts.includes(w)) && alts.length === 5, alts.join(" "));
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => m[1]);
  let parsed = 0;
  let types = [];
  for (const j of ld) {
    try {
      const o = JSON.parse(j);
      parsed++;
      types = types.concat((o["@graph"] ?? [o]).map((n) => n["@type"]));
    } catch {
      /* counted below */
    }
  }
  const wantTypes = p === "" ? ["SoftwareApplication", "FAQPage"] : ["SoftwareApplication"];
  ok(`${l}/${p} JSON-LD parses`, ld.length > 0 && parsed === ld.length && wantTypes.every((t) => types.includes(t)), types.join(","));
  ok(`${l}/${p} og:image`, html.includes(`property="og:image" content="${ORIGIN}/og.jpg"`));
}
const forbidden = /undefined|TODO|PLACEHOLDER|lorem|Liftoff-level|like Liftoff/;
const walk = (d, acc = []) => {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p, acc);
    else if (n.endsWith(".html") || n.endsWith(".txt") || n.endsWith(".xml")) acc.push(p);
  }
  return acc;
};
const hits = walk(OUT).flatMap((f) => {
  const m = readFileSync(f, "utf8").match(new RegExp(forbidden.source, "g"));
  return m ? [`${f.slice(OUT.length)}: ${[...new Set(m)].join(",")}`] : [];
});
ok("built HTML/TXT/XML free of undefined|TODO|PLACEHOLDER|lorem|Liftoff-level|like Liftoff", hits.length === 0, hits.join("; "));
// Fly by Sound (v0.12): the privacy section the recordings panel links to (#fly-by-sound), and the page for blind pilots and their helpers
for (const l of LOCALES) {
  const priv = readFileSync(join(OUT, l, "privacy", "index.html"), "utf8");
  const snd = readFileSync(join(OUT, l, "sound", "index.html"), "utf8");
  const want = DICT[l].privacy.sections.find((b) => b.id === "fly-by-sound");
  const sec = priv.match(/<section id="fly-by-sound"[^>]*>([\s\S]*?)<\/section>/)?.[1] ?? "";
  ok(`${l}/privacy/: the Fly by Sound section is there under #fly-by-sound with its ${want?.p.length ?? 0} paragraphs and its heading`, !!want && want.p.length === 8 && (sec.match(/<p[ >]/g) ?? []).length === want.p.length && sec.includes(`>${want.h}<`));
  ok(`${l}/privacy/: the section names what is collected, the legal basis, the five years, minors, speech recognition and the way to ask for deletion`, /zmei116@gmail\.com/.test(sec) && /\bS-/.test(sec) && /GDPR|RGPD|RODO/.test(sec) && /\b5\b|five|cinco|pi\u0119\u0107|\u043f\u044f\u0442\u0438/.test(sec) && /18/.test(sec));
  ok(`${l}/sound/: h1, the button that starts the sound mode, the link to the privacy section, the nine keys (T U I Z G R N, and L and K of v12-optin), the screen reader's browse-mode line under them (review R5) and the source link`, snd.includes(`>${DICT[l].sound.h1}<`) && snd.includes(`href="/${l}/fly/?sonic=start"`) && snd.includes(`href="/${l}/privacy/#fly-by-sound"`) && (snd.match(/<kbd/g) ?? []).length === 9 && DICT[l].sound.keys.items.length === 9 && !!DICT[l].sound.keys.reader && snd.includes(`>${DICT[l].sound.keys.reader}<`) && snd.includes('https://github.com/AndriiShramko/shramko-fly-by-sound-fpv'));
  ok(`${l}/sound/: the sound page has no microphone or other script of its own (it is the landing's static page)`, !/getUserMedia|MediaRecorder|webkitSpeechRecognition/.test(snd));
  // Fly by Sound page text (2026-11-11): one h1, the "On this page" list, the h2 in the order of the note for screen readers, h3 only inside their h2
  {
    const S = DICT[l].sound;
    const ORDER = ["how", "hear", "need", "start", "now", "test", "who", "open", "help"];
    const AUD = ["blind", "pilots", "teachers", "press", "support", "developers"];
    const h2 = [...snd.matchAll(/<h2 id="sound-([a-z]+)"/g)].map((m) => m[1]);
    const navAt = snd.indexOf(`<nav aria-label="${S.toc.label}"`);
    const nav = navAt >= 0 ? snd.slice(navAt, snd.indexOf("</nav>", navAt)) : "";
    const navIds = [...nav.matchAll(/href="#sound-([a-z]+)"/g)].map((m) => m[1]);
    const ol = snd.match(/<ol[^>]*>([\s\S]*?)<\/ol>/)?.[1] ?? "";
    ok(`${l}/sound/: one h1; the h2 go ${ORDER.join(" > ")}; the "On this page" list links them in that order`, (snd.match(/<h1[ >]/g) ?? []).length === 1 && h2.join(",") === ORDER.join(",") && navIds.join(",") === ORDER.join(","), `${h2.join(",")} | ${navIds.join(",")}`);
    ok(`${l}/sound/: the try-it steps are a numbered list of ${S.start.steps.length}, the new sections carry their lists (how ${S.how.items.length}, works ${S.now.works.length}, not yet ${S.now.notYet.length}, testing ${S.test.items.length}, lesson ${S.helpers.lesson.length}, help ${S.support.items.length}), ten h3 (four figures and "in short" under "What do I hear?", try it now, the keys, works, not yet, recording) and the six audience h3, two h4`, (ol.match(/<li[ >]/g) ?? []).length === S.start.steps.length && (snd.match(/<h3[ >]/g) ?? []).length === 16 && snd.includes('<h3 id="sound-keys"') && snd.includes('<h3 id="sound-record"') && (snd.match(/<h4[ >]/g) ?? []).length === 2 && [S.how.title, S.hear.title, S.keys.title, S.record.title, S.now.title, S.now.tested, S.now.goal, S.test.title, S.who.title, S.helpers.lessonTitle, S.who.otherTitle, S.start.tryTitle].every((x) => snd.includes(`>${x}<`)));
    ok(`${l}/sound/: the links say where they go: two to book a call, four to write to the author (teachers, press, support, questions), the supporters wall, the privacy section, the two repositories marked as opening a new tab`, (snd.match(/href="https:\/\/calendar\.app\.google\//g) ?? []).length === 2 && (snd.match(/href="mailto:zmei116@gmail\.com"/g) ?? []).length === 4 && snd.includes(`href="/${l}/supporters/"`) && snd.includes(`>${S.support.wall}<`) && snd.split(`<span class="sr-only"> <!-- -->${S.newTab}</span>`).length - 1 === 4);
    // review PG-8: "Who it is for and why" opens with the landing's Modlinek Villa loop (slot scale), captioned as the simulator flown by sight
    const who = snd.slice(snd.indexOf('id="sound-test"'), snd.indexOf('id="sound-open"'));
    ok(`${l}/sound/: four background loops, each with its poster and a caption: Winter Garden behind the first screen, the real FPV flights (pond, acro) opening "how" and "start", the simulator's Modlinek Villa loop opening "who"; the first screen has the start button before the first h2`, who.includes('data-bg-video="/media/villa"') && ["garden", "pond", "acro", "villa"].every((c) => snd.includes(`data-bg-video="/media/${c}"`) && snd.includes(`/media/${c}-poster-800.webp`) && snd.includes(`>${S.media[c]}<`)) && snd.indexOf(`>${S.start.button}<`) < snd.indexOf('<h2 ') && snd.includes(`>${S.hero.lead}<`));
    {
      // the five figures (components/SoundFigure): decoration only, every one with its full text in the page
      const FIG = ["height", "wall", "hum", "gates", "keys"];
      const figs = [...snd.matchAll(/data-sound-figure="([a-z]+)"/g)].map((m) => m[1]);
      const hear = snd.slice(snd.indexOf('id="sound-hear"'), snd.indexOf('id="sound-need"'));
      const svgs = [...snd.matchAll(/<svg[^>]*class="sound-fig[^"]*"[^>]*>/g)].map((m) => m[0]);
      ok(`${l}/sound/: five figures in order ${FIG.join(", ")}, each SVG aria-hidden and without a style attribute, each with its full text next to it; the first four with their h3 under "What do I hear?", the keys card under the keys h3`, figs.join(",") === FIG.join(",") && svgs.length === 5 && svgs.every((s) => s.includes('aria-hidden="true"')) && [...snd.matchAll(/<svg[^>]*class="sound-fig[\s\S]*?<\/svg>/g)].every((m) => !m[0].includes(" style=") && m[0].length < 30000) && FIG.every((f) => S.fig[f].text.every((x) => snd.includes(`>${x}<`))) && FIG.slice(0, 4).every((f) => hear.includes(`>${S.fig[f].title}<`)) && hear.includes(`>${S.fig.moreTitle}<`) && snd.indexOf('data-sound-figure="keys"') > snd.indexOf('id="sound-keys"'), figs.join(","));
      // review PG-9: under "What else there is" only how.items 2, 4, 5, 6, 7; the wall, height and left-or-right items are told by the figures
      const more = hear.slice(hear.indexOf(`>${S.fig.moreTitle}<`));
      const li = [...more.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/g)].length;
      ok(`${l}/sound/: "What else there is" lists how.items 2, 4, 5, 6, 7 and not 0, 1, 3 (those are in the figures)`, li === 5 && [2, 4, 5, 6, 7].every((i) => more.includes(`>${S.how.items[i]}<`)) && [0, 1, 3].every((i) => !snd.includes(`>${S.how.items[i]}<`)), `${li} items`);
      // review PG-1, train 2 integration: the recorded packages/sonic-fpv now judges wrong way nose-first (package 4c2ac75), so the
      // gates figure draws two lower panels again (two speech bubbles: flying back nose-first is told, backing up is not)
      const gates = snd.match(/<svg[^>]*class="sound-fig[^"]*"[^>]*>(?:(?!<\/svg>)[\s\S])*?<\/svg>/g)?.find((s, i) => figs[i] === "gates") ?? "";
      ok(`${l}/sound/: the gates figure has two wrong-way panels (two speech bubbles: told nose-first, not told backing up)`, (gates.match(/h52 a5 5/g) ?? []).length === 2, `${(gates.match(/h52 a5 5/g) ?? []).length} bubbles`);
    }
    if (l === "en") {
      // review PG-7: the hum figure's "octave higher" wave is off by 84 % of the cycle, while the nose (sf-turn, ease-in-out from 0 deg
      // at 78 % to 58 deg at 96 %) is 13.4 deg off; it stayed on to 88 % (34.5 deg off) before. The page's text says "within 8 degrees".
      const css = [...snd.matchAll(/href="(\/_next\/static\/[^"]+\.css)"/g)].map((m) => readFileSync(join(OUT, m[1]), "utf8")).join("\n");
      const kf = css.match(/@keyframes sf-high\{([\s\S]*?\})\}/)?.[1] ?? "";
      const stops = [...kf.matchAll(/([0-9%,to ]+)\{opacity:([01])\}/g)].map((m) => ({ at: m[1], on: m[2] === "1" }));
      const lastOn = stops.filter((s) => s.on).flatMap((s) => s.at.split(",").map((x) => parseFloat(x))).reduce((a, b) => Math.max(a, b), -1);
      const firstOffAfter = stops.filter((s) => !s.on).flatMap((s) => s.at.split(",").map((x) => (x.trim() === "to" ? 100 : parseFloat(x)))).filter((x) => x > lastOn).reduce((a, b) => Math.min(a, b), 101);
      ok(`sound figure hum: the octave-higher wave is fully on until at most 80 % and off by 84 % of the cycle`, lastOn > 0 && lastOn <= 80 && firstOffAfter <= 84, `${lastOn} -> ${firstOffAfter}`);
    }
    ok(`${l}/sound/: "Who it is for and why" carries the six audiences as h3 with the public anchors ${AUD.map((a) => "#" + a).join(" ")} in order, each linked from "On this page"`, [...snd.matchAll(/<h3 id="([a-z]+)"/g)].map((m) => m[1]).join(",") === AUD.join(",") && AUD.every((a) => nav.includes(`href="#${a}"`) && snd.includes(`>${S.who[a].title}<`)) && (snd.match(/id="(?:blind|pilots|teachers|press|support|developers)"/g) ?? []).length === 6);
    const home = readFileSync(join(OUT, l, "index.html"), "utf8");
    const band = home.indexOf('id="fly-by-sound"');
    const B = DICT[l].soundBand;
    const bandHtml = band > 0 ? home.slice(band, home.indexOf("</section>", band)) : "";
    ok(`${l}/: the Fly by Sound band sits after the first screen and before #locations, with its h2 and the link to /${l}/sound/#sound-who`, band > home.indexOf('id="top"') && band < home.indexOf('id="locations"') && bandHtml.includes(`>${B.h2}<`) && bandHtml.includes(`href="/${l}/sound/#sound-who"`) && bandHtml.includes(B.link));
    // lane site4: the band's main button starts the sound mode itself
    const bandStart = primaryLinks(bandHtml)[0];
    ok(`${l}/: the Fly by Sound band's main button "${DICT[l].sound.start.button}" opens the sound start (?sonic=start)`, !!bandStart && isSoundStart(bandStart.href, l) && bandStart.text === DICT[l].sound.start.button, bandStart ? `${bandStart.href} "${bandStart.text}"` : "no main button in the band");
  }
}

// ---------- main buttons (lane site4, docs/wip/site4.md) ----------
// Every page's main button (the header's primary button, the phone's bottom bar) leads where the page promises: the sound pages to
// the sound start, the same address as the page's own start button; a person's page to that person's scene; a scene page to that scene.
function primaryLinks(html) {
  const ent = (s) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/ /g, " ");
  return [...html.matchAll(/<a ([^>]*class="btn-primary[^"]*"[^>]*)>([\s\S]*?)<\/a>/g)].map((m) => ({
    href: ent(m[1].match(/href="([^"]*)"/)?.[1] ?? ""),
    text: ent(m[2].replace(/<[^>]+>/g, "")).trim(),
  }));
}
function isSoundStart(href, l) {
  const [path, query = ""] = href.split("?");
  return path === `/${l}/fly/` && new URLSearchParams(query).get("sonic") === "start";
}
const part = (html, open, close) => {
  const i = html.indexOf(open);
  return i < 0 ? "" : html.slice(i, html.indexOf(close, i) + close.length);
};
for (const l of LOCALES) {
  const snd = readFileSync(join(OUT, l, "sound", "index.html"), "utf8");
  const head = primaryLinks(part(snd, "<header", "</header>"))[0];
  const bar = primaryLinks(part(snd, '<aside aria-label', "</aside>"))[0];
  const start = primaryLinks(part(snd, '<main id="main"', "</main>"))[0];
  const label = DICT[l].nav.flySound;
  ok(`${l}/sound/: the header's main button is "${label}" and opens the page's own start (?sonic=start)`, !!head && !!start && head.href === start.href && isSoundStart(head.href, l) && head.text === label, head ? `${head.href} "${head.text}" | start ${start?.href}` : "no header button");
  ok(`${l}/sound/: the phone's bottom bar is "${label}" to the same start`, !!bar && !!start && bar.href === start.href && bar.text === label, bar ? `${bar.href} "${bar.text}"` : "no bottom bar");
  ok(`${l}/sound/: the page's start button is marked data-keep-clear (the cookie banner never covers it)`, /<a [^>]*data-keep-clear[^>]*class="btn-primary/.test(part(snd, '<main id="main"', "</main>")));
  for (const p of PEOPLE.filter((x) => x.status === "joined" && x.scene)) {
    const html = readFileSync(join(OUT, l, "supporters", p.slug, "index.html"), "utf8");
    const want = `/${l}/fly/?scene=${p.scene}`;
    const h = primaryLinks(part(html, "<header", "</header>"))[0];
    const b = primaryLinks(part(html, '<aside aria-label', "</aside>"))[0];
    ok(`${l}/supporters/${p.slug}/: the header's main button and the bottom bar fly the person's scene ${p.scene}`, h?.href === want && b?.href === want, `${h?.href} | ${b?.href}`);
  }
  const tpl = join(OUT, "scene-templates", `scene.${l}.html`);
  const sceneHead = existsSync(tpl) ? primaryLinks(part(readFileSync(tpl, "utf8"), "<header", "</header>"))[0] : undefined;
  ok(`scene-templates/scene.${l}.html: the header's main button flies that scene ({{flyHref}}, the same as the first screen's button)`, sceneHead?.href === "{{flyHref}}", sceneHead?.href ?? "no template or no header button");
}
const sitemap = readFileSync(join(OUT, "sitemap.xml"), "utf8");
{
  // src/app/sitemap.ts: the static pages and the scene catalogue page (rendered by the API) in every language;
  // each scene's own page is in /scenes/sitemap.xml (the API's), named in robots.txt
  const SITEMAP_PAGES = ["", "scenes/", ...PAGES.filter((p) => p !== ""), ...JOINED];
  const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
  const want = LOCALES.flatMap((l) => SITEMAP_PAGES.map((p) => `${ORIGIN}/${l}/${p}`)).sort();
  ok(`sitemap lists exactly the ${want.length} pages (${SITEMAP_PAGES.length} x ${LOCALES.length} languages)`, locs.join(" ") === want.join(" "), locs.join(" "));
}
{
  // a draft made for an invited person: reachable by its link only (noindex, off the sitemap, off the wall);
  // a joined person: indexed, in the sitemap, linked from the wall
  const bad = [];
  for (const p of PEOPLE) for (const l of LOCALES) {
    const path = `${l}/supporters/${p.slug}/`;
    const f = join(OUT, path, "index.html");
    if (!existsSync(f)) {
      bad.push(`${path} missing`);
      continue;
    }
    const html = readFileSync(f, "utf8");
    const wall = readFileSync(join(OUT, l, "supporters", "index.html"), "utf8");
    const noindex = /<meta name="robots" content="noindex, nofollow"\/>/.test(html);
    const listed = sitemap.includes(`<loc>${ORIGIN}/${path}</loc>`);
    const onWall = wall.includes(`href="/${path}"`);
    const draft = html.includes('data-testid="supporter-draft"');
    if (p.status === "invited" && (!noindex || listed || onWall || !draft)) bad.push(`${path} draft: noindex ${noindex}, sitemap ${listed}, wall ${onWall}, banner ${draft}`);
    if (p.status === "joined" && (noindex || !listed || !onWall || draft)) bad.push(`${path} joined: noindex ${noindex}, sitemap ${listed}, wall ${onWall}, banner ${draft}`);
    if (!html.includes(`<link rel="canonical" href="${ORIGIN}/${path}"/>`)) bad.push(`${path} canonical`);
  }
  ok(`supporters: ${PEOPLE.length} people x ${LOCALES.length} languages, drafts hidden, joined listed`, bad.length === 0, bad.join("; "));
}
{
  // the press (lib/supporters pressItems): each joined person's review plus press.json's pieces, on the wall with
  // pictures and on the landing compact, in every language; a link out to each publication, none to a draft page
  const PRESS = JSON.parse(readFileSync(join(SITE_DIR, "..", "..", "packages", "i18n", "locales", "supporters", "press.json"), "utf8")).items;
  const hrefs = [...new Set([...PEOPLE.filter((p) => p.status === "joined" && p.review).map((p) => p.review.href), ...PRESS.map((x) => x.href)])];
  const drafts = PEOPLE.filter((p) => p.status === "invited").map((p) => p.slug);
  const bad = [];
  for (const l of LOCALES)
    for (const [page, id] of [["supporters/", "press-list"], ["", "press-band-list"]]) {
      const list = part(readFileSync(join(OUT, l, page, "index.html"), "utf8"), `data-testid="${id}"`, "</ul>");
      const n = (list.match(/data-testid="press-item"/g) ?? []).length;
      const missing = hrefs.filter((h) => !list.includes(`href="${h.replace(/&/g, "&amp;")}"`));
      const toDraft = drafts.filter((s) => list.includes(`/supporters/${s}/"`));
      if (n !== hrefs.length || missing.length || toDraft.length) bad.push(`${l}/${page}: ${n} of ${hrefs.length}, missing ${missing.join(" ")}, draft links ${toDraft.join(" ")}`);
    }
  ok(`press: ${hrefs.length} publications on the wall and the landing in ${LOCALES.length} languages, no link to a draft`, bad.length === 0, bad.join("; "));
}
const robots = readFileSync(join(OUT, "robots.txt"), "utf8");
ok("robots allows AI crawlers + sitemap", ["GPTBot", "ClaudeBot", "PerplexityBot", "Google-Extended"].every((b) => robots.includes(`User-agent: ${b}`)) && robots.includes("Sitemap: https://gsfpv.flyreelstudio.eu/sitemap.xml"));

// screenshots (src/config/shots.json, written by tools/bench/src/screens.ts)
const SHOT_MANIFEST = JSON.parse(readFileSync(join(SITE_DIR, "src", "config", "shots.json"), "utf8"));
const DOCS = join(SITE_DIR, "..", "..", "docs", "screenshots");
{
  const bad = [];
  let panels = 0;
  for (const it of SHOT_MANIFEST.items) {
    // the whole screen, and the menu crop ("panel") when the shot has one
    const sets = [["", it, `${it.id}.webp`], ...(it.panel ? [["panel ", it.panel, `${it.id}-panel.webp`]] : [])];
    if (it.panel) panels++;
    for (const [label, set, docName] of sets) {
      for (const [v, cap] of [["large", 250 * 1024], ["small", 100 * 1024]]) {
        const f = join(OUT, set[v].src);
        if (!existsSync(f)) bad.push(`${label}${set[v].src} missing`);
        else if (statSync(f).size > cap) bad.push(`${label}${set[v].src} ${statSync(f).size} B > ${cap}`);
        else if (statSync(f).size !== set[v].bytes) bad.push(`${label}${set[v].src} size differs from the manifest`);
        if (set[v].w > (v === "large" ? 1600 : 800)) bad.push(`${label}${set[v].src} ${set[v].w} px wide`);
      }
      const doc = join(DOCS, docName);
      if (!existsSync(doc) || !readFileSync(doc).equals(readFileSync(join(OUT, set.large.src)))) bad.push(`docs/screenshots/${docName} missing or not the large file`);
    }
    for (const l of LOCALES) if (!DICT[l].shots?.items?.[it.id]?.t || !DICT[l].shots?.items?.[it.id]?.d) bad.push(`${l}: no caption for ${it.id}`);
  }
  ok(`screenshots: ${SHOT_MANIFEST.items.length} shots (${panels} with a menu crop), files present, <= 250 KB / 100 KB, docs copies, captions in 4 languages`, SHOT_MANIFEST.items.length >= 20 && panels >= 10 && bad.length === 0, bad.slice(0, 8).join("; "));
  const missing = [];
  for (const l of LOCALES) {
    const html = readFileSync(join(OUT, l, "index.html"), "utf8");
    // the gallery: its tile (the crop of a menu, or the whole screen) and the whole screen it opens
    for (const it of SHOT_MANIFEST.items) if (!html.includes((it.panel ?? it).small.src) || !html.includes(it.large.src)) missing.push(`${l}:${it.id}`);
    const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
    const app = ld.flatMap((o) => o["@graph"] ?? [o]).find((n) => n["@type"] === "SoftwareApplication");
    const shotsLd = app?.screenshot ?? [];
    if (shotsLd.length < 6 || shotsLd.some((x) => !existsSync(join(OUT, new URL(x.url).pathname)) || !x.caption)) missing.push(`${l}: JSON-LD screenshot`);
  }
  ok("every screenshot is on each landing (gallery) and JSON-LD lists screenshots that exist", missing.length === 0, missing.slice(0, 8).join(" "));
}

// ---------- roadmap (static) ----------
// The board is built from src/generated/roadmap.json (scripts/roadmap.mjs at prebuild): every item the
// page can show is in each language's HTML with that language's title (or the English one), and the
// count tiles match. That HTML is what search engines and visitors without JavaScript read.
const ROADMAP = JSON.parse(readFileSync(join(SITE_DIR, "src", "generated", "roadmap.json"), "utf8"));
const SHOWN = ["done", "in_progress", "planned"];
const snapItems = ROADMAP.roadmap.items.filter((it) => SHOWN.includes(it.status) && typeof it.title?.en === "string" && it.title.en.trim());
const snapCount = (s) => snapItems.filter((it) => it.status === s).length;
const htmlText = (s) => s.replace(/&amp;/g, "&").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/\u2060/g, "").replace(/\u00a0/g, " ");
/** id -> the title the static board shows for it in one page (the text up to the title's end or its public text) */
const boardTitles = (html) => new Map([...html.matchAll(/data-roadmap-item="([^"]+)"[^>]*><span[^>]*>([^<]*)</g)].map((m) => [m[1], htmlText(m[2])]));
{
  const bad = [];
  let control = 0;
  for (const l of LOCALES) {
    const html = readFileSync(join(OUT, l, "index.html"), "utf8");
    const titles = boardTitles(html);
    if (titles.size !== snapItems.length) bad.push(`${l}: ${titles.size} items, the snapshot has ${snapItems.length}`);
    for (const it of snapItems) if (titles.get(it.id) !== (it.title[l] ?? it.title.en).trim()) bad.push(`${l}: ${it.id} shows ${JSON.stringify(titles.get(it.id))}`);
    for (const s of SHOWN) {
      const m = html.match(new RegExp(`data-roadmap-count="${s}"[^>]*>(\\d+)<`));
      if (!m || Number(m[1]) !== snapCount(s)) bad.push(`${l}: tile ${s} = ${m?.[1]}, the snapshot has ${snapCount(s)}`);
    }
    // control: the same comparison against the English titles must fail on the other pages
    if (l !== "en") control += snapItems.filter((it) => it.title[l] && titles.get(it.id) !== it.title.en.trim()).length;
  }
  ok(`roadmap: every one of the ${snapItems.length} snapshot items (${ROADMAP.source}) is in each page's static HTML in its language, tiles ${SHOWN.map(snapCount).join("/")}`, bad.length === 0, bad.slice(0, 6).join("; "));
  ok("roadmap: comparing ES/PL/RU pages with the English titles fails (control)", control >= 3 * (snapItems.length - 5), `${control} mismatches`);
}

// ---------- browser ----------
mkdirSync(SHOTS, { recursive: true });
const pick = pickBrowser({ expected: chromium.executablePath() });
const browser = await chromium.launch({ ...pick.launch });
console.log(`browser: ${JSON.stringify(describeBrowser(pick, browser.version()))}`);

// the Measurement ID is committed in src/lib/track.ts (never read from the build environment again)
const GA_ID = readFileSync(join(SITE_DIR, "src", "lib", "track.ts"), "utf8").match(/export const GA_ID = "(G-[A-Z0-9]{6,12})"/)?.[1] ?? "";
console.log(GA_ID ? `GA mode: expecting the consent banner for ${GA_ID}` : "no-GA mode: expecting no banner and no Google requests");

// consent: "no" pre-answers the banner (so it never covers what a test clicks), "ask" leaves it.
async function newCtx(viewport, opts = {}, consent = "no") {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, ...opts });
  if (consent === "no") await ctx.addInitScript(() => {
    try {
      localStorage.setItem("gsfpv_consent", "no");
    } catch {
      /* ignore */
    }
  });
  const beacons = [];
  const google = [];
  ctx.on("request", (r) => {
    if (/googletagmanager|google-analytics|doubleclick/.test(r.url())) google.push(r.url());
  });
  // Never send test hits into the real GA property; the attempt itself is the evidence.
  await ctx.route(/google-analytics\.com\/g\/collect|analytics\.google\.com\/g\/collect/, (route) => route.fulfill({ status: 204 }));
  await ctx.route("**/api/e", async (route) => {
    beacons.push(route.request().postData() ?? "");
    await route.fulfill({ status: 204 });
  });
  // the landing refreshes its catalogue from the API (components/CatalogGrid): answer with the build's snapshot
  await ctx.route("**/api/catalog", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(SNAPSHOT) }));
  // the roadmap board asks /api/roadmap once it is near the screen: by default the API says what the
  // snapshot says (nothing changes, no 404 in the console); the roadmap checks below route their own
  await ctx.route("**/api/roadmap", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(ROADMAP.roadmap) }));
  return { ctx, beacons, google };
}

// Screenshots + overflow + video
{
  const { ctx, google } = await newCtx({ width: 1440, height: 900 });
  const page = await ctx.newPage();
  const consoleErrors = [];
  page.on("console", (m) => m.type() === "error" && consoleErrors.push(m.text()));
  page.on("pageerror", (e) => consoleErrors.push(String(e)));
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  ok("no console errors / hydration errors on /en/", consoleErrors.length === 0, consoleErrors.join(" | ").slice(0, 400));
  // the screenshot band under the hero waits for the load event (components/DeferImages)
  const swapped = await page.waitForFunction(() => !document.querySelector("img[data-srcset]"), undefined, { timeout: 10000 }).then(() => true, () => false);
  // a resource timing entry appears only when its response has finished, so give the swapped pictures
  // time to arrive before counting them (on a slow CI runner the count right after the swap was 0)
  await page
    .waitForFunction(() => {
      const files = new Set([...document.querySelectorAll("img[data-deferred]")].map((i) => new URL(i.currentSrc || i.src).pathname));
      return performance.getEntriesByType("resource").some((r) => files.has(new URL(r.name).pathname));
    }, undefined, { timeout: 10000 })
    .catch(() => {});
  const early = await page.evaluate(() => {
    const load = performance.getEntriesByType("navigation")[0].loadEventStart;
    const deferred = [...document.querySelectorAll("img[data-deferred]")];
    const files = new Set(deferred.map((i) => new URL(i.currentSrc || i.src).pathname));
    const rs = performance.getEntriesByType("resource").filter((r) => files.has(new URL(r.name).pathname));
    return { load: Math.round(load), deferredImgs: deferred.length, inBand: deferred.filter((i) => i.closest(".shot-band")).length, inTour: deferred.filter((i) => i.closest("#tour")).length, requests: rs.length, beforeLoad: rs.filter((r) => r.startTime < load).map((r) => new URL(r.name).pathname) };
  });
  ok("band and tour screenshots: requested only after the load event, then all swapped in", swapped && early.inBand === 24 && early.inTour === 16 && early.requests > 0 && early.beforeLoad.length === 0, JSON.stringify(early));
  await page.evaluate(async () => {
    for (const img of document.querySelectorAll("img")) img.loading = "eager";
    await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))));
  });
  await page.screenshot({ path: join(SHOTS, "en-1440x900-full.png"), fullPage: true });
  ok("EN 1440x900 screenshot", true, ".shots/en-1440x900-full.png");
  if (!GA_ID) ok("no consent banner without a GA id", (await page.locator("[aria-label='Analytics cookies']").count()) === 0);
  ok("no Google request (no GA id, or visitor declined)", google.length === 0, google.join(" "));
  const brokenImgs = await page.evaluate(() => [...document.images].filter((i) => !i.naturalWidth).map((i) => i.src));
  ok("all images loaded (desktop)", brokenImgs.length === 0, brokenImgs.join(" "));
  await ctx.close();
}
for (const [loc, file] of [["en", "en-375x812-full.png"], ["ru", "ru-375x812-full.png"]]) {
  const { ctx } = await newCtx({ width: 375, height: 812 }, { isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/${loc}/`, { waitUntil: "networkidle" });
  const video = await page.evaluate(async () => {
    const v = document.querySelector("video.hero-video");
    if (!v) return { present: false };
    await new Promise((r) => setTimeout(r, 1500));
    return { present: true, muted: v.muted, autoplay: v.hasAttribute("autoplay"), playsinline: v.hasAttribute("playsinline"), time: v.currentTime, paused: v.paused, w: v.videoWidth };
  });
  ok(`${loc} 375 hero video plays (muted, inline)`, !video.present || (video.muted && video.playsinline && !video.paused && video.time > 0 && video.w > 0), JSON.stringify(video));
  await page.screenshot({ path: join(SHOTS, `${loc}-375-hero.png`) });
  await page.evaluate(async () => {
    for (const img of document.querySelectorAll("img")) img.loading = "eager";
    await Promise.all([...document.images].map((i) => (i.complete ? null : new Promise((r) => (i.onload = i.onerror = r)))));
  });
  // Chrome cannot capture more than ~16 000 px in one go (the tail wraps to the top), so tall
  // mobile pages are captured in clips; scripts/stitch.py joins them into one PNG.
  const height = await page.evaluate(() => document.documentElement.scrollHeight);
  const parts = [];
  for (let y = 0, i = 0; y < height; y += 8000, i++) {
    const part = file.replace(".png", `.part${i}.png`);
    await page.screenshot({ path: join(SHOTS, part), fullPage: true, clip: { x: 0, y, width: 375, height: Math.min(8000, height - y) } });
    parts.push(part);
  }
  ok(`${loc.toUpperCase()} 375x812 screenshot`, true, `.shots/${parts.join(", ")} (${height}px)`);
  await ctx.close();
}
{
  const { ctx } = await newCtx({ width: 375, height: 812 }, { isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  for (const l of LOCALES) for (const p of PAGES) {
    await page.goto(`${BASE}/${l}/${p}`, { waitUntil: "load" });
    const o = await page.evaluate(() => {
      const w = document.documentElement.clientWidth;
      const wide = [...document.querySelectorAll("body *")].filter((el) => {
        const r = el.getBoundingClientRect();
        if (r.width === 0 || r.right <= w + 1) return false;
        // content inside an intentional horizontal scroller is fine; so is a decorative (aria-hidden)
        // layer clipped by a box that itself fits the viewport (the sliding screenshot band)
        const decorative = !!el.closest('[aria-hidden="true"]');
        for (let a = el.parentElement; a; a = a.parentElement) {
          const ox = getComputedStyle(a).overflowX;
          if (ox === "auto") return false;
          if (decorative && (ox === "hidden" || ox === "clip") && a.getBoundingClientRect().right <= w + 1) return false;
        }
        return true;
      });
      return { scroll: document.documentElement.scrollWidth - w, wide: wide.slice(0, 5).map((e) => e.tagName + "." + String(e.className).slice(0, 40)) };
    });
    ok(`no horizontal overflow at 375: /${l}/${p}`, o.scroll <= 0 && o.wide.length === 0, o.wide.join(" "));
  }
  // tap targets and fake affordances on the landing
  await page.goto(`${BASE}/en/`, { waitUntil: "load" });
  const ui = await page.evaluate(() => {
    const small = [];
    for (const el of document.querySelectorAll("a, button, summary, input, textarea, label.relative")) {
      const r = el.getBoundingClientRect();
      if (!r.width || getComputedStyle(el).visibility === "hidden") continue;
      // inline links inside running text are exempt (WCAG 2.5.8); so is a checkbox inside a >= 44 px label
      const inText = el.tagName === "A" && el.closest("p, label") && getComputedStyle(el).display === "inline";
      const inBigLabel = el.tagName === "INPUT" && el.closest("label") && el.closest("label").getBoundingClientRect().height >= 44;
      if (r.height < 44 && !inText && !inBigLabel && !el.classList.contains("sr-only") && !(el.tagName === "INPUT" && (el.type === "radio" || el.name === "website"))) small.push(`${el.tagName}:${(el.textContent || el.getAttribute("aria-label") || "").trim().slice(0, 30)}(${Math.round(r.height)})`);
    }
    const fake = [];
    for (const el of document.querySelectorAll("body *")) {
      if (getComputedStyle(el).cursor !== "pointer") continue;
      if (el.closest("a, button, summary, label, input, textarea, select")) continue;
      fake.push(el.tagName + "." + String(el.className).slice(0, 40));
    }
    return { small, fake };
  });
  ok("tap targets >= 44 px (landing, 375)", ui.small.length === 0, ui.small.join(" | "));
  ok("no pointer cursor on non-controls", ui.fake.length === 0, ui.fake.join(" | "));
  await ctx.close();
}

// Screenshots in the browser: the overflow rule still catches real overflow (control), parallax
// moves and stands still for reduced motion, no layout shift while scrolling, the gallery by keyboard.
{
  const { ctx } = await newCtx({ width: 375, height: 812 }, { isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/`, { waitUntil: "load" });
  // the same rule as above, run on two planted elements: one must be caught, one must not
  const ctl = await page.evaluate(() => {
    const w = document.documentElement.clientWidth;
    const wide = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.right <= w + 1) return false;
      const decorative = !!el.closest('[aria-hidden="true"]');
      for (let a = el.parentElement; a; a = a.parentElement) {
        const ox = getComputedStyle(a).overflowX;
        if (ox === "auto") return false;
        if (decorative && (ox === "hidden" || ox === "clip") && a.getBoundingClientRect().right <= w + 1) return false;
      }
      return true;
    };
    const plain = document.createElement("div");
    plain.style.cssText = "width:600px;height:10px";
    document.querySelector("#tour").append(plain);
    const hiddenText = document.createElement("div"); // content (not aria-hidden) cut off by a clipping box
    hiddenText.style.cssText = "overflow:hidden;width:100%";
    hiddenText.innerHTML = '<p style="width:600px">cut-off text</p>';
    document.querySelector("#tour").append(hiddenText);
    const r = { plainCaught: wide(plain), clippedContentCaught: wide(hiddenText.firstChild), bandTileExempt: !wide(document.querySelector(".shot-band img")) };
    plain.remove();
    hiddenText.remove();
    return r;
  });
  ok("overflow rule: planted 600 px element and clipped content caught, band tiles exempt (control)", ctl.plainCaught && ctl.clippedContentCaught && ctl.bandTileExempt, JSON.stringify(ctl));
  // layout shift over a full scroll of the page, lazy pictures loading on the way
  await page.evaluate(() => {
    window.__cls = 0;
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (!e.hadRecentInput) window.__cls += e.value;
    }).observe({ type: "layout-shift", buffered: true });
  });
  const total = await page.evaluate(() => document.documentElement.scrollHeight);
  for (let y = 0; y < total; y += 600) {
    await page.evaluate((yy) => window.scrollTo({ top: yy, behavior: "instant" }), y);
    await page.waitForTimeout(120);
  }
  await page.waitForTimeout(800);
  const cls = await page.evaluate(() => window.__cls);
  ok("no layout shift while scrolling the whole landing at 375 (lazy screenshots)", cls < 0.005, `sum of layout-shift values = ${cls.toFixed(4)} over ${total} px`);
  await ctx.close();
}
{
  // phone data: after the load event the screenshots are swapped in but load lazily, so a phone
  // that stays at the top fetches only the band tiles in view and nothing from the tour further
  // down; the tour picture it scrolls to is fetched then (control: the same measurement).
  const { ctx } = await newCtx({ width: 375, height: 812 }, { isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/`, { waitUntil: "load" });
  await page.waitForFunction(() => !document.querySelector("img[data-srcset]"), undefined, { timeout: 10000 }).catch(() => undefined);
  await page.waitForTimeout(2500);
  const probe = () => page.evaluate(() => {
    const band = new Set([...document.querySelectorAll(".shot-band img")].flatMap((i) => (i.srcset || "").split(",").map((x) => new URL(x.trim().split(" ")[0], location.href).pathname)));
    const shots = performance.getEntriesByType("resource").filter((r) => new URL(r.name).pathname.startsWith("/shots/"));
    const tour = [...document.querySelectorAll("#tour img[data-deferred]")].filter((i) => !(i.srcset || "").split(",").some((x) => band.has(new URL(x.trim().split(" ")[0], location.href).pathname)));
    const last = tour[tour.length - 1];
    const files = (i) => (i.srcset || "").split(",").map((x) => new URL(x.trim().split(" ")[0], location.href).pathname);
    return { shotFiles: shots.length, shotKB: Math.round(shots.reduce((a, r) => a + (r.transferSize || r.encodedBodySize || 0), 0) / 1024), bandImgs: document.querySelectorAll(".shot-band img").length, tourOnly: tour.length, lastTop: last ? Math.round(last.getBoundingClientRect().top + scrollY) : null, lastFetched: last ? shots.some((r) => files(last).includes(new URL(r.name).pathname)) : null, allLazy: [...document.querySelectorAll("img[data-deferred]")].every((i) => i.loading === "lazy") };
  });
  const atTop = await probe();
  await page.evaluate(() => {
    const band = new Set([...document.querySelectorAll(".shot-band img")].flatMap((i) => (i.srcset || "").split(",").map((x) => new URL(x.trim().split(" ")[0], location.href).pathname)));
    const tour = [...document.querySelectorAll("#tour img[data-deferred]")].filter((i) => !(i.srcset || "").split(",").some((x) => band.has(new URL(x.trim().split(" ")[0], location.href).pathname)));
    tour[tour.length - 1].scrollIntoView({ block: "center", behavior: "instant" });
  });
  await page.waitForTimeout(2500);
  const there = await probe();
  ok(`phone data: at the top a phone fetches ${atTop.shotFiles} screenshot files (${atTop.shotKB} KB); the tour picture ${atTop.lastTop} px down waits until scrolled to (control)`, atTop.allLazy && atTop.lastTop > 2500 && atTop.lastFetched === false && there.lastFetched === true && atTop.shotFiles <= 14 && atTop.shotKB < 800, JSON.stringify({ atTop, there }));
  await ctx.close();
}
for (const reduce of [false, true]) {
  const { ctx } = await newCtx({ width: 1440, height: 900 }, { reducedMotion: reduce ? "reduce" : "no-preference" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  const read = () => page.evaluate(() => [...document.querySelectorAll(".shot-band-row, #how .shot-backdrop-img")].map((e) => e.style.transform || "none"));
  const top = await page.evaluate(() => document.querySelector(".shot-band").getBoundingClientRect().top + scrollY);
  await page.evaluate((y) => window.scrollTo({ top: y - 700, behavior: "instant" }), top);
  await page.waitForTimeout(300);
  const a = await read();
  await page.evaluate((y) => window.scrollTo({ top: y - 100, behavior: "instant" }), top);
  await page.waitForTimeout(300);
  const b = await read();
  const moved = a[0] !== b[0] && a[1] !== b[1] && a[0] !== "none";
  const still = [...a, ...b].every((x) => x === "none");
  if (!reduce) ok("parallax: the band rows move with the scroll", moved, `${a.slice(0, 2).join(" | ")}  ->  ${b.slice(0, 2).join(" | ")}`);
  else ok("parallax: reduced motion keeps every layer still (control of the same measurement)", still, [...a, ...b].join(" | "));
  await ctx.close();
}
// Background videos (components/BgVideo + BgVideos): nothing before the load event, then only the
// blocks in view (the next block peeking in under the first screen is not); a block scrolled to fetches and plays its own loop (control);
// reduced motion and Save-Data fetch no video at all (the poster stays). Bytes are counted from
// the responses (Content-Length), so the numbers are what the visitor downloads.
{
  const mediaBytes = (page) => {
    const got = [];
    page.on("response", async (r) => {
      const p = new URL(r.url()).pathname;
      if (!/^\/media\/.*\.mp4$/.test(p)) return;
      got.push({ p, bytes: Number((await r.allHeaders())["content-length"] ?? 0), at: Date.now() });
    });
    return got;
  };
  const sum = (a) => Math.round(a.reduce((n, x) => n + x.bytes, 0) / 1024);
  for (const [label, viewport, opts] of [["1440", { width: 1440, height: 900 }, {}], ["375", { width: 375, height: 812 }, { isMobile: true, hasTouch: true }]]) {
    const { ctx } = await newCtx(viewport, opts);
    const page = await ctx.newPage();
    const got = mediaBytes(page);
    await page.goto(`${BASE}/en/`, { waitUntil: "load" });
    const loadAt = Date.now();
    await page.waitForTimeout(3000);
    const atTop = got.map((x) => x.p);
    const state = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("video[data-bg-video]")].map((v) => [v.closest("section")?.id ?? "?", v.dataset.state ?? "none"])));
    const early = got.filter((x) => x.at < loadAt).length;
    // control: the scale block, far below the first screen, fetches and plays its loop once scrolled to
    // scroll to the loop itself: on a phone the block's text (v0.9 macro paragraph) is taller than the screen, and its top
    // in view does not mean the video is
    await page.locator("#scale video[data-bg-video]").scrollIntoViewIfNeeded();
    const played = await page
      .waitForFunction(() => {
        const v = document.querySelector("#scale video[data-bg-video]");
        return !!v && !v.paused && v.currentTime > 0.3 && v.classList.contains("is-playing");
      }, undefined, { timeout: 15000 })
      .then(() => true, () => false);
    const scaleFetched = got.some((x) => x.p.startsWith("/media/villa-"));
    // and the hero's loop pauses once it is off screen
    const heroPaused = await page.evaluate(() => document.querySelector("video.hero-video")?.paused === true);
    ok(`background videos ${label}: at the top only the hero fetches its loop (${sum(got.filter((x) => atTop.includes(x.p)))} KB: ${atTop.join(", ") || "none"}), none before the load event; the scale block's loop is fetched and plays once scrolled to, the hero pauses off screen (control)`, early === 0 && atTop.length >= 1 && !atTop.some((p) => p.startsWith("/media/villa-")) && atTop.length === 1 && atTop[0].startsWith("/media/tunis-") && played && scaleFetched && heroPaused, JSON.stringify({ atTop, state, early, played, scaleFetched, heroPaused, scaleKB: sum(got.filter((x) => x.p.startsWith("/media/villa-"))) }));
    await ctx.close();
  }
  for (const [label, opts, init] of [["reduced motion", { reducedMotion: "reduce" }, null], ["Save-Data", {}, () => Object.defineProperty(navigator, "connection", { value: { saveData: true, effectiveType: "4g" }, configurable: true })]]) {
    const { ctx } = await newCtx({ width: 1440, height: 900 }, opts);
    if (init) await ctx.addInitScript(init);
    const page = await ctx.newPage();
    const got = mediaBytes(page);
    await page.goto(`${BASE}/en/`, { waitUntil: "load" });
    for (const id of ["locations", "scale", "top"]) {
      await page.locator(`#${id}`).scrollIntoViewIfNeeded();
      await page.waitForTimeout(700);
    }
    const posters = await page.evaluate(() => [...document.querySelectorAll(".bg-video-poster")].filter((i) => i.complete && i.naturalWidth > 0).length);
    ok(`background videos, ${label}: no loop fetched while scrolling past all three blocks, the posters show instead`, got.length === 0 && posters >= 2, JSON.stringify({ fetched: got.map((x) => x.p), posters }));
    await ctx.close();
  }
}

{
  // from 1024 px the gallery is a grid of every picture (4 to a row), and a tile opens the whole screen
  const { ctx } = await newCtx({ width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/#gallery`, { waitUntil: "networkidle" });
  const grid = await page.evaluate(() => {
    const track = document.querySelector("[data-testid=gallery-track]");
    const cards = [...track.children];
    const lefts = new Set(cards.map((c) => Math.round(c.getBoundingClientRect().left)));
    const tops = new Set(cards.map((c) => Math.round(c.getBoundingClientRect().top)));
    return { cards: cards.length, columns: lefts.size, rows: tops.size, scrolls: track.scrollWidth > track.clientWidth + 1, buttonsShown: getComputedStyle(document.querySelector("#gallery .gallery-btn").parentElement.parentElement).display !== "none" };
  });
  const firstId = SHOT_MANIFEST.items[0].id;
  await page.locator("[data-testid=gallery-track] li").first().locator("button").click();
  await page.waitForFunction(() => { const i = document.querySelector("[data-testid=lightbox] img"); return i && i.complete && i.naturalWidth > 0; }, undefined, { timeout: 8000 });
  const opened = await page.evaluate(() => { const i = document.querySelector("[data-testid=lightbox] img"); return { src: new URL(i.currentSrc || i.src).pathname, w: i.naturalWidth }; });
  await page.screenshot({ path: join(SHOTS, "gallery-grid-lightbox.png") });
  const wantFull = SHOT_MANIFEST.items[0].large;
  ok("gallery at 1440: a grid of every picture, 4 to a row, no strip or buttons; a tile opens the whole screen", grid.cards === SHOT_MANIFEST.items.length && grid.columns === 4 && !grid.scrolls && !grid.buttonsShown && opened.src === wantFull.src && opened.w === wantFull.w, JSON.stringify({ grid, opened, firstId }));
  await ctx.close();
}
{
  // below 1024 px it is one strip, worked from the keyboard
  const { ctx } = await newCtx({ width: 820, height: 1000 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/#gallery`, { waitUntil: "networkidle" });
  const caps = SHOT_MANIFEST.items.map((it) => DICT.en.shots.items[it.id].t);
  const track = page.locator("[data-testid=gallery-track]");
  await track.focus();
  const x0 = await track.evaluate((e) => e.scrollLeft);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(700);
  const x1 = await track.evaluate((e) => e.scrollLeft);
  const counter = (await page.locator("#gallery p.font-mono").textContent())?.trim();
  const first = page.locator("[data-testid=gallery-track] li").first().locator("button");
  await first.click();
  const dlg = page.locator("[data-testid=lightbox]");
  await page.waitForFunction(() => { const i = document.querySelector("[data-testid=lightbox] img"); return i && i.complete && i.naturalWidth > 0; }, undefined, { timeout: 8000 });
  const t1 = (await page.locator("#lightbox-title").textContent())?.trim();
  const openNow = await dlg.evaluate((d) => d.open);
  await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(200);
  const t2 = (await page.locator("#lightbox-title").textContent())?.trim();
  await page.screenshot({ path: join(SHOTS, "lightbox.png") });
  await page.keyboard.press("Escape");
  await page.waitForTimeout(200);
  const closed = !(await dlg.evaluate((d) => d.open));
  const focusBack = await page.evaluate(() => document.activeElement?.closest("li")?.getAttribute("data-shot"));
  const pass = x1 > x0 && counter === `2 of ${caps.length}` && openNow && t1 === caps[0] && t2 === caps[1] && closed && focusBack === SHOT_MANIFEST.items[0].id;
  ok("gallery strip at 820: ArrowRight scrolls one card, a picture opens large, arrows step, Esc closes, focus returns", pass, JSON.stringify({ x0, x1, counter, t1, t2, closed, focusBack }));
  await ctx.close();
}

// Language switchers: nav + footer, every target, landing and privacy
for (const where of ["nav", "footer"]) {
  for (const p of ["", "privacy/"]) {
    for (const target of LOCALES) {
      const from = target === "en" ? "ru" : "en";
      const { ctx, beacons } = await newCtx({ width: 1440, height: 900 });
      const page = await ctx.newPage();
      await page.goto(`${BASE}/${from}/${p}`, { waitUntil: "networkidle" });
      const h1Before = (await page.locator("h1").first().textContent())?.trim();
      const link = page.locator(`[data-testid="lang-${where}"] a[data-lang="${target}"]`);
      await link.scrollIntoViewIfNeeded();
      await Promise.all([page.waitForURL(`${BASE}/${target}/${p}`), link.click()]);
      await page.waitForLoadState("networkidle");
      const lang = await page.evaluate(() => document.documentElement.lang);
      const h1 = (await page.locator("h1").first().textContent())?.trim();
      const cookie = (await ctx.cookies()).find((c) => c.name === "NEXT_LOCALE")?.value;
      const wantH1 = p === "" ? DICT[target].hero.h1 : DICT[target].privacy.h1;
      const beaconOk = beacons.some((b) => b === JSON.stringify({ e: "lang_switch", p: target }));
      ok(`lang switch ${where} /${from}/${p} -> ${target}`, lang === target && h1 === wantH1 && h1 !== h1Before && cookie === target && beaconOk, `lang=${lang} cookie=${cookie} beacon=${beaconOk}`);
      await ctx.close();
    }
  }
}

// Root fallback redirect honours the cookie, then the browser language
{
  const { ctx } = await newCtx({ width: 800, height: 600 }, { locale: "pl-PL" });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForURL(/\/(en|es|pl|ru)\/$/);
  const byLang = new URL(page.url()).pathname;
  await ctx.addCookies([{ name: "NEXT_LOCALE", value: "es", url: BASE }]);
  await page.goto(`${BASE}/`, { waitUntil: "load" });
  await page.waitForURL(/\/(en|es|pl|ru)\/$/);
  const byCookie = new URL(page.url()).pathname;
  ok("out/index.html redirects by Accept-Language then cookie", byLang === "/pl/" && byCookie === "/es/", `${byLang} ${byCookie}`);
  await ctx.close();
}

// Copy button → clipboard
{
  const { ctx } = await newCtx({ width: 1440, height: 900 });
  await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: BASE });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/#agents`, { waitUntil: "networkidle" });
  const btn = page.locator("#agents button");
  await btn.click();
  await page.waitForTimeout(200);
  const label = (await btn.textContent())?.trim();
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  ok("copy button copies the agent prompt and shows Copied", clip === PROMPT && label === "Copied", `label=${label}`);
  await ctx.close();
}

// Lead form against a mock /api/lead (204), then the network-error path
for (const mode of ["ok", "fail"]) {
  const { ctx } = await newCtx({ width: 1440, height: 900 });
  let body = null;
  await ctx.route("**/api/lead", async (route) => {
    body = route.request().postData();
    if (mode === "ok") await route.fulfill({ status: 204 });
    else await route.abort("failed");
  });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/#contact`, { waitUntil: "networkidle" });
  const submit = page.locator("#contact form button[type=submit]");
  const disabledBefore = await submit.isDisabled();
  await page.locator("#contact label", { hasText: "Studio" }).click();
  await page.fill("#lead-message", "We scan venues and want them flyable.");
  await page.fill("#lead-email", "pilot@example.com");
  const disabledNoConsent = await submit.isDisabled();
  await page.locator("#contact input[type=checkbox]").check();
  await submit.click();
  if (mode === "ok") {
    await page.locator("[data-testid=lead-success]").waitFor({ timeout: 8000 });
    const b = JSON.parse(body ?? "{}");
    const shape = b.role === "studio" && b.email === "pilot@example.com" && b.locale === "en" && b.consent === true && b.hp === "" && b.t >= 3000 && typeof b.message === "string";
    ok("lead form: disabled until valid, POST JSON shape, success panel", disabledBefore && disabledNoConsent && shape, body ?? "");
    await page.screenshot({ path: join(SHOTS, "lead-success.png") });
  } else {
    const alert = page.locator("#contact [role=alert]");
    await alert.waitFor({ timeout: 8000 });
    const text = (await alert.textContent()) ?? "";
    ok("lead form: network error shows a friendly retry message", /try again/i.test(text) && !/error|failed|TypeError/i.test(text), text);
  }
  await ctx.close();
}

// Hero paste + scene cards + fly CTA beacons
{
  const { ctx, beacons } = await newCtx({ width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  const raw = "https://superspl.at/scene/39e63ce9";
  await page.fill("#scene-link", raw);
  await Promise.all([page.waitForURL(/\/en\/fly\/\?scene=/), page.click("#top form button[type=submit]")]);
  const url = new URL(page.url());
  ok("hero paste navigates to /en/fly/?scene=<encoded>", url.pathname === "/en/fly/" && url.search === `?scene=${encodeURIComponent(raw)}`, url.pathname + url.search);
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  // the first card of the build's snapshot (its fly link may carry the scene's render budget)
  const first = SNAPSHOT.scenes[0].id;
  const card = page.locator(`#scenes [data-scene="${first}"] a[data-track="scene_open"]`);
  await Promise.all([page.waitForURL(new RegExp(`/en/fly/\\?scene=${first}`)), card.click()]);
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  await Promise.all([page.waitForURL(/\/en\/fly\/$/), page.click("#top a[href='/en/fly/']")]);
  await page.waitForTimeout(300);
  const want = [{ e: "scene_open", p: "paste" }, { e: "scene_open", p: "showcase" }, { e: "fly_click", p: "" }, { e: "page_view", p: "en" }].map((x) => JSON.stringify(x));
  const allWhitelisted = beacons.every((b) => {
    try {
      const o = JSON.parse(b);
      return Object.keys(o).join(",") === "e,p" && ["lang_switch", "cta_click", "scene_open", "fly_click", "page_view"].includes(o.e);
    } catch {
      return false;
    }
  });
  ok("beacons: scene_open{paste|showcase}, fly_click, page_view{en}, only {e,p}", want.every((w) => beacons.includes(w)) && allWhitelisted, beacons.join(" "));
  await ctx.close();
}

// The published catalogue: every scene of the snapshot is a card in the HTML (no JavaScript needed), each
// links to its scene page; in the browser the grid refreshes from /api/catalog (a scene published after the
// build appears; the control: the built HTML alone does not have it)
{
  const html = readFileSync(join(OUT, "en", "index.html"), "utf8");
  const cards = [...html.matchAll(/data-scene="([0-9a-f]+)"/g)].map((m) => m[1]);
  ok("catalogue: every snapshot scene is a card in the built HTML", SNAPSHOT.scenes.every((x) => cards.includes(x.id)) && cards.length === SNAPSHOT.scenes.length, cards.join(","));
  ok("catalogue: every card links to its scene page", SNAPSHOT.scenes.every((x) => html.includes(`href="/en/scenes/${x.id}/"`)));
  ok("Places links to the scene catalogue page", /id="locations"[\s\S]*href="\/en\/scenes\/"/.test(html));
  const { ctx } = await newCtx({ width: 1440, height: 900 });
  const fresh = { ...SNAPSHOT, scenes: [...SNAPSHOT.scenes, { id: "ffffff01", title: "Published after the build", author: "Test", license: "", kind: "other", collision: false }] };
  await ctx.route("**/api/catalog", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(fresh) }));
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
  const shown = await page.locator('#scenes [data-scene="ffffff01"]').count();
  ok("catalogue: a scene published after the build appears from /api/catalog", shown === 1 && !html.includes("ffffff01"), String(shown));
  await ctx.close();
}

// "Report this scene" deep link from the simulator: /{locale}/?report=<8 hex>#contact
{
  const { ctx } = await newCtx({ width: 1440, height: 900 });
  const page = await ctx.newPage();
  await page.goto(`${BASE}/en/?report=39e63ce9#contact`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => ({
    role: document.querySelector("#contact input[name=role]:checked")?.value ?? "",
    msg: document.querySelector("#lead-message")?.value ?? "",
    top: Math.round(document.getElementById("contact").getBoundingClientRect().top),
    notice: !!document.querySelector("[data-testid=lead-report]"),
  }));
  ok("?report=39e63ce9 prefills role=takedown, message and scrolls to #contact", st.role === "takedown" && st.msg === "Scene 39e63ce9: " && st.notice && Math.abs(st.top) < 120, JSON.stringify(st));
  await page.goto(`${BASE}/en/?report=../../etc#contact`, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.removeItem("gsfpv.lead.draft.v1"));
  await page.goto(`${BASE}/en/?report=39E63CE9x#contact`, { waitUntil: "networkidle" });
  const bad = await page.evaluate(() => ({ takedown: !!document.querySelector("#contact input[value=takedown]"), msg: document.querySelector("#lead-message")?.value ?? "" }));
  ok("?report with an invalid id is ignored", !bad.takedown && bad.msg === "", JSON.stringify(bad));
  await ctx.close();
}

// Roadmap board: refreshed from /api/roadmap (mocked) when the section comes near; a failure keeps the
// snapshot; an unknown status is dropped; a pilot's idea is marked; "Suggest an idea" opens the feedback form
{
  const PILOT = { id: "R-20261013-0001", kind: "idea", status: "in_progress", title: { en: "Motor sound you can turn on", pl: "Dzwiek silnikow do wlaczenia" }, text: { en: "Off by default, in Settings", pl: "Domyslnie wylaczony, w Ustawieniach" }, fromPilot: true };
  const ODD = { id: "R-20261013-0002", kind: "idea", status: "someday", title: { en: "A status this page does not know" }, fromPilot: true };
  const LOOSE = { id: "R-20261013-0003", kind: "bug", status: "done", title: { en: "A fixed bug without a group" }, fromPilot: true };
  const board = (page) =>
    page.evaluate(() => ({
      state: document.querySelector("[data-testid=roadmap]")?.getAttribute("data-roadmap-state"),
      counts: Object.fromEntries([...document.querySelectorAll("[data-roadmap-count]")].map((e) => [e.getAttribute("data-roadmap-count"), Number(e.textContent)])),
      items: document.querySelectorAll("[data-roadmap-item]").length,
      pilot: !!document.querySelector('[data-roadmap-item="R-20261013-0001"] [data-roadmap-pilot]'),
      pilotTitle: document.querySelector('[data-roadmap-item="R-20261013-0001"] span')?.firstChild?.textContent ?? null,
      pilotText: document.querySelector('[data-roadmap-item="R-20261013-0001"] span span')?.textContent ?? null,
      odd: !!document.querySelector('[data-roadmap-item="R-20261013-0002"]'),
      looseGroup: document.querySelector('[data-roadmap-item="R-20261013-0003"]')?.closest("[data-roadmap-group]")?.getAttribute("data-roadmap-group") ?? null,
      firstGroup: document.querySelector(`[data-roadmap-item="${CSS.escape(document.querySelector("[data-roadmap-item]")?.getAttribute("data-roadmap-item") ?? "")}"]`)?.closest("[data-roadmap-group]")?.getAttribute("data-roadmap-group") ?? null,
    }));
  const open = async (path, answer) => {
    const { ctx } = await newCtx({ width: 1440, height: 900 });
    let asked = 0;
    await ctx.route("**/api/roadmap", (route) => {
      asked++;
      return route.fulfill(answer);
    });
    const page = await ctx.newPage();
    await page.goto(`${BASE}${path}`, { waitUntil: "networkidle" });
    await page.locator("#features").scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.querySelector("[data-testid=roadmap]")?.getAttribute("data-roadmap-state") !== "snapshot", undefined, { timeout: 10000 }).catch(() => null);
    return { ctx, page, asked: () => asked };
  };
  const firstSeeded = snapItems.find((it) => it.status === "done");
  {
    const { ctx, page, asked } = await open("/pl/", { status: 200, contentType: "application/json", body: JSON.stringify({ v: 1, items: [...ROADMAP.roadmap.items, PILOT, ODD, LOOSE] }) });
    const b = await board(page);
    const want = { done: snapCount("done") + 1, in_progress: snapCount("in_progress") + 1, planned: snapCount("planned") };
    ok(
      "roadmap: the board refreshes from /api/roadmap once (live), the pilot's idea marked and in Polish with its public text, the unknown status dropped, a done item without a group under More, the seeded groups kept",
      asked() === 1 && b.state === "live" && JSON.stringify(b.counts) === JSON.stringify(want) && b.pilot && b.pilotTitle === PILOT.title.pl && b.pilotText === PILOT.text.pl && !b.odd && b.looseGroup === "more" && b.firstGroup === firstSeeded?.group,
      JSON.stringify({ asked: asked(), ...b, want })
    );
    await ctx.close();
  }
  {
    const { ctx, page } = await open("/en/", { status: 500, contentType: "application/json", body: '{"ok":false}' });
    const b = await board(page);
    ok(
      "roadmap: a failing /api/roadmap keeps the snapshot (state kept, every item, the same tiles)",
      b.state === "kept" && b.items === snapItems.length && SHOWN.every((s) => b.counts[s] === snapCount(s)),
      JSON.stringify(b)
    );
    await ctx.close();
  }
  {
    // a store that was never seeded (e.g. the seed not found on the server) answers with the pilot's idea alone:
    // showing it would wipe the list for every visitor, so the snapshot stays (the first check is the control)
    const { ctx, page } = await open("/en/", { status: 200, contentType: "application/json", body: JSON.stringify({ v: 1, items: [PILOT] }) });
    const b = await board(page);
    ok("roadmap: an answer that misses most of the snapshot (a store never seeded) keeps the snapshot", b.state === "kept" && b.items === snapItems.length && !b.pilot, JSON.stringify(b));
    await ctx.close();
  }
  {
    const { ctx, page } = await open("/en/", { status: 200, contentType: "application/json", body: JSON.stringify({ v: 1, items: [ODD] }) });
    const b = await board(page);
    ok("roadmap: an answer with nothing this page can show keeps the snapshot too", b.state === "kept" && b.items === snapItems.length && !b.odd, JSON.stringify(b));
    const href = await page.getAttribute("[data-testid=roadmap-suggest]", "href");
    await page.click("[data-testid=roadmap-suggest]");
    const form = await page
      .waitForFunction(() => document.querySelector("dialog[data-testid=feedback]")?.open === true, undefined, { timeout: 5000 })
      .then(() => page.evaluate(() => document.querySelector("[data-testid=feedback-kind-idea]")?.checked === true))
      .catch(() => false);
    ok('roadmap: "Suggest an idea" opens the feedback form on Idea (without JavaScript the link goes to #contact)', href === "#contact" && form, `href=${href} ideaChecked=${form}`);
    await ctx.close();
  }
}

// Main buttons clicked (lane site4): the sound page's menu button opens the sound start on a wide screen (header) and a phone
// (bottom bar); a language switch keeps the anchor; the cookie banner never lies over the sound page's start button.
{
  const clickTo = async (page, loc) => {
    const [req] = await Promise.all([page.waitForRequest((r) => r.isNavigationRequest() && r.frame() === page.mainFrame(), { timeout: 8000 }).catch(() => null), loc.click({ timeout: 5000 }).catch(() => null)]);
    return req ? new URL(req.url()) : null;
  };
  for (const [w, h, where] of [[1536, 730, "header"], [375, 667, "aside"]]) {
    for (const l of ["en", "pl"]) {
      const { ctx } = await newCtx({ width: w, height: h });
      const page = await ctx.newPage();
      await page.goto(`${BASE}/${l}/sound/`, { waitUntil: "load" });
      const u = await clickTo(page, page.locator(`${where} a.btn-primary`).first());
      ok(`${l}/sound/ at ${w}x${h}: the menu's main button (${where}) opens /${l}/fly/ with sonic=start`, !!u && u.pathname === `/${l}/fly/` && u.searchParams.get("sonic") === "start", u ? u.pathname + u.search : "no navigation");
      await ctx.close();
    }
  }
  {
    const { ctx } = await newCtx({ width: 1440, height: 900 });
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/sound/#sound-keys`, { waitUntil: "networkidle" });
    // a navigation request carries no #anchor: the address the page lands on does
    await page.locator("header a[data-lang='pl']").click({ timeout: 5000 }).catch(() => null);
    const u = await page.waitForURL(/\/pl\/sound\//, { timeout: 8000 }).then(() => new URL(page.url())).catch(() => null);
    ok("en/sound/#sound-keys: the header's language switch to pl keeps the page and the anchor", !!u && u.pathname === "/pl/sound/" && u.hash === "#sound-keys", u ? u.pathname + u.hash : "no navigation");
    await ctx.close();
  }
  if (GA_ID) {
    for (const [w, h] of [[320, 568], [320, 640], [375, 667]]) {
      const { ctx } = await newCtx({ width: w, height: h }, {}, "ask");
      const page = await ctx.newPage();
      await page.goto(`${BASE}/es/sound/`, { waitUntil: "load" });
      const banner = page.locator("[role='region'][aria-label]").filter({ has: page.locator("button") }).last();
      await banner.waitFor({ state: "visible", timeout: 5000 }).catch(() => {});
      await page.waitForTimeout(300);
      const r = await page.evaluate(() => {
        const b = document.querySelector("main a.btn-primary");
        const box = b?.getBoundingClientRect();
        if (!b || !box) return { hit: false, why: "no start button" };
        const top = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        return { hit: !!top && b.contains(top), why: `${top?.tagName}.${String(top?.className).slice(0, 40)} at ${Math.round(box.top)}` };
      });
      ok(`es/sound/ at ${w}x${h}, cookie banner open: the start button is not under the banner`, (await banner.isVisible()) && r.hit, r.why);
      await ctx.close();
    }
  }
}

// Consent banner and Google Analytics (only when the build has NEXT_PUBLIC_GA_ID)
if (GA_ID) {
  const cookiesGa = async (ctx) => (await ctx.cookies()).filter((c) => c.name.startsWith("_ga")).map((c) => c.name);
  {
    const { ctx, google } = await newCtx({ width: 1440, height: 900 }, {}, "ask");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
    const banner = page.locator("[aria-label='Analytics cookies']");
    const shown = await banner.isVisible();
    await page.waitForTimeout(1500);
    ok("GA: banner shown, no googletagmanager request and no _ga cookie before consent", shown && google.length === 0 && (await cookiesGa(ctx)).length === 0, google.join(" "));
    await page.screenshot({ path: join(SHOTS, "consent-banner.png") });
    await banner.getByRole("button", { name: "Decline" }).click();
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForTimeout(1000);
    ok("GA: Decline is remembered, still nothing from Google", !(await banner.isVisible()) && google.length === 0 && (await cookiesGa(ctx)).length === 0, google.join(" "));
    await ctx.close();
  }
  {
    const { ctx, google } = await newCtx({ width: 1440, height: 900 }, {}, "ask");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/`, { waitUntil: "networkidle" });
    const gtagResp = page.waitForResponse((r) => r.url().includes("googletagmanager.com/gtag/js"), { timeout: 15000 }).catch(() => null);
    await page.locator("[aria-label='Analytics cookies']").getByRole("button", { name: "Accept" }).click();
    const resp = await gtagResp;
    await page.waitForTimeout(2500);
    const dl = await page.evaluate(() => JSON.stringify((window.dataLayer ?? []).map((a) => Array.from(a))));
    const loadedWithId = !!resp && resp.url().includes(`id=${GA_ID}`) && resp.status() === 200;
    const consentOk = dl.includes('"consent","default"') && dl.includes('"analytics_storage":"denied"') && dl.includes('"consent","update",{"analytics_storage":"granted"}') && dl.includes(`"config","${GA_ID}"`);
    ok(`GA: after Accept gtag.js loads with ${GA_ID} (consent default denied → analytics_storage granted)`, loadedWithId && consentOk, `${resp ? resp.status() + " " + resp.url() : "no gtag response"}; collect attempts=${google.filter((u) => u.includes("/g/collect")).length}; _ga cookies=${(await cookiesGa(ctx)).join(",") || "none"}`);
    await ctx.close();
  }
  {
    // T6: Decline as strong as Accept; withdrawal from the footer's "Cookie settings" on any page:
    // consent update denied, ga-disable-<ID>, every _ga cookie deleted, the choice stored, no more hits
    const { ctx, google } = await newCtx({ width: 1440, height: 900 }, {}, "ask");
    const page = await ctx.newPage();
    await page.goto(`${BASE}/en/privacy/`, { waitUntil: "networkidle" });
    const banner = page.locator("[aria-label='Analytics cookies']");
    const classes = await banner.locator("button").evaluateAll((bs) => bs.map((b) => b.className));
    ok("GA: Decline and Accept have the same visual weight (the same class)", classes.length === 2 && classes[0] === classes[1], classes.join(" | "));
    await banner.getByRole("button", { name: "Accept" }).click();
    await page.waitForFunction(() => /(^|; )_ga=/.test(document.cookie), undefined, { timeout: 15000 }).catch(() => {});
    const cookiesBefore = await cookiesGa(ctx);
    await page.locator("footer [data-testid='cookie-settings']").click();
    const reopened = await banner.waitFor({ state: "visible", timeout: 5000 }).then(() => true, () => false);
    await banner.getByRole("button", { name: "Decline" }).click();
    await page.waitForTimeout(500);
    const hitsAfterWithdraw = google.filter((u) => u.includes("/g/collect")).length;
    const state = await page.evaluate((id) => ({
      denied: JSON.stringify((window.dataLayer ?? []).map((a) => Array.from(a))).includes('"consent","update",{"analytics_storage":"denied"}'),
      disabled: window[`ga-disable-${id}`] === true,
      stored: localStorage.getItem("gsfpv_consent"),
    }), GA_ID);
    // scrolling would send section_view and GA's own scroll event: nothing may leave now
    for (let y = 0; y < 6; y++) {
      await page.mouse.wheel(0, 900);
      await page.waitForTimeout(250);
    }
    await page.waitForTimeout(1500);
    const cookiesAfter = await cookiesGa(ctx);
    const hitsLater = google.filter((u) => u.includes("/g/collect")).length;
    ok("GA: Cookie settings → Decline withdraws (denied, ga-disable, _ga cookies deleted, stored no, no further hits)",
      cookiesBefore.length > 0 && reopened && state.denied && state.disabled && state.stored === "no" && cookiesAfter.length === 0 && hitsLater === hitsAfterWithdraw,
      JSON.stringify({ cookiesBefore, reopened, ...state, cookiesAfter, hitsAfterWithdraw, hitsLater }));
    await ctx.close();
  }
}

await browser.close();
const failed = results.filter((r) => !r.pass);
console.log(`\nverify: ${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);

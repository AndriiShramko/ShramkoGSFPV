import type { MetadataRoute } from "next";
import { SITE } from "@/config/site";
import { routing } from "@/i18n/routing";
import { joinedSupporters } from "@/lib/supporters";

export const dynamic = "force-static";

const PAGES = [
  { path: "", priority: 1, changeFrequency: "weekly" as const },
  // the scene catalogue (rendered by the API; each scene's own page is in /scenes/sitemap.xml, named in robots.txt)
  { path: "scenes/", priority: 0.8, changeFrequency: "weekly" as const },
  { path: "privacy/", priority: 0.3, changeFrequency: "yearly" as const },
  { path: "licenses/", priority: 0.3, changeFrequency: "monthly" as const },
  { path: "supporters/", priority: 0.5, changeFrequency: "weekly" as const },
  // Fly by Sound (v0.12): the page for blind and low-vision pilots and their helpers
  { path: "sound/", priority: 0.7, changeFrequency: "monthly" as const },
  // Shramko Goggles Link: fly the simulator in DJI Goggles 3 (the header's and the footer's "DJI Goggles 3")
  { path: "dji-goggles/", priority: 0.6, changeFrequency: "monthly" as const },
  // a person's page only once they said yes (status joined); drafts made for invited people stay out
  ...joinedSupporters().map((p) => ({ path: `supporters/${p.slug}/`, priority: 0.4, changeFrequency: "monthly" as const })),
];

export default function sitemap(): MetadataRoute.Sitemap {
  const lastModified = new Date("2026-09-24");
  return PAGES.flatMap((pg) => {
    const languages: Record<string, string> = {};
    for (const l of routing.locales) languages[l] = `${SITE}/${l}/${pg.path}`;
    languages["x-default"] = `${SITE}/${routing.defaultLocale}/${pg.path}`;
    return routing.locales.map((l) => ({
      url: `${SITE}/${l}/${pg.path}`,
      lastModified,
      changeFrequency: pg.changeFrequency,
      priority: l === routing.defaultLocale ? pg.priority : Math.round(pg.priority * 8) / 10,
      alternates: { languages },
    }));
  });
}

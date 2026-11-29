import { useTranslations } from "next-intl";
import { GOGGLES_PAGE, mainCta, type MainCta } from "@/config/site";
import type { Locale } from "@/i18n/routing";
import LangSwitcher from "./LangSwitcher";
import Logo from "./Logo";

// "How it works" sits right under "Features" on the page, so the header links to the features board
// instead; eight links did not fit next to the language switcher in Spanish and Russian.
// After the anchors one page link, "DJI Goggles 3" (/{lang}/dji-goggles/, Shramko Goggles Link). It needs the header's
// row to be wider than the page's 6xl column: the bar is 7xl (1216 px inside from 1280 px up) and the link shows from
// 1280 px. Measured in headless Chrome at 1280, 1366, 1440 and 1920 px: the longest row, Russian, keeps 18 px free on each
// side of the links (12 px, the bar's gap, is all it has at 1152 px with eight). Between 1152 and 1279 px the eight anchors
// fill the row as before; phones and tablets have no header links at all, and the footer links the page everywhere.
const ANCHORS = ["locations", "features", "real", "numbers", "scenes", "radios", "faq", "contact"] as const;

/**
 * Sticky header: brand, section anchors (desktop), language switcher and the page's main button (`cta`, config/site.ts MainCta):
 * "Fly now" to the picker by default, the scene on a scene page, "Fly by Sound" to the sound start on the sound pages.
 */
export default function Header({ locale, page, onLanding, cta }: { locale: Locale; page: string; onLanding: boolean; cta?: MainCta }) {
  const main = cta ?? mainCta(locale);
  const t = useTranslations("nav");
  const base = onLanding ? "" : `/${locale}/`;
  return (
    <>
    <a href="#main" className="skip-link">
      {t("skip")}
    </a>
    <header className="sticky top-0 z-30 border-b border-line bg-bg/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-3 px-4 sm:px-8">
        <a href={onLanding ? "#top" : `/${locale}/`} className="flex min-h-11 items-center gap-2 text-[15px] font-semibold tracking-tight text-ink" aria-label={t("home")}>
          <Logo />
          {/* Under 360 px the four language buttons (44 px touch targets each) and the wordmark do not fit side by side
              (320 px: 356 px wide, U:/Temp/gsfpv-train2/page/wide.mjs); the logo stays, the link keeps its label. */}
          <span className="max-[359px]:hidden">ShramkoGSFPV</span>
        </a>
        <nav aria-label={t("sections")} className="hidden min-[1152px]:block">
          <ul className="flex items-center gap-1">
            {ANCHORS.map((a) => (
              <li key={a}>
                <a href={`${base}#${a}`} className="inline-flex min-h-11 items-center whitespace-nowrap rounded-md px-2 text-sm text-muted hover:text-ink">
                  {t(`anchors.${a}`)}
                </a>
              </li>
            ))}
            <li className="hidden min-[1280px]:block">
              <a
                href={`/${locale}/${GOGGLES_PAGE}`}
                {...(page === GOGGLES_PAGE ? { "aria-current": "page" as const } : {})}
                className="inline-flex min-h-11 items-center whitespace-nowrap rounded-md px-2 text-sm text-accent hover:text-accent-hover aria-[current=page]:text-ink"
              >
                {t("goggles")}
              </a>
            </li>
          </ul>
        </nav>
        <div className="flex items-center gap-2">
          <LangSwitcher locale={locale} page={page} label={t("language")} where="nav" />
          <a href={main.href} data-track="fly_click" data-main-cta={main.kind} className="btn-primary hidden min-h-11 whitespace-nowrap px-4 text-sm md:inline-flex">
            {main.kind === "sound" ? t("flySound") : t("fly")}
          </a>
        </div>
      </div>
    </header>
    </>
  );
}

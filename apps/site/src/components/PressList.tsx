import { useTranslations } from "next-intl";
import type { Locale } from "@/i18n/routing";
import { supporterPath, type PressItem } from "@/lib/supporters";
import { Ext } from "./kit";

const month = (locale: Locale, iso: string) =>
  new Intl.DateTimeFormat(locale, { year: "numeric", month: "long", timeZone: "UTC" }).format(new Date(`${iso}T12:00:00Z`));

/** The publication's language in the reader's language ("fr" reads "French", "francuski", ...). */
const language = (locale: Locale, code: string) => {
  try {
    return new Intl.DisplayNames([locale], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
};

/**
 * Articles and videos about the simulator (lib/supporters pressItems): the supporters wall shows them with
 * pictures, the landing's press band compact. Links go out to the publication; the thank-you link goes to the
 * outlet's own page on this site.
 */
export default function PressList({ items, locale, compact = false }: { items: PressItem[]; locale: Locale; compact?: boolean }) {
  const t = useTranslations("supporters.press");
  return (
    <ul className={`grid sm:grid-cols-2 lg:grid-cols-3 ${compact ? "gap-3" : "gap-5"}`} data-testid={compact ? "press-band-list" : "press-list"}>
      {items.map((x) => (
        <li key={x.href}>
          <article className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-surface/60" data-testid="press-item">
            {!compact && x.thumb ? (
              <a href={x.href} target="_blank" rel="noopener noreferrer" className="block" tabIndex={-1} aria-hidden="true">
                <img src={x.thumb} alt="" width={1280} height={720} loading="lazy" decoding="async" className="aspect-video w-full object-cover" />
              </a>
            ) : null}
            <div className="flex flex-1 flex-col gap-2 p-4">
              <p className="flex items-center gap-2 text-sm">
                {x.photo ? (
                  <img src={x.photo} alt="" width={28} height={28} loading="lazy" decoding="async" className="size-7 shrink-0 rounded-full border border-line-strong bg-white object-cover" />
                ) : null}
                <span className="font-semibold text-ink">{x.outlet}</span>
              </p>
              <Ext href={x.href} className="link inline-flex min-h-11 items-center font-semibold leading-snug">
                {x.title}
              </Ext>
              <p className="text-sm text-muted">
                {t(x.kind === "video" ? "video" : "post")}
                {x.lang ? ` · ${language(locale, x.lang)}` : ""} · {month(locale, x.date)}
              </p>
              {x.slug ? (
                <p className="mt-auto text-sm">
                  <a href={supporterPath(locale, x.slug)} className="link inline-flex min-h-11 items-center">
                    {t("thanks", { name: x.outlet })}
                  </a>
                </p>
              ) : null}
            </div>
          </article>
        </li>
      ))}
    </ul>
  );
}

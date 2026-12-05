"use client";

import { useEffect, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useTheme } from "@/lib/theme-provider";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

const LOCALE_NAMES: Record<string, string> = { es: "Español", ca: "Català", en: "English" };

/**
 * Minimal public FOV chrome: language + theme only.
 * Reuses ThemeProvider / next-intl locale links (same as marketing/LMS).
 */
export function PublicPortfolioChrome() {
  const t = useTranslations("publicPortfolio");
  const locale = useLocale();
  const path = usePathname();
  const { theme, setTheme } = useTheme();
  const [dark, setDark] = useState(false);

  useEffect(() => {
    setDark(document.documentElement.classList.contains("dark"));
  }, [theme]);

  const nextTheme = dark ? "light" : "dark";

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 z-40 flex justify-end px-3 py-3 md:px-5"
      data-testid="portfolio-chrome"
    >
      <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-stone-900/10 bg-[#f6f1ea]/90 px-2 py-1 shadow-[0_10px_30px_-18px_rgba(28,25,23,0.55)] backdrop-blur-md dark:border-stone-100/15 dark:bg-stone-950/85">
        <nav className="flex items-center gap-0.5" aria-label={t("langLabel")} data-testid="portfolio-lang">
          {routing.locales.map((l) => (
            <Link
              key={l}
              href={path}
              locale={l}
              lang={l}
              hrefLang={l}
              aria-current={l === locale ? "true" : undefined}
              aria-label={LOCALE_NAMES[l] || l}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold tracking-wide transition ${
                l === locale
                  ? "bg-stone-900 text-stone-50 dark:bg-amber-500 dark:text-stone-950"
                  : "text-stone-600 hover:bg-stone-900/5 hover:text-stone-900 dark:text-stone-300 dark:hover:bg-stone-100/10 dark:hover:text-stone-50"
              }`}
              data-testid={`portfolio-lang-${l}`}
            >
              {l.toUpperCase()}
            </Link>
          ))}
        </nav>
        <span className="mx-1 h-4 w-px bg-stone-900/15 dark:bg-stone-100/20" aria-hidden="true" />
        <button
          type="button"
          className="inline-flex size-8 items-center justify-center rounded-full text-stone-700 transition hover:bg-stone-900/5 hover:text-stone-900 dark:text-stone-200 dark:hover:bg-stone-100/10 dark:hover:text-stone-50"
          aria-label={dark ? t("themeLight") : t("themeDark")}
          title={dark ? t("themeLight") : t("themeDark")}
          data-testid="portfolio-theme-toggle"
          onClick={() => {
            setTheme(nextTheme);
            setDark(!dark);
          }}
        >
          <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
            {dark ? (
              <>
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
              </>
            ) : (
              <path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" />
            )}
          </svg>
        </button>
      </div>
    </div>
  );
}

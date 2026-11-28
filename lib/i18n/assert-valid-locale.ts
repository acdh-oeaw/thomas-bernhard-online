import { notFound } from "next/navigation";

import { type IntlLocale, isValidLocale } from "#/lib/i18n/locales.ts";

export function assertValidLocale(locale: string): asserts locale is IntlLocale {
	if (!isValidLocale(locale)) {
		notFound();
	}
}

import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";

import { formats } from "#/lib/i18n/formats.ts";
import { isValidLocale, timeZone } from "#/lib/i18n/locales.ts";
import { getIntlMessages } from "#/lib/i18n/messages.ts";

export default getRequestConfig(async ({ locale: localeOverride }) => {
	const locale = localeOverride ?? (await rootLocale());
	if (!isValidLocale(locale)) {
		notFound();
	}

	const messages = await getIntlMessages(locale);

	return {
		formats,
		locale,
		messages,
		timeZone,
	};
});

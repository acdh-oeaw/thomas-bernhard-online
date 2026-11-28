import { getRequestConfig } from "next-intl/server";
import { notFound } from "next/navigation";
import { locale as rootLocale } from "next/root-params";

import { formats } from "#/lib/i18n/formats.ts";
import { isValidLocale, timeZone } from "#/lib/i18n/locales.ts";
import { getIntlMessages } from "#/lib/i18n/messages.ts";
import { routing } from "#/lib/i18n/routing.ts";

export default getRequestConfig(async ({ locale: localeOverride }) => {
	// Typegen omits this getter when a separate layout group handles "/".
	const getRootLocale = rootLocale as () => Promise<string | undefined>;
	const locale = localeOverride ?? (await getRootLocale()) ?? routing.defaultLocale;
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

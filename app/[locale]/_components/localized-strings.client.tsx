"use client";

import type { ReactNode } from "react";

import { executeScript } from "#/lib/execute-script.ts";
import type { IntlLocale } from "#/lib/i18n/locales.ts";

const localeSymbol = Symbol.for("react-aria.i18n.locale");

interface LocalizedStringsScriptProps {
	locale: IntlLocale;
	/** Generated with `getLocalizationScript()` from `react-aria-components/i18n`. */
	script: string;
}

/**
 * Injects react-aria strings for the current locale, like `LocalizedStringProvider`.
 *
 * Since `@react-aria/optimize-locales-plugin` removes all strings from the browser bundle,
 * react-aria components throw when the inline script did not run, i.e. when the page is rendered on
 * the client only. In that case, execute the script before any react-aria component renders
 * (react-aria reads the strings lazily on first use).
 */
export function LocalizedStringsScript(props: Readonly<LocalizedStringsScriptProps>): ReactNode {
	const { locale, script } = props;

	if (
		typeof window !== "undefined" &&
		(window as unknown as Record<symbol, unknown>)[localeSymbol] !== locale
	) {
		executeScript(script);
	}

	return (
		<script
			// oxlint-disable-next-line react/no-danger
			dangerouslySetInnerHTML={{ __html: script }}
		/>
	);
}

import "client-only";

import { useLocale } from "next-intl";
import { use, useLayoutEffect, useSyncExternalStore } from "react";
import { browser } from "react-dom";

import type { ColorScheme, ColorSchemeState } from "#/lib/color-scheme-script.tsx";

interface UseColorSchemeReturnValue {
	colorSchemeState: ColorSchemeState;
	setColorScheme: (colorScheme: ColorScheme | null) => void;
}

export function useColorScheme(): UseColorSchemeReturnValue {
	/** Suspends to the nearest suspense boundary on the server, and renders in the browser only. */
	use(browser("The color scheme is read from `localStorage` and `matchMedia`."));

	const locale = useLocale();

	const state = useSyncExternalStore(window.__colorScheme.subscribe, window.__colorScheme.get);

	/**
	 * When the `locale` param changes, next.js will re-render the locale layout, but not re-execute
	 * the color scheme script, resulting in an `<html>` element without the `data-ui-color-scheme`
	 * attribute. So we need to programmatically re-apply it before next paint.
	 */
	useLayoutEffect(() => {
		window.__colorScheme.sync();
	}, [locale]);

	return {
		colorSchemeState: state,
		setColorScheme: window.__colorScheme.set,
	};
}

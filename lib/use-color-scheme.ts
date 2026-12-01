import "client-only";

import { useLocale } from "next-intl";
import { use, useLayoutEffect, useSyncExternalStore } from "react";
import { browser } from "react-dom";

import type { ColorScheme, ColorSchemeState } from "#/lib/color-scheme-script.tsx";

interface UseColorSchemeReturnValue {
	/** `null` until the color scheme script has run. */
	colorSchemeState: ColorSchemeState | null;
	setColorScheme: (colorScheme: ColorScheme | null) => void;
}

function subscribe(listener: () => void): () => void {
	return window.__colorScheme.subscribe(listener);
}

/**
 * When next.js renders a page on the client only, the color scheme script only runs in a layout
 * effect, i.e. after the first render.
 */
function getSnapshot(): ColorSchemeState | null {
	return "__colorScheme" in window ? window.__colorScheme.get() : null;
}

function setColorScheme(colorScheme: ColorScheme | null): void {
	window.__colorScheme.set(colorScheme);
}

export function useColorScheme(): UseColorSchemeReturnValue {
	/** Suspends to the nearest suspense boundary on the server, and renders in the browser only. */
	use(browser("The color scheme is read from `localStorage` and `matchMedia`."));

	const locale = useLocale();

	const state = useSyncExternalStore(subscribe, getSnapshot);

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
		setColorScheme,
	};
}

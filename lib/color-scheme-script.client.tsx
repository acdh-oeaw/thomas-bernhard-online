"use client";

import { type ReactNode, useLayoutEffect } from "react";

import { executeScript } from "#/lib/execute-script.ts";

interface ColorSchemeScriptClientProps {
	script: string;
}

export function ColorSchemeScriptClient(props: Readonly<ColorSchemeScriptClientProps>): ReactNode {
	const { script } = props;

	/** The inline script does not run when the page is rendered on the client only. */
	if (typeof window !== "undefined" && !("__colorScheme" in window)) {
		executeScript(script);
	}

	/**
	 * When rendering on the client only, react creates the `<html>` element after the script ran, so
	 * the `data-ui-color-scheme` attribute needs to be re-applied before first paint.
	 */
	useLayoutEffect(() => {
		window.__colorScheme.sync();
	}, []);

	return (
		<script
			// oxlint-disable-next-line react/no-danger
			dangerouslySetInnerHTML={{ __html: script }}
			defer={true}
			id="color-scheme-script"
		/>
	);
}

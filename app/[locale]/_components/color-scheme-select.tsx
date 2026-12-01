"use client";

import { type ComponentProps, type ReactNode, Suspense } from "react";

import { ColorSchemeSelect as ColorSchemeSelectClient } from "#/app/[locale]/_components/color-scheme-select.client.tsx";

export function ColorSchemeSelect(
	props: Readonly<ComponentProps<typeof ColorSchemeSelectClient>>,
): ReactNode {
	return (
		<Suspense fallback={<div className="size-10" />}>
			<ColorSchemeSelectClient {...props} />
		</Suspense>
	);
}

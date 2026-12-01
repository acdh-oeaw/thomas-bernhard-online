"use client";

import { type ComponentProps, type ReactNode, Suspense } from "react";

import {
	ColorSchemeSelect as ColorSchemeSelectClient,
	ColorSchemeSelectPlaceholder,
} from "#/app/[locale]/_components/color-scheme-select.client.tsx";

export function ColorSchemeSelect(
	props: Readonly<ComponentProps<typeof ColorSchemeSelectClient>>,
): ReactNode {
	return (
		<Suspense fallback={<ColorSchemeSelectPlaceholder />}>
			<ColorSchemeSelectClient {...props} />
		</Suspense>
	);
}

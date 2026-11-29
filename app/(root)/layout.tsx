import type { ReactNode } from "react";

import { defaultLocale } from "#/lib/i18n/locales.ts";

type RootLayoutProps = LayoutProps<"/">;

export default function RootLayout(props: Readonly<RootLayoutProps>): ReactNode {
	return (
		<html lang={defaultLocale}>
			<body>{props.children}</body>
		</html>
	);
}

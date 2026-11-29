import type { ReactNode } from "react";

import { defaultLocale } from "#/lib/i18n/locales.ts";

export default function RootLayout(props: Readonly<LayoutProps<"/">>): ReactNode {
	return (
		<html lang={defaultLocale}>
			<body>{props.children}</body>
		</html>
	);
}

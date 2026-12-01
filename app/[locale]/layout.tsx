import "#/styles/index.css";

// import { pick } from "@acdh-oeaw/lib";
import { cn } from "@acdh-oeaw/style-variants";
import type { Metadata, Viewport } from "next";
import { getLocale, getMessages, getTranslations } from "next-intl/server";
import type { ReactNode } from "react";
import { getLocalizationScript } from "react-aria-components/i18n";
import { jsonLdScriptProps } from "react-schemaorg";

import { AppFooter } from "#/app/[locale]/_components/app-footer.tsx";
import { AppHeader } from "#/app/[locale]/_components/app-header.tsx";
import { AppLayout } from "#/app/[locale]/_components/app-layout.tsx";
import { LocalizedStringsScript } from "#/app/[locale]/_components/localized-strings.client.tsx";
import { Providers } from "#/app/[locale]/_components/providers.tsx";
import { TailwindIndicator } from "#/app/[locale]/_components/tailwind-indicator.tsx";
import { id } from "#/components/ui/main-content.tsx";
import { SkipLink } from "#/components/ui/skip-link.tsx";
import { ToastRegion } from "#/components/ui/toast-region.tsx";
import { env } from "#/config/env.config.ts";
import { AnalyticsScript } from "#/lib/analytics-script.tsx";
import { ColorSchemeScript } from "#/lib/color-scheme-script.tsx";
import * as fonts from "#/lib/fonts.ts";
import { locales, type IntlLocale } from "#/lib/i18n/locales.ts";
import { getMetadata } from "#/lib/i18n/metadata.ts";

type LocaleLayoutProps = LayoutProps<"/[locale]">;

export const viewport: Viewport = {
	colorScheme: "light dark",
	initialScale: 1,
	width: "device-width",
};

export function generateStaticParams(): Array<{ locale: IntlLocale }> {
	return locales.map((locale) => {
		return { locale };
	});
}

export async function generateMetadata(): Promise<Metadata> {
	const locale = await getLocale();
	const meta = await getMetadata();

	const metadata: Metadata = {
		metadataBase: new URL(env.NEXT_PUBLIC_APP_BASE_URL),
		title: {
			default: meta.title,
			template: ["%s", meta.title].join(" | "),
		},
		description: meta.description,
		openGraph: {
			title: meta.title,
			description: meta.description,
			siteName: meta.title,
			locale,
			type: "website",
		},
		twitter: {
			card: "summary_large_image",
			creator: meta.social.twitter,
			site: meta.social.twitter,
		},
		verification: {
			google: env.NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION,
		},
	};

	return metadata;
}

export default async function LocaleLayout(props: Readonly<LocaleLayoutProps>): Promise<ReactNode> {
	const { children } = props;
	const locale = await getLocale();

	const t = await getTranslations("LocaleLayout");
	const meta = await getMetadata();
	const messages = await getMessages();
	/**
	 * TODO: Passing all messages to the client is fine for most apps. For larger apps, it can make
	 * sense to only pass messages for the error page globally, and pass other required messages via
	 * components props, or via a page-level or layout-level `NextIntlClientProvider`.
	 *
	 * @see https://next-intl.dev/docs/environments/server-client-components#using-internationalization-in-client-components
	 */
	// const clientMessages = pick(messages, ["Error"]);
	const clientMessages = messages;

	return (
		<html
			className={cn(
				fonts.body.variable,
				fonts.heading.variable,
				fonts.code.variable,
				"bg-background-base text-text-strong antialiased",
			)}
			lang={locale}
			/** Suppressing hydration warning because we add `data-ui-color-scheme` before first paint. */
			suppressHydrationWarning={true}
		>
			<body>
				{/* @see https://nextjs.org/docs/app/building-your-application/optimizing/metadata#json-ld */}
				<script
					{...jsonLdScriptProps({
						"@context": "https://schema.org",
						"@type": "WebSite",
						name: meta.title,
						description: meta.description,
					})}
				/>

				<ColorSchemeScript />

				{/**
				 * @see https://react-spectrum.adobe.com/react-aria/ssr.html#optimizing-bundle-size
				 *
				 * TODO: only include translations for components actually used
				 * @see https://react-spectrum.adobe.com/react-aria/ssr.html#advanced-optimization
				 */}
				<LocalizedStringsScript locale={locale} script={getLocalizationScript(locale)} />

				<Providers locale={locale} messages={clientMessages}>
					<AnalyticsScript
						baseUrl={env.NEXT_PUBLIC_MATOMO_BASE_URL}
						id={env.NEXT_PUBLIC_MATOMO_ID}
					/>

					<ToastRegion />

					<SkipLink targetId={id}>{t("skip-to-main-content")}</SkipLink>

					<AppLayout>
						<AppHeader />
						{children}
						<AppFooter />
					</AppLayout>
				</Providers>

				<TailwindIndicator />
			</body>
		</html>
	);
}

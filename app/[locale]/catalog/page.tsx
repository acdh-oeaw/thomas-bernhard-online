import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { NuqsProvider } from "#/app/[locale]/_components/nuqs-adapter.tsx";
import { MainContent } from "#/components/ui/main-content.tsx";
import { getLocalizedMetadata } from "#/lib/i18n/localized-metadata.ts";

import { CatalogView } from "./_components/catalog-view.tsx";

type CatalogPageProps = PageProps<"/[locale]/catalog">;

export async function generateMetadata(
	_props: Readonly<CatalogPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	const t = await getTranslations("CatalogPage");

	return {
		title: t("meta.title"),
		...(await getLocalizedMetadata("/catalog", parent)),
	};
}

export default async function CatalogPage(): Promise<ReactNode> {
	const t = await getTranslations("CatalogPage");

	return (
		<MainContent className="layout-grid content-start">
			<section className="relative layout-subgrid gap-y-8 py-16 xs:py-24">
				<h1 className="font-heading text-heading-2 font-strong text-balance text-text-strong">
					{t("title")}
				</h1>

				<p className="max-w-text text-pretty text-text-weak">{t("intro")}</p>

				<NuqsProvider>
					<CatalogView collectionName="work" />
				</NuqsProvider>
			</section>
		</MainContent>
	);
}

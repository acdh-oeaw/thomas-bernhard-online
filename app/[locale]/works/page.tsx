import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations } from "next-intl/server";
import type { ReactNode } from "react";

import { NuqsProvider } from "#/app/[locale]/_components/nuqs-adapter.tsx";
import { WorkSearch } from "#/app/[locale]/_components/work-search.tsx";
import { MainContent } from "#/components/ui/main-content.tsx";
import { getLocalizedMetadata } from "#/lib/i18n/localized-metadata.ts";

type WorksPageProps = PageProps<"/[locale]/works">;

export async function generateMetadata(
	_props: Readonly<WorksPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return {
		title: "Works",
		...(await getLocalizedMetadata("/works", parent)),
	};
}

export default async function WorksPage(): Promise<ReactNode> {
	const t = await getTranslations("SearchResults");

	return (
		<MainContent className="layout-grid content-start">
			<section className="relative layout-subgrid gap-y-8 py-16 xs:py-24">
				<h1 className="font-heading text-heading-2 font-strong text-balance text-text-strong">
					{t("title")}
				</h1>
				<p className="max-w-text text-pretty text-text-weak">{t("intro")}</p>
				<NuqsProvider>
					<WorkSearch />
				</NuqsProvider>
			</section>
		</MainContent>
	);
}

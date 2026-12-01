import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations } from "next-intl/server";
import { type ReactNode, Suspense } from "react";

import { NuqsProvider } from "#/app/[locale]/_components/nuqs-adapter.tsx";
import { SearchFallback } from "#/app/[locale]/_components/search-fallback.tsx";
import { UnifiedSearch } from "#/app/[locale]/_components/unified-search.tsx";
import { MainContent } from "#/components/ui/main-content.tsx";
import { getLocalizedMetadata } from "#/lib/i18n/alternates.ts";

type SearchPageProps = PageProps<"/[locale]/search">;

export async function generateMetadata(
	_props: Readonly<SearchPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return {
		title: "Search",
		...(await getLocalizedMetadata("/search", parent)),
	};
}

export default async function SearchPage(): Promise<ReactNode> {
	const t = await getTranslations("SearchResults");

	return (
		<MainContent className="layout-grid content-start">
			<section className="relative layout-subgrid gap-y-8 py-16 xs:py-24">
				<h1 className="font-heading text-heading-2 font-strong text-balance text-text-strong">
					{t("universal-search-title")}
				</h1>

				<p className="max-w-text text-pretty text-text-weak">{t("universal-search-intro")}</p>

				<Suspense fallback={<SearchFallback />}>
					<NuqsProvider>
						<UnifiedSearch />
					</NuqsProvider>
				</Suspense>
			</section>
		</MainContent>
	);
}

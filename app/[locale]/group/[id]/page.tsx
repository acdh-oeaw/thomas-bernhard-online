import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { RelatedActivities } from "#/app/[locale]/_components/related-activities.tsx";
import { MainContent } from "#/components/ui/main-content.tsx";
import { getGroup } from "#/lib/data.ts";
import { getAlternates } from "#/lib/i18n/alternates.ts";
import { assertValidLocale } from "#/lib/i18n/assert-valid-locale.ts";

export async function generateMetadata(
	props: Readonly<PageProps<"/[locale]/group/[id]">>,
	_parent: ResolvingMetadata,
): Promise<Metadata> {
	const { id, locale } = await props.params;
	assertValidLocale(locale);
	const group = await getGroup(id);

	return {
		title: group?.name ?? "Group",
		alternates: getAlternates(locale, `/group/${id}`),
	};
}

export default async function GroupPage(
	props: Readonly<PageProps<"/[locale]/group/[id]">>,
): Promise<ReactNode> {
	const { id, locale } = await props.params;
	assertValidLocale(locale);
	setRequestLocale(locale);

	const t = await getTranslations("WorkPage");
	const tField = await getTranslations("Collection.field");
	let group: Awaited<ReturnType<typeof getGroup>> = null;

	try {
		group = await getGroup(id);
	} catch {
		notFound();
	}
	if (group == null) notFound();

	return (
		<MainContent className="layout-grid content-start">
			<article className="relative layout-subgrid gap-y-8 py-16 xs:py-24">
				<header>
					<h1 className="font-heading text-display font-strong text-balance text-text-strong">
						{group.name}
					</h1>
				</header>

				<div className="grid max-w-text gap-y-8 text-small text-text-weak">
					<RelatedActivities events={group.events} performances={group.performances} />

					{group.sameas.length > 0 ? (
						<section>
							<h2 className="mb-4 font-heading text-heading-4 font-strong text-text-strong">
								{tField("sameas")}
							</h2>
							<ul className="list-disc space-y-2 pl-5">
								{group.sameas.map((reference) => {
									return (
										<li key={reference} className="break-all">
											{reference}
										</li>
									);
								})}
							</ul>
						</section>
					) : null}
				</div>

				<details className="mt-4">
					<summary className="interactive w-fit cursor-pointer rounded-2 border border-stroke-weak bg-background-raised px-3 py-2 text-small text-text-strong select-none hover:hover-overlay focus-visible:focus-outline">
						{t("raw-data")}
					</summary>
					<pre className="mt-2 overflow-x-auto rounded-2 border border-stroke-weak bg-background-raised p-4 font-code text-tiny text-text-weak">
						{JSON.stringify(group, null, 2)}
					</pre>
				</details>
			</article>
		</MainContent>
	);
}

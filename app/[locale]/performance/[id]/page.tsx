import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { DateRange } from "#/components/date-range.tsx";
import { WorkBreadcrumb } from "#/components/entity-breadcrumbs.tsx";
import { GroupLink } from "#/components/entity-links/group-link.tsx";
import { TBNavLink } from "#/components/entity-links/tb-nav-link.tsx";
import { WorkLink } from "#/components/entity-links/work-link.tsx";
import { MainContent } from "#/components/ui/main-content.tsx";
import { getPerformance } from "#/lib/data.ts";
import { getAlternates } from "#/lib/i18n/alternates.ts";
import { assertValidLocale } from "#/lib/i18n/assert-valid-locale.ts";

function People(
	props: Readonly<{ values: ReadonlyArray<{ id?: string | null; name?: string | null }> }>,
): ReactNode {
	const { values } = props;

	return values
		.map((value) => {
			if (value.name == null || value.name === "") {
				return null;
			}

			return value.id ? (
				<TBNavLink key={value.id} href={`/person/${value.id}`}>
					{value.name}
				</TBNavLink>
			) : (
				value.name
			);
		})
		.filter(Boolean)
		.reduce<Array<ReactNode>>((result, value) => {
			if (result.length > 0) {
				result.push(", ");
			}
			result.push(value);
			return result;
		}, []);
}

export async function generateMetadata(
	props: Readonly<PageProps<"/[locale]/performance/[id]">>,
	_parent: ResolvingMetadata,
): Promise<Metadata> {
	const { id, locale } = await props.params;
	assertValidLocale(locale);
	const performance = await getPerformance(id);

	return {
		title: performance?.title ?? "Performance",
		alternates: getAlternates(locale, `/performance/${id}`),
	};
}

export default async function PerformancePage(
	props: Readonly<PageProps<"/[locale]/performance/[id]">>,
): Promise<ReactNode> {
	const { id, locale } = await props.params;
	assertValidLocale(locale);
	setRequestLocale(locale);

	const t = await getTranslations("WorkPage");
	const tCard = await getTranslations("ResultCard");
	let performance: Awaited<ReturnType<typeof getPerformance>> = null;

	try {
		performance = await getPerformance(id);
	} catch {
		notFound();
	}
	if (performance == null) notFound();

	return (
		<MainContent className="layout-grid content-start">
			<article className="relative layout-subgrid gap-y-8 py-16 xs:py-24">
				<WorkBreadcrumb items={[{ label: performance.title }]} work={performance.work} />
				<header className="grid max-w-text gap-y-4">
					<h1 className="font-heading text-display font-strong text-balance text-text-strong">
						{performance.title}
					</h1>
				</header>

				<div className="grid max-w-text gap-y-6 text-small text-text-weak">
					{performance.work ? (
						<section>
							<h2 className="mb-2 font-heading text-heading-4 font-strong text-text-strong">
								{tCard("original-work")}
							</h2>
							<p>
								<WorkLink work={performance.work} />
							</p>
						</section>
					) : null}
					<p>
						<DateRange from={performance.date_range_from} to={performance.date_range_to} />
					</p>
					{performance.directors?.length ? (
						<p>
							{tCard("directors")}
							{": "}
							<People values={performance.directors} />
						</p>
					) : null}
					{performance.actors?.length ? (
						<p>
							{tCard("actors")}
							{": "}
							<People values={performance.actors} />
						</p>
					) : null}
					{performance.theaters?.length ? (
						<p>
							{tCard("theaters")}
							{": "}
							{performance.theaters.map((theater, index) => {
								return (
									<span key={theater.id}>
										{index > 0 ? ", " : null}
										<GroupLink group={theater} />
									</span>
								);
							})}
						</p>
					) : null}
				</div>

				<details className="mt-4">
					<summary className="interactive w-fit cursor-pointer rounded-2 border border-stroke-weak bg-background-raised px-3 py-2 text-small text-text-strong select-none hover:hover-overlay focus-visible:focus-outline">
						{t("raw-data")}
					</summary>
					<pre className="mt-2 overflow-x-auto rounded-2 border border-stroke-weak bg-background-raised p-4 font-code text-tiny text-text-weak">
						{JSON.stringify(performance, null, 2)}
					</pre>
				</details>
			</article>
		</MainContent>
	);
}

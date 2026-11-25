import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { SearchResponseHit } from "typesense";

import { HighlightedText } from "#/components/highlighted-text.tsx";
import { type SearchDisplayMode, searchResultRelationLimits } from "#/config/ui.ts";
import type { UniversalSearchDocument } from "#/lib/data.ts";
import { formatDateRange } from "#/lib/formatting/date-range.ts";
import { joinValues } from "#/lib/formatting/display-value.ts";
import { fieldValue } from "#/lib/typesense/field-value.ts";

import { type ResultCardField, resultCardValues, SearchResultCard } from "./search-result-card.tsx";

type Group = Extract<UniversalSearchDocument, { type: "group" }>;
type GroupHit = SearchResponseHit<Group>;

export function GroupResultCard(
	props: Readonly<{ hit: GroupHit; displayMode: SearchDisplayMode }>,
): ReactNode {
	const { hit, displayMode } = props;
	const { document, highlight } = hit;
	const t = useTranslations("ResultCard");
	const locale = useLocale();
	const performances = (document.performances ?? []).map((performance, index) => {
		const date = formatDateRange(performance.date_range_from, performance.date_range_to, locale);
		return joinValues([
			fieldValue(document, highlight, ["performances", index, "title"]),
			date ? ` (${date})` : "",
		]);
	});
	const publications = (document.publications ?? []).map((publication, index) => {
		return fieldValue(document, highlight, ["publications", index, "title"]);
	});
	const events = (document.events ?? []).map((event, index) => {
		const date = formatDateRange(event.date_range_from, event.date_range_to, locale);
		return joinValues([
			fieldValue(document, highlight, ["events", index, "title"]),
			date ? ` (${date})` : "",
		]);
	});
	const cardMetadata: Array<ResultCardField> = [
		{
			label: t("performances"),
			...resultCardValues(performances, 2, document.performances_count),
		},
		{ label: t("events"), ...resultCardValues(events, 2, document.events_count) },
		{
			label: t("publications"),
			...resultCardValues(publications, 2, document.publications_count),
		},
	];
	const listMetadata: Array<ResultCardField> = [
		{
			label: t("performances"),
			...resultCardValues(
				performances,
				searchResultRelationLimits.performances,
				document.performances_count,
			),
		},
		{
			label: t("events"),
			...resultCardValues(events, searchResultRelationLimits.events, document.events_count),
		},
		{
			label: t("publications"),
			...resultCardValues(
				publications,
				searchResultRelationLimits.publications,
				document.publications_count,
			),
		},
	];

	return (
		<SearchResultCard
			displayMode={displayMode}
			entityType="group"
			header={<HighlightedText value={fieldValue(document, highlight, "name")} />}
			href={`/group/${document.id}`}
			image="group"
			metadata={displayMode === "card" ? cardMetadata : listMetadata}
		/>
	);
}

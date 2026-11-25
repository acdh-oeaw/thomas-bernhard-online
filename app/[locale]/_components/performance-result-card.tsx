"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { SearchResponseHit } from "typesense";

import { DateRange } from "#/components/date-range.tsx";
import { HighlightedText } from "#/components/highlighted-text.tsx";
import { type SearchDisplayMode, searchResultRelationLimits } from "#/config/ui.ts";
import type { PerformanceSearchDocument } from "#/lib/data.ts";
import { joinValues } from "#/lib/formatting/display-value.ts";
import { fieldValue } from "#/lib/typesense/field-value.ts";

import { type ResultCardField, resultCardValues, SearchResultCard } from "./search-result-card.tsx";

export function PerformanceResultCard(
	props: Readonly<{
		hit: SearchResponseHit<PerformanceSearchDocument>;
		displayMode: SearchDisplayMode;
	}>,
): ReactNode {
	const { hit, displayMode } = props;
	const { document, highlight } = hit;
	const t = useTranslations("ResultCard");

	const directors = (document.directors ?? []).flatMap((person, index) => {
		return person.name ? [fieldValue(document, highlight, ["directors", index, "name"])] : [];
	});
	const actors = (document.actors ?? []).flatMap((person, index) => {
		return person.name ? [fieldValue(document, highlight, ["actors", index, "name"])] : [];
	});
	const theaters = (document.theaters ?? []).map((theater, index) => {
		return fieldValue(document, highlight, ["theaters", index, "name"]);
	});
	const work = document.work;
	const original = work
		? joinValues([
				fieldValue(document, highlight, "work.title"),
				...(work.year == null ? [] : [" (", fieldValue(document, highlight, "work.year"), ")"]),
			])
		: undefined;
	const metadata: Array<ResultCardField> = [
		{ label: t("original-work"), values: original ? [original] : [] },
		{
			label: t("theaters"),
			...resultCardValues(
				theaters,
				displayMode === "card" ? 2 : searchResultRelationLimits.theaters,
				document.theaters_count,
			),
		},
		{ label: t("directors"), ...resultCardValues(directors, displayMode === "card" ? 2 : 4) },
		{ label: t("actors"), ...resultCardValues(actors, displayMode === "card" ? 2 : 4) },
	];

	return (
		<SearchResultCard
			displayMode={displayMode}
			entityType="performance"
			header={<HighlightedText value={fieldValue(document, highlight, "title")} />}
			href={`/performance/${document.id}`}
			image="performance"
			metadata={metadata}
			subheader={<DateRange from={document.date_range_from} to={document.date_range_to} />}
		/>
	);
}

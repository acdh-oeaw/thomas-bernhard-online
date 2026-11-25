"use client";

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { SearchResponseHit } from "typesense";

import { DateRange } from "#/components/date-range.tsx";
import { HighlightedText } from "#/components/highlighted-text.tsx";
import type { SearchDisplayMode } from "#/config/ui.ts";
import type { EventSearchDocument } from "#/lib/data.ts";
import { joinValues } from "#/lib/formatting/display-value.ts";
import { fieldValue } from "#/lib/typesense/field-value.ts";

import { type ResultCardField, resultCardValues, SearchResultCard } from "./search-result-card.tsx";

export function EventResultCard(
	props: Readonly<{
		hit: SearchResponseHit<EventSearchDocument>;
		displayMode: SearchDisplayMode;
	}>,
): ReactNode {
	const { hit, displayMode } = props;
	const { document, highlight } = hit;
	const t = useTranslations("ResultCard");

	const participants = (document.participant_ids ?? []).flatMap((person, index) => {
		return person.name ? [fieldValue(document, highlight, ["participant_ids", index, "name"])] : [];
	});
	const work = document.work;
	const original = work
		? joinValues([
				fieldValue(document, highlight, "work.title"),
				...(work.year == null ? [] : [" (", fieldValue(document, highlight, "work.year"), ")"]),
			])
		: undefined;
	const relations: Array<ResultCardField> = [
		{ label: t("original-work"), values: original ? [original] : [] },
		{
			label: t("location"),
			values: document.location?.name ? [fieldValue(document, highlight, "location.name")] : [],
		},
	];
	const cardMetadata: Array<ResultCardField> = [
		...relations,
		{
			label: t("participants"),
			...resultCardValues(participants, 2),
		},
	];
	const listMetadata: Array<ResultCardField> = [
		{
			label: t("event-type"),
			values: document.type_of_event ? [fieldValue(document, highlight, "type_of_event")] : [],
		},
		...relations,
		{
			label: t("participants"),
			...resultCardValues(participants, 4),
		},
	];

	return (
		<SearchResultCard
			displayMode={displayMode}
			entityType="event"
			header={<HighlightedText value={fieldValue(document, highlight, "title")} />}
			href={`/event/${document.id}`}
			image="event"
			metadata={displayMode === "card" ? cardMetadata : listMetadata}
			subheader={<DateRange from={document.date_range_from} to={document.date_range_to} />}
			tags={
				document.type_of_event
					? [{ label: t("event-type"), value: fieldValue(document, highlight, "type_of_event") }]
					: []
			}
		/>
	);
}

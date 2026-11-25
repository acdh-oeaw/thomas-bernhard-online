import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { SearchResponseHit } from "typesense";

import { DateRange } from "#/components/date-range.tsx";
import { HighlightedText } from "#/components/highlighted-text.tsx";
import { useLanguageLabel } from "#/components/language-label.tsx";
import { type SearchDisplayMode, searchResultRelationLimits } from "#/config/ui.ts";
import type { PublicationSearchDocument } from "#/lib/data.ts";
import { formattedValue } from "#/lib/formatting/display-value.ts";
import { highlightedTranslationLabel } from "#/lib/formatting/translation-label.ts";
import { fieldValue } from "#/lib/typesense/field-value.ts";

import { type ResultCardField, resultCardValues, SearchResultCard } from "./search-result-card.tsx";

export function PublicationResultCard(
	props: Readonly<{
		hit: SearchResponseHit<PublicationSearchDocument & { type?: "manifestation" }>;
		displayMode: SearchDisplayMode;
	}>,
): ReactNode {
	const { hit, displayMode } = props;
	const { document, highlight } = hit;
	const t = useTranslations("ResultCard");
	const language = useLanguageLabel(document.language, true);
	const languageValue = formattedValue(fieldValue(document, highlight, "language"), language);
	const translations = (document.contained_translations ?? []).map((translation, index) => {
		return highlightedTranslationLabel(translation, highlight.contained_translations?.[index]);
	});

	const cardMetadata: Array<ResultCardField> = [
		{
			label: t("publisher"),
			values: document.publisher?.name ? [fieldValue(document, highlight, "publisher.name")] : [],
		},
		{
			label: t("contains"),
			...resultCardValues(
				translations,
				searchResultRelationLimits.translations,
				document.translations_count,
			),
		},
	];
	const listMetadata: Array<ResultCardField> = [
		{ label: t("language"), values: language ? [languageValue] : [] },
		...cardMetadata,
		{
			label: t("isbn"),
			values: document.isbn == null ? [] : [fieldValue(document, highlight, "isbn")],
		},
		{
			label: t("source"),
			values: document.source ? [fieldValue(document, highlight, "source")] : [],
		},
	];

	return (
		<SearchResultCard
			displayMode={displayMode}
			entityType="manifestation"
			header={<HighlightedText value={fieldValue(document, highlight, "title")} />}
			href={`/publication/${document.id}`}
			image="publication"
			metadata={displayMode === "card" ? cardMetadata : listMetadata}
			subheader={
				<DateRange
					from={document.publication_date_from}
					options={{ year: "numeric" }}
					to={document.publication_date_to}
				/>
			}
			summary={
				document.subtitle ? (
					<HighlightedText value={fieldValue(document, highlight, "subtitle")} />
				) : undefined
			}
			tags={language ? [{ label: t("language"), value: languageValue }] : []}
		/>
	);
}

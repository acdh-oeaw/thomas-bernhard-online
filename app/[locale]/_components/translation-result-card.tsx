import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { SearchResponseHit } from "typesense";

import { HighlightedText } from "#/components/highlighted-text.tsx";
import { useLanguageLabel } from "#/components/language-label.tsx";
import { type SearchDisplayMode, searchResultRelationLimits } from "#/config/ui.ts";
import type { UniversalSearchDocument } from "#/lib/data.ts";
import { formattedValue, joinValues } from "#/lib/formatting/display-value.ts";
import { fieldValue } from "#/lib/typesense/field-value.ts";

import { type ResultCardField, resultCardValues, SearchResultCard } from "./search-result-card.tsx";

type Translation = Extract<UniversalSearchDocument, { type: "translation" }>;

export function TranslationResultCard(
	props: Readonly<{ hit: SearchResponseHit<Translation>; displayMode: SearchDisplayMode }>,
): ReactNode {
	const { hit, displayMode } = props;
	const { document, highlight } = hit;
	const t = useTranslations("ResultCard");
	const language = useLanguageLabel(document.language, true);
	const languageValue = formattedValue(fieldValue(document, highlight, "language"), language);

	const work = document.work;
	const original = work
		? joinValues([
				fieldValue(document, highlight, "work.title"),
				...(work.year == null ? [] : [" (", fieldValue(document, highlight, "work.year"), ")"]),
			])
		: undefined;
	const translators = (document.authors ?? []).map((person, index) => {
		return fieldValue(document, highlight, ["authors", index, "name"]);
	});
	const publications = (document.manifestations ?? []).map((publication, index) => {
		return fieldValue(document, highlight, ["manifestations", index, "title"]);
	});
	const attributes: Array<ResultCardField> = [
		{
			label: t("language"),
			values: language ? [languageValue] : [],
		},
	];
	const cardMetadata: Array<ResultCardField> = [
		{ label: t("original-work"), values: original ? [original] : [] },
		{
			label: t("translators"),
			...resultCardValues(translators, 2, document.authors_count),
		},
	];
	const listMetadata: Array<ResultCardField> = [
		...attributes,
		{ label: t("original-work"), values: original ? [original] : [] },
		{
			label: t("translators"),
			...resultCardValues(translators, searchResultRelationLimits.authors, document.authors_count),
		},
		{
			label: t("published-in"),
			...resultCardValues(
				publications,
				searchResultRelationLimits.manifestations,
				document.manifestations_count,
			),
		},
	];

	return (
		<SearchResultCard
			displayMode={displayMode}
			entityType="translation"
			header={<HighlightedText value={fieldValue(document, highlight, "title")} />}
			href={`/translation/${document.id}`}
			image="translation"
			metadata={displayMode === "card" ? cardMetadata : listMetadata}
			subheader={
				document.year == null ? undefined : (
					<HighlightedText value={fieldValue(document, highlight, "year")} />
				)
			}
			tags={language ? [{ label: t("language"), value: languageValue }] : []}
		/>
	);
}

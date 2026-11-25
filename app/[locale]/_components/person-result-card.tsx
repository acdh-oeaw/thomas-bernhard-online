import { useLocale, useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { SearchResponseHit } from "typesense";

import { HighlightedText } from "#/components/highlighted-text.tsx";
import { type SearchDisplayMode, searchResultRelationLimits } from "#/config/ui.ts";
import type { UniversalSearchDocument } from "#/lib/data.ts";
import { highlightedTranslationLabel } from "#/lib/formatting/translation-label.ts";
import { fieldValue } from "#/lib/typesense/field-value.ts";

import { type ResultCardField, resultCardValues, SearchResultCard } from "./search-result-card.tsx";

type Person = Extract<UniversalSearchDocument, { type: "person" }>;
type PersonHit = SearchResponseHit<Person>;

export function PersonResultCard(
	props: Readonly<{ hit: PersonHit; displayMode: SearchDisplayMode }>,
): ReactNode {
	const { hit, displayMode } = props;
	const { document, highlight } = hit;
	const t = useTranslations("ResultCard");
	const locale = useLocale();
	const languageNames = new Intl.DisplayNames([locale], { type: "language" });
	const translations = (document.translations ?? []).map((translation, index) => {
		return highlightedTranslationLabel(translation, highlight.translations?.[index]);
	});
	const languages = [
		...new Set(
			(document.translations ?? []).map(({ language }) => {
				return language;
			}),
		),
	]
		.map((code) => {
			try {
				return languageNames.of(code) ?? code;
			} catch {
				return code;
			}
		})
		.sort((a, b) => {
			return a.localeCompare(b, locale);
		});
	const languageField: ResultCardField = {
		label: t("languages"),
		values: languages,
	};
	const cardMetadata: Array<ResultCardField> = [
		{
			label: t("translator-of"),
			...resultCardValues(translations, 2, document.translations_count),
		},
	];
	const listMetadata: Array<ResultCardField> = [
		languageField,
		{
			label: t("translator-of"),
			...resultCardValues(
				translations,
				searchResultRelationLimits.translations,
				document.translations_count,
			),
		},
	];

	return (
		<SearchResultCard
			displayMode={displayMode}
			entityType="person"
			header={<HighlightedText value={fieldValue(document, highlight, "name")} />}
			href={`/person/${document.id}`}
			image="person"
			metadata={displayMode === "card" ? cardMetadata : listMetadata}
			tags={languages.map((language) => {
				return { label: t("language"), value: language };
			})}
		/>
	);
}

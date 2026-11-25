import type { SearchResponseHighlight } from "typesense/lib/Typesense/Documents";

import type { Translation, Work } from "#/lib/data.ts";
import { type DisplayValue, joinValues } from "#/lib/formatting/display-value.ts";
import { fieldValue } from "#/lib/typesense/field-value.ts";

type TranslationReference = Pick<Translation, "title"> & { work?: Pick<Work, "title"> | null };

/** A translation reference includes the original work's title when available. */
export function translationLabel(translation: TranslationReference): string {
	const { title, work } = translation;
	if (work == null) return title;
	return `${title} [${work.title}]`;
}

/** Keep matches on each title when composing a translation reference. */
export function highlightedTranslationLabel(
	translation: TranslationReference,
	highlights: SearchResponseHighlight<TranslationReference> | undefined,
): DisplayValue {
	const title = fieldValue(translation, highlights, "title");
	return translation.work == null
		? title
		: joinValues([title, " [", fieldValue(translation, highlights, "work.title"), "]"]);
}

/** Search-independent text with optional highlight markup or individually formatted parts. */
export interface DisplayValue {
	text: string;
	highlight?: string;
	parts?: ReadonlyArray<Value>;
}

export type Value = string | DisplayValue;

export function valueText(value: Value): string {
	return typeof value === "string" ? value : value.text;
}

export function joinValues(parts: ReadonlyArray<Value>): DisplayValue {
	return { text: parts.map(valueText).join(""), parts };
}

export function keyedValues(values: ReadonlyArray<Value>): Array<{ value: Value; key: string }> {
	const occurrences = new Map<string, number>();
	return values.map((value) => {
		const text = valueText(value);
		const occurrence = occurrences.get(text) ?? 0;
		occurrences.set(text, occurrence + 1);
		return { value, key: JSON.stringify([text, occurrence]) };
	});
}

interface HighlightSegment {
	text: string;
	marked: boolean;
}

function decodeEntities(text: string): string {
	const named: Record<string, string> = {
		amp: "&",
		lt: "<",
		gt: ">",
		quot: '"',
		apos: "'",
		nbsp: "\u00a0",
	};
	return text.replace(
		/&(#x[\da-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,
		(entity: string, code: string) => {
			if (!code.startsWith("#")) return named[code.toLowerCase()] ?? entity;
			const point =
				code[1]?.toLowerCase() === "x"
					? Number.parseInt(code.slice(2), 16)
					: Number.parseInt(code.slice(1), 10);
			return point >= 0 && point <= 0x10ffff ? String.fromCodePoint(point) : entity;
		},
	);
}

/** Recognize only <mark> delimiters; all content remains text, never executable HTML. */
export function highlightSegments(
	markup: string,
	expectedText?: string,
): ReadonlyArray<HighlightSegment> {
	const segments: Array<HighlightSegment> = [];
	let offset = 0;
	for (const match of markup.matchAll(/<mark>([\s\S]*?)<\/mark>/g)) {
		const start = match.index;
		if (start > offset) segments.push({ text: markup.slice(offset, start), marked: false });
		if (match[1]) segments.push({ text: match[1], marked: true });
		offset = start + match[0].length;
	}
	if (offset < markup.length) segments.push({ text: markup.slice(offset), marked: false });
	if (
		expectedText != null &&
		segments
			.map((part) => {
				return part.text;
			})
			.join("") === expectedText
	)
		return segments;
	const decoded = segments.map((part) => {
		return { ...part, text: decodeEntities(part.text) };
	});
	if (
		expectedText == null ||
		decoded
			.map((part) => {
				return part.text;
			})
			.join("") === expectedText
	)
		return decoded;
	// A partial snippet or mismatched field must never truncate or replace the displayed value.
	return [{ text: expectedText, marked: false }];
}

/** A localized label represents the whole source field, so retain an actual field match on it. */
export function formattedValue(value: DisplayValue, text: string): DisplayValue {
	if (value.text === text) return value;
	const matched =
		value.highlight != null &&
		highlightSegments(value.highlight, value.text).some((part) => {
			return part.marked;
		});
	return { text, highlight: matched ? `<mark>${text}</mark>` : undefined };
}

import { Fragment, type ReactNode } from "react";

import { highlightSegments, keyedValues, type Value } from "#/lib/formatting/display-value.ts";

export function HighlightedText(props: Readonly<{ value: Value }>): ReactNode {
	const { value } = props;
	if (typeof value === "string") return value;
	if (value.parts != null) {
		return keyedValues(value.parts).map(({ value, key }) => {
			return <HighlightedText key={key} value={value} />;
		});
	}
	if (value.highlight == null) return value.text;
	let offset = 0;
	return highlightSegments(value.highlight, value.text).map(({ text, marked }) => {
		const key = `${String(offset)}:${marked ? "mark" : "text"}`;
		offset += text.length;
		return marked ? (
			<mark
				key={key}
				className="bg-fill-brand-strong font-strong text-text-inverse-strong no-underline"
			>
				{text}
			</mark>
		) : (
			<Fragment key={key}>{text}</Fragment>
		);
	});
}

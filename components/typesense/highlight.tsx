import type { ReactNode } from "react";

import { HighlightedText } from "#/components/highlighted-text.tsx";
import { highlightSegments } from "#/lib/formatting/display-value.ts";

interface HighlightedSnippetProps {
	snippet: string;
}

/** Render Typesense's <mark> delimiters as React elements, keeping all other content as text. */
export function HighlightedSnippet(props: Readonly<HighlightedSnippetProps>): ReactNode {
	const { snippet } = props;
	const text = highlightSegments(snippet)
		.map((part) => {
			return part.text;
		})
		.join("");
	return <HighlightedText value={{ text, highlight: snippet }} />;
}

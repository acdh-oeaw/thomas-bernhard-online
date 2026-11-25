import type { SearchResponseHighlight } from "typesense/lib/Typesense/Documents";

import type { DisplayValue } from "#/lib/formatting/display-value.ts";

type Scalar = string | number | boolean;

/** Scalar field paths, including array indices, checked against the queried document shape. */
export type FieldPath<T> =
	T extends ReadonlyArray<infer Item>
		? NonNullable<Item> extends Scalar
			? `${number}`
			: `${number}.${FieldPath<NonNullable<Item>>}`
		: T extends object
			? {
					[Key in keyof T & string]: NonNullable<T[Key]> extends Scalar
						? Key
						: `${Key}.${FieldPath<NonNullable<T[Key]>>}`;
				}[keyof T & string]
			: never;

type FieldSegments<T> =
	T extends ReadonlyArray<infer Item>
		? NonNullable<Item> extends Scalar
			? readonly [number]
			: readonly [number, ...FieldSegments<NonNullable<Item>>]
		: T extends object
			? {
					[Key in keyof T & string]: NonNullable<T[Key]> extends Scalar
						? readonly [Key]
						: readonly [Key, ...FieldSegments<NonNullable<T[Key]>>];
				}[keyof T & string]
			: never;

function readPath(source: unknown, path: string): unknown {
	if (source == null || typeof source !== "object") return undefined;
	const record = source as Record<string, unknown>;
	if (Object.hasOwn(record, path)) return record[path];
	const dot = path.indexOf(".");
	if (dot < 0) return undefined;
	const head = path.slice(0, dot);
	return Object.hasOwn(record, head) ? readPath(record[head], path.slice(dot + 1)) : undefined;
}

/** Pair a source field with its matching Typesense highlight before filtering or composing values. */
export function fieldValue<T extends object>(
	document: T,
	highlights: SearchResponseHighlight<T> | undefined,
	path: FieldPath<T> | FieldSegments<T>,
): DisplayValue {
	const key = typeof path === "string" ? path : path.map(String).join(".");
	const source = readPath(document, key);
	const text =
		typeof source === "string" || typeof source === "number" || typeof source === "boolean"
			? String(source)
			: "";
	const highlight = readPath(highlights, key);
	if (highlight == null || typeof highlight !== "object") return { text };
	const record = highlight as Record<string, unknown>;
	const markup = typeof record.value === "string" ? record.value : record.snippet;
	return { text, highlight: typeof markup === "string" ? markup : undefined };
}

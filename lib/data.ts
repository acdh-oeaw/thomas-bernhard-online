import type {
	SearchOptions,
	SearchResponse,
	SearchResponseHit,
	SearchResponseRequestParams,
} from "typesense";

import { searchResultRelationLimits } from "#/config/ui.ts";
import { physicalCollectionName } from "#/lib/typesense/collection-name.ts";
import { collections } from "#/lib/typesense/collections.ts";
import { createTypesenseClient } from "#/lib/typesense/create-typesense-client.ts";
import type { DocumentFromSchema } from "#/lib/typesense/schema.ts";
import {
	type CollectionName,
	type CollectionSearchParams,
	searchCollection,
	searchCollectionsUnchecked,
	searchCollectionUnchecked,
} from "#/lib/typesense/search.ts";

/**
 * The app's data access layer: one function per _shape of data a view needs_. Each one is
 * `searchCollection` plus the `include_fields` / `filter_by` join clauses that shape requires — the
 * response is passed through untouched, so what a caller gets is a plain typesense `SearchResponse`
 * whose documents carry the joined documents this query asked for.
 *
 * These are plain async functions rather than hooks, so they can be called from server components
 * (`app/[locale]/work/[id]/page.tsx`) and from client code alike; the client-side concerns —
 * loading / error state, aborting superseded requests, retry — stay in `useCollectionSearch`, which
 * can drive any of these by passing its `AbortSignal` through `options`. A hook can wrap a fetch
 * function; the reverse does not work.
 *
 * Two consequences of returning the response as it comes, both deliberate:
 *
 * - A joined key is OPTIONAL, and absent rather than empty when nothing matched. Callers read it as
 *   `document.translation ?? []`.
 * - A joined key is named after the collection it came from, not after the field pointing at it, so a
 *   translation's `translator_ids` resolve under `authors` (see `getTranslation`).
 */

/* -------------------------------------------------------------------------------------------------
 * document types
 * ---------------------------------------------------------------------------------------------- */

/** A collection's document exactly as indexed — no joined documents attached. */
type DocumentOf<K extends CollectionName> = DocumentFromSchema<
	(typeof collections)[K]["collection"]
>;

export type Work = DocumentOf<"work">;
export type Person = DocumentOf<"person">;
export type Group = DocumentOf<"group">;
export type Translation = DocumentOf<"translation">;
export type Performance = DocumentOf<"performance">;
export type Event = DocumentOf<"event">;
export type Manifestation = DocumentOf<"publication">;

/** UI entity names remain stable across API collection renames. */
export const itemCollections = {
	work: "work",
	translation: "translation",
	manifestation: "publication",
	performance: "performance",
	event: "event",
	person: "person",
	group: "group",
} as const satisfies Record<string, CollectionName>;
export type ItemType = keyof typeof itemCollections;

interface ItemDocuments {
	work: WorkSearchDocument;
	translation: TranslationSearchDocument;
	person: PersonSearchDocument;
	manifestation: PublicationSearchDocument;
	performance: PerformanceSearchDocument;
	event: EventSearchDocument;
	group: GroupSearchDocument;
}

/** The union query adds its own discriminator from Typesense's collection metadata. */
export type UniversalSearchDocument = {
	[K in ItemType]: Omit<ItemDocuments[K], "type"> & { type: K };
}[ItemType];
export type UniversalSearchHit = {
	[K in ItemType]: SearchResponseHit<Extract<UniversalSearchDocument, { type: K }>>;
}[ItemType];

export interface UniversalSearchResponse {
	readonly hits: ReadonlyArray<UniversalSearchHit>;
	readonly found: number;
	readonly page: number;
	readonly request_params: { readonly per_page?: number };
}

/**
 * Adds the exact join projection a data-access function requests to its base document.
 *
 * The two relation parameters are deliberately separate. A forward join follows a `reference` on
 * the searched document; a reverse join is driven by `filter_by` and must use `strategy:nest_array`
 * when it is represented as an array. Callers write the concrete response shape, rather than asking
 * the generic Typesense client to infer it from an arbitrary `include_fields` string.
 */
export type DocumentWithJoins<
	Document,
	ForwardJoins extends object = object,
	ReverseJoins extends object = object,
> = Document & Partial<ForwardJoins> & Partial<ReverseJoins>;

interface JoinSpec<Document> {
	readonly clause: string;
	readonly document?: Document;
}

type JoinedDocument<Join extends JoinSpec<unknown>> =
	Join extends JoinSpec<infer Document> ? Document : never;

const translatorFields = ["id", "name"] as const;
type Translator = JoinedDocument<JoinSpec<Pick<Person, (typeof translatorFields)[number]>>>;

/** The explicitly requested relation projection returned by `getWorksWithRelations`. */
export type WorkWithRelations = DocumentWithJoins<
	Work,
	object,
	{
		translations: Array<DocumentWithJoins<Translation, { translators: Array<Translator> }>>;
		performances: Array<DocumentWithJoins<Performance, { theaters: Array<Group> }>>;
		events: Array<EventWithRelations>;
	}
>;

/** Poster labels are used on detail pages; posters are not a searchable UI entity. */
export interface RelatedPoster {
	id: string;
	performance_id?: string | null;
	title: string;
	year?: number | null;
	country?: string | null;
	sameas: Array<string>;
}

export type WorkDetail = WorkWithRelations & { posters?: Array<RelatedPoster> };

/** The explicitly requested relation projection returned by `getTranslation`. */
export type TranslationWithRelations = DocumentWithJoins<
	Translation,
	{
		work: Work;
		authors: Array<Person>;
	},
	{ manifestations: Array<Manifestation> }
>;

/** Publications with the translations referenced by their `translations` field. */
export type ManifestationWithRelations = DocumentWithJoins<
	Manifestation & {
		// Typesense nests joins of object reference fields inside their source object.
		publisher?: (NonNullable<Manifestation["publisher"]> & { publisher_group?: Group }) | null;
	},
	{
		contained_translations: Array<
			DocumentWithJoins<
				Translation,
				{ work: Pick<Work, "id" | "title">; authors: Array<Pick<Person, "id" | "name">> }
			>
		>;
	}
>;

/**
 * Union-search projections contain display labels; work summaries also need venue IDs for distinct
 * counts.
 */
type WorkLabel = Pick<Work, "title" | "year">;
type TranslationLabel = DocumentWithJoins<
	Pick<Translation, "title">,
	{ work: Pick<Work, "title"> }
>;

export type WorkSearchDocument = DocumentWithJoins<
	Work,
	object,
	{
		translations: Array<Pick<Translation, "language">>;
		translations_count: number;
		performances: Array<Pick<Performance, "theater_ids">>;
		performances_count: number;
		events: Array<Pick<Event, "location_id">>;
		events_count: number;
	}
>;

export type TranslationSearchDocument = DocumentWithJoins<
	Translation,
	{ work: WorkLabel; authors: Array<Pick<Person, "name">>; authors_count: number },
	{ manifestations: Array<Pick<Manifestation, "title">>; manifestations_count: number }
>;

export type PersonSearchDocument = DocumentWithJoins<
	Person,
	object,
	{
		translations: Array<TranslationLabel & Pick<Translation, "language">>;
		translations_count: number;
	}
>;

export type GroupSearchDocument = DocumentWithJoins<
	Group,
	object,
	{
		performances: Array<Pick<Performance, "title" | "date_range_from" | "date_range_to">>;
		performances_count: number;
		events: Array<Pick<Event, "title" | "date_range_from" | "date_range_to">>;
		events_count: number;
		publications: Array<Pick<Manifestation, "title">>;
		publications_count: number;
	}
>;

export type PerformanceSearchDocument = DocumentWithJoins<
	Performance,
	{ work: WorkLabel; theaters: Array<Pick<Group, "name">>; theaters_count: number }
>;

export type EventSearchDocument = DocumentWithJoins<
	Event,
	{ work: WorkLabel; location: Pick<Group, "name"> }
>;

/** Publication cards need translation titles and their original work's title. */
export type PublicationSearchDocument = DocumentWithJoins<
	Manifestation,
	{ contained_translations: Array<TranslationLabel>; translations_count: number }
>;

/** The explicitly requested relation projection returned by `getperformance`. */
export type PerformanceWithRelations = DocumentWithJoins<
	Performance,
	{
		work: Work;
		theaters: Array<Group>;
		posters: Array<RelatedPoster>;
		director_people: Array<Person>;
		actor_people: Array<Person>;
	}
>;

export type EventWithRelations = DocumentWithJoins<
	Event,
	{ work: Work; location: Group; participants: Array<Person> }
>;

export type PersonWithRelations = DocumentWithJoins<
	Person,
	object,
	{
		translations: Array<DocumentWithJoins<Translation, { work: Work }>>;
		directed_performances: Array<PerformanceWithRelations>;
		acted_performances: Array<PerformanceWithRelations>;
		events: Array<EventWithRelations>;
	}
>;

export type GroupWithRelations = DocumentWithJoins<
	Group,
	object,
	{
		performances: Array<PerformanceWithRelations>;
		events: Array<EventWithRelations>;
		publications: Array<Manifestation>;
	}
>;

/* -------------------------------------------------------------------------------------------------
 * join clauses
 * ---------------------------------------------------------------------------------------------- */

/**
 * A `$collection(...)` join clause for `include_fields`. Typesense resolves it against the
 * _physical_ collection name, so the deployment prefix goes back in here; the `as <registry name>`
 * alias then keys the joined documents by the unprefixed name — the key named in this module's
 * concrete relation types.
 */
interface JoinOptions {
	alias?: string;
	strategy?: "nest_array";
	sortBy?: string;
	limit?: number;
	relatedDocsCount?: string;
}

function defineJoin<
	K extends CollectionName,
	const Fields extends ReadonlyArray<keyof DocumentOf<K>>,
>(name: K, fields: Fields, options?: JoinOptions): JoinSpec<Pick<DocumentOf<K>, Fields[number]>>;
function defineJoin<K extends CollectionName>(
	name: K,
	fields: string,
	options?: JoinOptions,
): JoinSpec<DocumentOf<K>>;
function defineJoin(
	name: CollectionName,
	fields: string | ReadonlyArray<string>,
	options?: JoinOptions,
): JoinSpec<unknown> {
	const fieldList = typeof fields === "string" ? fields : fields.join(",");
	const strategySuffix = options?.strategy == null ? "" : `,strategy:${options.strategy}`;
	const sortSuffix = options?.sortBy == null ? "" : `,sort_by:${options.sortBy}`;
	const limitSuffix = options?.limit == null ? "" : `,limit:${String(options.limit)}`;
	const countSuffix =
		options?.relatedDocsCount == null ? "" : `,related_docs_count:${options.relatedDocsCount}`;
	return {
		clause: `$${physicalCollectionName(name)}(${fieldList}${strategySuffix}${sortSuffix}${limitSuffix}${countSuffix}) as ${options?.alias ?? name}`,
	};
}

/** A `filter_by` join clause. No alias: `filter_by` only selects documents, it names no output key. */
function joinFilterClause(name: CollectionName, filter: string): string {
	return `$${physicalCollectionName(name)}(${filter})`;
}

/**
 * A reverse join — one where the _other_ collection holds the reference — is not materialised by
 * `include_fields` alone: without a matching clause in `filter_by`, typesense returns the documents
 * with nothing joined and no error. OR-ing each clause with `id:*` makes it a LEFT join, so a work
 * with no translation (or no performance) is still returned.
 */
function leftJoinFilter(names: ReadonlyArray<CollectionName>): string {
	return names
		.map((name) => {
			return `(${joinFilterClause(name, "id:*")} || id:*)`;
		})
		.join(" && ");
}

/**
 * Combines a caller's `filter_by` with the join clauses a wrapper requires. Both are parenthesised,
 * so a caller's OR-expression cannot swallow the join clauses.
 */
function withJoinFilter(filterBy: string | undefined, joinFilter: string): string {
	return filterBy == null || filterBy === "" ? joinFilter : `(${filterBy}) && (${joinFilter})`;
}

/** Quotes a Typesense string literal before embedding it in a `filter_by` expression. */
function filterString(value: string): string {
	return `\`${value.replaceAll("\\", "\\\\").replaceAll("`", "\\`")}\``;
}

/**
 * `strategy:nest_array` keeps a joined value an array whether one or several documents match —
 * typesense's default `nest` returns a bare object for a single match, a shape no static type can
 * pin down. Used for every one-to-many join below.
 */
const nestArray = "*,strategy:nest_array";

/* -------------------------------------------------------------------------------------------------
 * search params
 * ---------------------------------------------------------------------------------------------- */

/**
 * The search params a caller may pass. `include_fields` is owned by the wrapper — it is what
 * selects the joins, and overriding it would break the guarantees the return type makes.
 * `filter_by` stays open and is merged with any join filter (see `withJoinFilter`).
 */
export type DataSearchParams<K extends CollectionName> = Omit<
	CollectionSearchParams<K>,
	"include_fields" | "exclude_fields"
>;

export type WorkSearchParams = DataSearchParams<"work">;
export type TranslationSearchParams = DataSearchParams<"translation">;
export type PerformanceSearchParams = DataSearchParams<"performance">;
export type EventSearchParams = DataSearchParams<"event">;
export type GroupSearchParams = DataSearchParams<"group">;

/** The search parameters shared by the universal-search collections. */
export interface ItemSearchParams {
	q?: string;
	types?: ReadonlyArray<ItemType>;
	workFilterBy?: string;
	translationFilterBy?: string;
	page?: number;
	perPage?: number;
	sortBy?: string | ReadonlyArray<string>;
}

/* -------------------------------------------------------------------------------------------------
 * queries
 * ---------------------------------------------------------------------------------------------- */

/**
 * Works, with no joins resolved. This is the query the search and catalog views run — the cheapest
 * one, and the only one whose document type carries no joined keys at all, so a component handed a
 * `Work` cannot read a relation that was never fetched.
 */
export function getWorks(
	params: WorkSearchParams,
	options?: SearchOptions,
): Promise<SearchResponse<Work>> {
	return searchCollection("work", params, options);
}

const detailPosterJoin = `$${physicalCollectionName("poster")}(id,title,year,country,sameas,strategy:nest_array) as posters`;
const posterLeftJoinFilter = `($${physicalCollectionName("poster")}(id:*) || id:*)`;

const detailPerformanceJoin = defineJoin(
	"performance",
	`*,${defineJoin("group", "*", { alias: "theaters", strategy: "nest_array" }).clause}`,
	{ alias: "performances", strategy: "nest_array" },
).clause;
const detailEventJoin = defineJoin(
	"event",
	`*,${defineJoin("group", "*", { alias: "location" }).clause}`,
	{ alias: "events", strategy: "nest_array" },
).clause;
const translationIncludeFields = [
	defineJoin("work", "*", { alias: "work" }).clause,
	defineJoin("person", nestArray, { alias: "authors" }).clause,
	defineJoin("publication", nestArray, { alias: "manifestations" }).clause,
].join(",");

const translationJoinFilter = leftJoinFilter(["publication", "work"]);

const publicationWorkJoin = defineJoin("work", ["id", "title"]).clause;
const publicationTranslatorJoin = defineJoin("person", ["id", "name"], {
	alias: "authors",
	strategy: "nest_array",
}).clause;

const searchWorkLabelJoin = defineJoin("work", ["title", "year"]).clause;
// The deployed backend requires joined sorting for limits to apply; use stable label order.
const searchTranslationLabels = (
	alias: "translations" | "contained_translations" = "translations",
) => {
	return defineJoin(
		"translation",
		`${alias === "translations" ? "title,language" : "title"},${defineJoin("work", ["title"]).clause}`,
		{
			alias,
			strategy: "nest_array",
			sortBy: "title:asc",
			limit: searchResultRelationLimits.translations,
			relatedDocsCount: "translations_count",
		},
	).clause;
};
const searchWorkIncludeFields = [
	// Keep these scalar/reference-only joins complete so distinct language and venue totals are exact.
	defineJoin("translation", ["language"], {
		alias: "translations",
		strategy: "nest_array",
		relatedDocsCount: "translations_count",
	}).clause,
	defineJoin("performance", ["theater_ids"], {
		alias: "performances",
		strategy: "nest_array",
		relatedDocsCount: "performances_count",
	}).clause,
	defineJoin("event", ["location_id"], {
		alias: "events",
		strategy: "nest_array",
		relatedDocsCount: "events_count",
	}).clause,
].join(",");
const searchTranslationIncludeFields = [
	searchWorkLabelJoin,
	defineJoin("person", ["name"], {
		alias: "authors",
		strategy: "nest_array",
		sortBy: "name:asc",
		limit: searchResultRelationLimits.authors,
		relatedDocsCount: "authors_count",
	}).clause,
	defineJoin("publication", ["title"], {
		alias: "manifestations",
		strategy: "nest_array",
		sortBy: "title:asc",
		limit: searchResultRelationLimits.manifestations,
		relatedDocsCount: "manifestations_count",
	}).clause,
].join(",");
const searchGroupIncludeFields = [
	defineJoin("performance", ["title", "date_range_from", "date_range_to"], {
		alias: "performances",
		strategy: "nest_array",
		sortBy: "title:asc",
		limit: searchResultRelationLimits.performances,
		relatedDocsCount: "performances_count",
	}).clause,
	defineJoin("event", ["title", "date_range_from", "date_range_to"], {
		alias: "events",
		strategy: "nest_array",
		sortBy: "title:asc",
		limit: searchResultRelationLimits.events,
		relatedDocsCount: "events_count",
	}).clause,
	defineJoin("publication", ["title"], {
		alias: "publications",
		strategy: "nest_array",
		sortBy: "title:asc",
		limit: searchResultRelationLimits.publications,
		relatedDocsCount: "publications_count",
	}).clause,
].join(",");
const searchPerformanceIncludeFields = [
	searchWorkLabelJoin,
	defineJoin("group", ["name"], {
		alias: "theaters",
		strategy: "nest_array",
		sortBy: "name:asc",
		limit: searchResultRelationLimits.theaters,
		relatedDocsCount: "theaters_count",
	}).clause,
].join(",");
const searchEventIncludeFields = [
	searchWorkLabelJoin,
	defineJoin("group", ["name"], { alias: "location" }).clause,
].join(",");

/** Builds the same collection queries for both results and facet counts. */
function getItemSearches(params: ItemSearchParams) {
	const selectedTypes = new Set(
		params.types == null || params.types.length === 0
			? ["work", "person", "group", "translation", "manifestation", "performance", "event"]
			: params.types,
	);
	const workSearch = {
		collection: "work" as const,
		q: params.q,
		query_by: ["title", "sameas", "category"],
		highlight_full_fields: ["title", "category"],
		include_fields: searchWorkIncludeFields,
		filter_by: withJoinFilter(
			params.workFilterBy,
			leftJoinFilter(["translation", "performance", "event"]),
		),
	};
	const translationSearch = {
		collection: "translation" as const,
		q: params.q,
		query_by: ["title", "sameas", "language", "type"],
		highlight_full_fields: ["title", "language"],
		include_fields: searchTranslationIncludeFields,
		// Keep the work left join explicit alongside reverse publications for stable pagination.
		filter_by: withJoinFilter(params.translationFilterBy, leftJoinFilter(["publication", "work"])),
	};
	const manifestationSearch = {
		collection: "publication" as const,
		q: params.q,
		include_fields: searchTranslationLabels("contained_translations"),
		query_by: [
			"title",
			"subtitle",
			"other_title_information",
			"language",
			"sameas",
			"publisher.name",
			"tbit_shelfmark",
		],
		highlight_full_fields: [
			"title",
			"subtitle",
			"other_title_information",
			"language",
			"publisher.name",
		],
	};
	const performanceSearch = {
		collection: "performance" as const,
		q: params.q,
		query_by: ["title", "sameas", "type", "date_range", "directors.name", "actors.name"],
		highlight_full_fields: ["title", "directors.name", "actors.name"],
		include_fields: searchPerformanceIncludeFields,
	};
	const eventSearch = {
		collection: "event" as const,
		q: params.q,
		query_by: ["title", "sameas", "type_of_event", "date_range", "participant_ids.name"],
		highlight_full_fields: ["title", "type_of_event", "participant_ids.name"],
		include_fields: searchEventIncludeFields,
	};
	const personSearch = {
		collection: "person" as const,
		q: params.q,
		query_by: ["name", "sameas"],
		highlight_full_fields: ["name"],
		include_fields: searchTranslationLabels(),
		filter_by: leftJoinFilter(["translation"]),
	};

	const groupSearch = {
		collection: "group" as const,
		q: params.q,
		query_by: ["name", "sameas"],
		highlight_full_fields: ["name"],
		include_fields: searchGroupIncludeFields,
		filter_by: leftJoinFilter(["performance", "event", "publication"]),
	};

	const searches = [
		["work", workSearch],
		["translation", translationSearch],
		["person", personSearch],
		["group", groupSearch],
		["manifestation", manifestationSearch],
		["performance", performanceSearch],
		["event", eventSearch],
	] as const;
	return searches
		.filter(([type]) => {
			return selectedTypes.has(type);
		})
		.map(([, search]) => {
			return search;
		});
}

/**
 * Searches works, persons, groups, translations, publications, performances, and events as one
 * combined result set.
 */
export async function getItems(
	params: ItemSearchParams,
	options?: SearchOptions,
): Promise<UniversalSearchResponse> {
	const selectedTypes = new Set(
		params.types == null || params.types.length === 0
			? ["work", "person", "group", "translation", "manifestation", "performance", "event"]
			: params.types,
	);
	const commonParams = {
		...(params.page != null ? { page: params.page } : {}),
		...(params.perPage != null ? { per_page: params.perPage } : {}),
		...(params.sortBy != null
			? { sort_by: typeof params.sortBy === "string" ? params.sortBy : [...params.sortBy] }
			: {}),
	};
	const selectedSearches = getItemSearches(params);

	if (selectedTypes.size === 0) {
		return {
			hits: [],
			found: 0,
			page: params.page ?? 1,
			request_params: params.perPage == null ? {} : { per_page: params.perPage },
		};
	}

	const response = await searchCollectionsUnchecked(selectedSearches, commonParams, options);
	// Typesense can return an error body with HTTP 200 for a rejected union search.
	if ("error" in response && typeof response.error === "string") {
		throw new Error(response.error);
	}
	const unionRequestParams = response.union_request_params as
		| ReadonlyArray<SearchResponseRequestParams>
		| undefined;

	return {
		// Union metadata identifies records even when their indexed document has no type.
		hits: (response.hits ?? []).map((hit) => {
			const metadata = hit as typeof hit & { collection?: string; search_index?: number };
			const origin =
				selectedSearches.find((search) => {
					return physicalCollectionName(search.collection) === metadata.collection;
				}) ?? (metadata.search_index == null ? undefined : selectedSearches[metadata.search_index]);
			return origin == null
				? hit
				: {
						...hit,
						document: {
							...hit.document,
							type: Object.entries(itemCollections).find(([, collection]) => {
								return collection === origin.collection;
							})![0],
						},
					};
		}) as unknown as ReadonlyArray<UniversalSearchHit>,
		found: response.found,
		page: response.page,
		request_params:
			unionRequestParams?.[0] ?? (params.perPage != null ? { per_page: params.perPage } : {}),
	};
}

/** Counts only facets supported by the selected result collections, using their exact queries. */
export async function getItemFacetCounts(
	params: ItemSearchParams,
	fields: ReadonlyArray<{ name: string; query: string }>,
	options?: SearchOptions,
): Promise<Record<string, Array<{ value: string; count: number }>>> {
	const totals = new Map(
		fields.map((field) => {
			return [field.name, new Map<string, number>()];
		}),
	);
	const responses = await Promise.all(
		getItemSearches(params).map(async (search) => {
			const supported = fields.filter((field) => {
				return (
					collections[search.collection].facetableFieldNames as ReadonlyArray<string>
				).includes(field.name);
			});
			if (supported.length === 0) return null;
			// Facet queries use the same q, query_by, and filter_by as the corresponding union branch.
			const {
				collection,
				include_fields: _includeFields,
				highlight_full_fields: _highlightFields,
				...query
			} = search;
			return searchCollectionUnchecked(
				collection,
				{
					...query,
					q: params.q === "" ? "*" : (params.q ?? "*"),
					facet_by: supported.map((field) => {
						return field.query;
					}),
					per_page: 0,
				},
				options,
			);
		}),
	);
	for (const response of responses) {
		for (const facet of response?.facet_counts ?? []) {
			const field = fields.find((field) => {
				return field.name === facet.field_name || field.query === facet.field_name;
			});
			if (field == null) continue;
			const counts = totals.get(field.name)!;
			for (const count of facet.counts) {
				counts.set(count.value, (counts.get(count.value) ?? 0) + count.count);
			}
		}
	}
	return Object.fromEntries(
		[...totals].map(([field, counts]) => {
			return [
				field,
				[...counts]
					.map(([value, count]) => {
						return { value, count };
					})
					.sort((a, b) => {
						return b.count - a.count || a.value.localeCompare(b.value);
					}),
			];
		}),
	);
}

/** Returns one work without joins, or `null` when its Typesense document id does not exist. */
export async function getWork(id: string, options?: SearchOptions): Promise<Work | null> {
	const response = await getWorks({ filter_by: `id:=${filterString(id)}`, per_page: 1 }, options);

	return response.hits?.[0]?.document ?? null;
}

const workRelationIncludeFields = [
	defineJoin(
		"translation",
		`*,${
			defineJoin("person", translatorFields, {
				alias: "translators",
				strategy: "nest_array",
			}).clause
		},sort_by:year:asc,strategy:nest_array`,
		{ alias: "translations" },
	).clause,
	detailPerformanceJoin,
	detailEventJoin,
].join(",");

/** Works with their translations and performances resolved through reverse joins. */
export function getWorksWithRelations(
	params: WorkSearchParams,
	options?: SearchOptions,
): Promise<SearchResponse<WorkWithRelations>> {
	return searchCollection<"work", WorkWithRelations>(
		"work",
		{
			...params,
			filter_by: withJoinFilter(
				params.filter_by,
				leftJoinFilter(["translation", "performance", "event"]),
			),
			include_fields: workRelationIncludeFields,
		},
		options,
	);
}

/** Returns one work with its relations, or `null` when its Typesense document id does not exist. */
export async function getWorkWithRelations(
	id: string,
	options?: SearchOptions,
): Promise<WorkDetail | null> {
	const response = await searchCollection<"work", WorkDetail>(
		"work",
		{
			filter_by: withJoinFilter(
				`id:=${filterString(id)}`,
				`${leftJoinFilter(["translation", "performance", "event"])} && ${posterLeftJoinFilter}`,
			),
			include_fields: `${workRelationIncludeFields},${detailPosterJoin}`,
			per_page: 1,
		},
		options,
	);

	return response.hits?.[0]?.document ?? null;
}

/** Translations with their work, translators, and reverse-joined publications resolved. */
export function getTranslations(
	params: TranslationSearchParams,
	options?: SearchOptions,
): Promise<SearchResponse<TranslationWithRelations>> {
	return searchCollection<"translation", TranslationWithRelations>(
		"translation",
		{
			...params,
			filter_by: withJoinFilter(params.filter_by, translationJoinFilter),
			include_fields: translationIncludeFields,
		},
		options,
	);
}

export async function getTranslation(
	id: string,
	options?: SearchOptions,
): Promise<TranslationWithRelations | null> {
	const response = await getTranslations(
		{ filter_by: `id:=${filterString(id)}`, per_page: 1 },
		options,
	);

	return response.hits?.[0]?.document ?? null;
}

/**
 * Performance with the work they belong to resolved. As with `getTranslation`, `work` is a forward
 * join and needs no `filter_by` clause.
 */
export function getPerformances(
	params: PerformanceSearchParams,
	options?: SearchOptions,
): Promise<SearchResponse<PerformanceWithRelations>> {
	const includeFields = [
		defineJoin("work", "*").clause,
		defineJoin("group", "*", { alias: "theaters", strategy: "nest_array" }).clause,
	].join(",");

	return searchCollection<"performance", PerformanceWithRelations>(
		"performance",
		{ ...params, include_fields: includeFields },
		options,
	);
}

export async function getPerformance(
	id: string,
	options?: SearchOptions,
): Promise<PerformanceWithRelations | null> {
	const response = await getPerformances(
		{ filter_by: `id:=${filterString(id)}`, per_page: 1 },
		options,
	);

	const document = response.hits?.[0]?.document;
	if (document == null) return null;
	const [director_people, actor_people, posters] = await Promise.all([
		getReferencedPeople(document.directors ?? [], options),
		getReferencedPeople(document.actors ?? [], options),
		getPerformancePosters(document, options),
	]);
	return { ...document, director_people, actor_people, posters };
}

export function getEvents(
	params: EventSearchParams,
	options?: SearchOptions,
): Promise<SearchResponse<EventWithRelations>> {
	const includeFields = [
		defineJoin("work", "*").clause,
		defineJoin("group", "*", { alias: "location" }).clause,
	].join(",");

	return searchCollection<"event", EventWithRelations>(
		"event",
		{ ...params, include_fields: includeFields },
		options,
	);
}

export async function getEvent(
	id: string,
	options?: SearchOptions,
): Promise<EventWithRelations | null> {
	const response = await getEvents({ filter_by: `id:=${filterString(id)}`, per_page: 1 }, options);

	const document = response.hits?.[0]?.document;
	if (document == null) return null;
	return {
		...document,
		participants: await getReferencedPeople(document.participant_ids ?? [], options),
	};
}

export type PersonSearchParams = DataSearchParams<"person">;

export function getPeople(
	params: PersonSearchParams,
	options?: SearchOptions,
): Promise<SearchResponse<PersonWithRelations>> {
	const includeFields = [
		defineJoin(
			"translation",
			`*,${defineJoin("work", "*").clause},sort_by:year:asc,strategy:nest_array`,
			{
				alias: "translations",
			},
		).clause,
	].join(",");

	return searchCollection<"person", PersonWithRelations>(
		"person",
		{
			...params,
			filter_by: withJoinFilter(params.filter_by, leftJoinFilter(["translation"])),
			include_fields: includeFields,
		},
		options,
	);
}

export async function getPerson(
	id: string,
	options?: SearchOptions,
): Promise<PersonWithRelations | null> {
	const response = await getPeople({ filter_by: `id:=${filterString(id)}`, per_page: 1 }, options);

	const document = response.hits?.[0]?.document;
	if (document == null) return null;
	// These embedded IDs are indexed fields, but are not declared reference fields in the schema.
	const [directed_performances, acted_performances, events] = await Promise.all([
		allRelatedPages((page) => {
			return getPerformances(
				{ filter_by: `directors.id:=${filterString(id)}`, page, per_page: 250 },
				options,
			);
		}),
		allRelatedPages((page) => {
			return getPerformances(
				{ filter_by: `actors.id:=${filterString(id)}`, page, per_page: 250 },
				options,
			);
		}),
		allRelatedPages((page) => {
			return getEvents(
				{ filter_by: `participant_ids.id:=${filterString(id)}`, page, per_page: 250 },
				options,
			);
		}),
	]);
	return { ...document, directed_performances, acted_performances, events };
}

export function getGroups(
	params: GroupSearchParams,
	options?: SearchOptions,
): Promise<SearchResponse<GroupWithRelations>> {
	const includeFields = [
		defineJoin("performance", `*,${defineJoin("work", "*").clause}`, {
			alias: "performances",
			strategy: "nest_array",
		}).clause,
		defineJoin("event", `*,${defineJoin("work", "*").clause}`, {
			alias: "events",
			strategy: "nest_array",
		}).clause,
		defineJoin("publication", "*", { alias: "publications", strategy: "nest_array" }).clause,
	].join(",");

	return searchCollection<"group", GroupWithRelations>(
		"group",
		{
			...params,
			filter_by: withJoinFilter(
				params.filter_by,
				leftJoinFilter(["performance", "event", "publication"]),
			),
			include_fields: includeFields,
		},
		options,
	);
}

export async function getGroup(
	id: string,
	options?: SearchOptions,
): Promise<GroupWithRelations | null> {
	const response = await getGroups({ filter_by: `id:=${filterString(id)}`, per_page: 1 }, options);

	return response.hits?.[0]?.document ?? null;
}

/** Returns a publication with its translations, works, and translators under `authors`. */
export async function getPublication(
	id: string,
	options?: SearchOptions,
): Promise<ManifestationWithRelations | null> {
	const response = await searchCollection<"publication", ManifestationWithRelations>(
		"publication",
		{
			filter_by: `id:=${filterString(id)}`,
			include_fields: `*,${defineJoin("translation", `*,${publicationWorkJoin},${publicationTranslatorJoin}`, { alias: "contained_translations", strategy: "nest_array" }).clause},${defineJoin("group", "*", { alias: "publisher_group" }).clause}`,
			per_page: 1,
		},
		options,
	);
	return response.hits?.[0]?.document ?? null;
}

/** Fetch every page of explicit relations; detail pages must not silently show only a sample. */
async function allRelatedPages<D extends { id: string }>(
	fetchPage: (page: number) => Promise<SearchResponse<D>>,
): Promise<Array<D>> {
	const documents: Array<D> = [];
	for (let page = 1; ; page++) {
		const response = await fetchPage(page);
		const hits = response.hits ?? [];
		documents.push(
			...hits.map((hit) => {
				return hit.document;
			}),
		);
		if (hits.length === 0 || documents.length >= response.found) return documents;
	}
}

async function getReferencedPeople(
	values: ReadonlyArray<{ id?: string | null }>,
	options?: SearchOptions,
): Promise<Array<Person>> {
	const ids = [
		...new Set(
			values.flatMap((value) => {
				return value.id ? [value.id] : [];
			}),
		),
	];
	if (ids.length === 0) return [];
	return allRelatedPages((page) => {
		return searchCollection(
			"person",
			{
				q: "*",
				filter_by: `id:=[${ids.map(filterString).join(",")}]`,
				per_page: 250,
				page,
			},
			options,
		);
	});
}

/** Both poster.performance_id and performance.poster_ids can carry the direct relationship. */
async function getPerformancePosters(
	performance: Performance,
	options?: SearchOptions,
): Promise<Array<RelatedPoster>> {
	const ids = new Set(performance.poster_ids ?? []);
	// The deployed index stores performance_id but rejects filters on that field. Narrow the
	// candidates by their indexed work reference, then match the stored performance IDs locally.
	const filter = `work_id:=${filterString(performance.work_id)}${ids.size ? ` || id:=[${[...ids].map(filterString).join(",")}]` : ""}`;
	const candidates = await allRelatedPages((page) => {
		return createTypesenseClient()
			.collections<RelatedPoster>(physicalCollectionName("poster"))
			.documents()
			.search(
				{
					q: "*",
					filter_by: filter,
					include_fields: "id,title,year,country,sameas,performance_id",
					page,
					per_page: 250,
				},
				options,
			);
	});
	return candidates.filter((poster) => {
		return poster.performance_id === performance.id || ids.has(poster.id);
	});
}

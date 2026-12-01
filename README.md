# Thomas Bernhard Online

## Model

Thomas Bernhard Online allows users to browse content from a number of different collections
(published translations, performances etc), all of them related to works by Thomas Bernhard. For
navigation the website follows the general pattern of:

```
work by Thomas Bernhard [ > translation or interpretation of the work ] > concrete manifestation of the translation (with media assets)
```

While Bernhard works are the global collection-unspecific entities which hold the content of all
collections together, as soon as the (optional) translation layer is entered one is navigating
inside a specific collection. Collection-specific `work > translation > manifestation` chains are:

- `work > translation > publication`
  - the same translation might be published in multiple publications, one publication can contain
    multiple translations
- `work > performance`
- `work > event`

## Typesense collection design

The application indexes seven distinct collections: `work`, `translation`, `publication`,
`performance`, `event`, `person`, and `group`. Performances have directors, cast, and references to
multiple theaters; events have a type, participants, and an optional location. Both can reference an
original work. Search and entity pages keep the two collections and their routes separate.

Relations are resolved at query time with Typesense JOINs. The data-layer functions in `lib/data.ts`
own the projections, aliases, sample limits, and related-document counts. Reverse joins on works and
groups expose performances and events separately.

Important JOIN constraints and design considerations are:

- JOINs primarily shape the response and support relation-aware filtering/sorting; they do not
  extend the parent collection's full-text index. For example, a joined `translations.title` can be
  returned through `include_fields`, but cannot be added to the work collection's `query_by` unless
  that field is denormalized into the work schema. Joined filtering uses Typesense's
  `$collection(...)` syntax.
- Typesense constrains how often the same target collection can be joined within one query. An
  earlier design attempted several joins to `person` for different roles, which was not reliable.
  Those role-specific values have since been normalized into the `work` and `performance` documents
  where appropriate, for example work authors and performance directors/actors.
- It can be useful to retain a person both as denormalized data inside a `work` or `performance`
  document and as a reference whose nested `id` points to `person.id`. The embedded name and other
  display fields remain available directly, while the reference enables reverse or left joins when
  needed. This is particularly useful when forward joins encounter Typesense's limitation on joining
  the same collection more than once.
- New JOIN paths should be checked against these server-side limitations before being added to the
  generated schema or query wrappers.

## Typesense configuration

The application uses Typesense for catalog, search, and joined work data. The Typesense variables
are read from the environment and validated in `config/env.config.ts`.

| Variable                                  | Required | Meaning and usage                                                                                                                                                                                        |
| ----------------------------------------- | -------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_TYPESENSE_HOST`              | Yes      | Typesense host name, without the protocol or port.                                                                                                                                                       |
| `NEXT_PUBLIC_TYPESENSE_PORT`              | Yes      | Integer port used by the Typesense client, for example `443`.                                                                                                                                            |
| `NEXT_PUBLIC_TYPESENSE_PROTOCOL`          | No       | `http` or `https`; defaults to `https`.                                                                                                                                                                  |
| `NEXT_PUBLIC_TYPESENSE_SEARCH_API_KEY`    | Yes      | Read-only API key used by the application client and the schema generator; see [API key permissions](#api-key-permissions).                                                                              |
| `NEXT_PUBLIC_TYPESENSE_COLLECTION_PREFIX` | No       | Prefix added to physical collection names. For example, `tbo_` plus registry name `work` addresses `tbo_work`. Defaults to an empty string.                                                              |
| `NEXT_PUBLIC_TYPESENSE_COLLECTIONS`       | Yes      | Comma-separated, unprefixed registry names to retrieve when generating `lib/typesense/collections.ts`, for example `work,translation,publication,performance,event,person,group`. Whitespace is trimmed. |

The collection prefix is applied in one place, by `lib/typesense/collection-name.ts`. Source code
and the generated registry use unprefixed names; only requests sent to the Typesense server use the
physical, prefixed name. This allows several deployments to share a Typesense server without
colliding.

### Development server

The collections are populated by a backend service outside this repository, on the shared Typesense
server at `typesense.acdh.oeaw.ac.at`. The application, including the scripts in
`scripts/typesense/`, only ever reads from Typesense, so development uses the shared server
directly; `.env.local.example` is set up for it, only the API key needs to be filled in.

### API key permissions

`NEXT_PUBLIC_TYPESENSE_SEARCH_API_KEY` is shipped to the browser, so it must be read-only. Despite
its name, a key with only `documents:search` is not enough: the schema generator also retrieves
collection definitions. The key needs these actions, scoped to the prefixed collections (e.g.
`tbo_*`):

- `documents:search`, used by the application and by the generator's facet queries.
- `collections:get`, used by the generator to retrieve each collection's schema.

`collections:list` is not needed, because the generator retrieves the collections named in
`NEXT_PUBLIC_TYPESENSE_COLLECTIONS` one by one. The key configured in the repository variables has
these permissions.

## Schema generation

`lib/typesense/collections.ts` is generated metadata, not the place to hand-edit a Typesense schema.
Run the generator with your local development environment:

```sh
pnpm run typesense:generate-schema
```

The generator in `scripts/typesense/get-schema.ts` reads the collection names from
`NEXT_PUBLIC_TYPESENSE_COLLECTIONS`, retrieves each corresponding physical collection from the
configured Typesense server, and writes `lib/typesense/collections.ts`. It records the collection
fields and the metadata needed by the typed search layer: queryable, sortable, and facetable field
names. References are converted back from physical names to registry names so joined query results
remain independent of the deployment prefix.

The generated registry currently describes the main collections (`work`, `translation`,
`publication`, `performance`, `event`, `person`, and `group`) and is consumed by
`lib/typesense/schema.ts` to derive document and field-name types. Regenerate it whenever a
Typesense schema changes, or whenever the configured collection set or collection prefix changes.

## Query wrappers

The application does not call the Typesense client directly from UI code. The layers are:

- `lib/typesense/create-typesense-client.ts` creates the configured client.
- `lib/typesense/search.ts` provides typed `searchCollection` and `searchCollectionUnchecked`
  helpers, applies shared defaults, and translates registry names to physical names.
  `searchCollections` performs a federated Typesense union search across multiple collections.
- `lib/data.ts` contains the application-facing wrappers: `getWorks`, `getWork`,
  `getWorksWithRelations`, `getWorkWithRelations`, `getTranslations`, `getTranslation`,
  `getPerformances`, `getPerformance`, `getEvents`, `getEvent`, `getPeople`, `getPerson`, and
  `getItems`.

`getItems` is the cross-collection search used for a union of all seven entity types. The
relation-aware wrappers build the `include_fields` and join expressions required by the detail and
catalog views. Keep collection-specific field knowledge in these wrappers or in the typed search
layer rather than duplicating Typesense calls in components.

## Open design questions

### Cumulative facet counts

The current facet-count hook sends one search request with all active filters and asks Typesense for
all configured facets. Consequently, a facet's own selected filter is also applied when its counts
are calculated, and counts for another field do not necessarily represent the useful "what would
remain if I selected this value?" state across all active fields.

A more informative implementation would issue one facet query per field. Each query would apply the
active filters for the _other_ fields while omitting the filter for the facet being counted. The
responses would then provide cumulative counts for each possible next selection. This could be
implemented as parallel searches or as one regular Typesense multisearch request containing one
search per facet. The existing `searchCollections` helper is a federated `union: true` search and is
not the same operation; a separate typed multisearch helper would make the distinction explicit.

The trade-off is request complexity and response size versus accurate, interactive counts. A future
implementation should also decide how to handle a selected value that has a zero result, whether
facets from different collections may share one multisearch request, and whether debouncing or
short-lived caching is needed while filters change.

### Joined versus flat collections

The joined collections are useful for relation-aware queries, but they introduce more schema
coordination and more expensive joins than the original nested work collection. The project should
continue to make the source of truth and the regeneration/import workflow explicit before adding
more joined paths.

## Development

Install dependencies with `pnpm install`, then start the application with:

```sh
pnpm run dev
```

Useful checks are:

```sh
pnpm run lint:check
pnpm run styles:check
pnpm run types:check
pnpm run format:check
```

### Docker

The Node.js and pnpm versions are passed as `NODE_VERSION` and `PNPM_VERSION` build args, and have
no defaults: `devEngines` in `package.json` is the single source of truth. Docker image tags need
exact versions, so resolve the version ranges first:

```sh
docker build \
  --build-arg NODE_VERSION="$(pnpm exec node -p process.versions.node)" \
  --build-arg PNPM_VERSION="$(pnpm --version)" \
  --tag thomas-bernhard-online .
```

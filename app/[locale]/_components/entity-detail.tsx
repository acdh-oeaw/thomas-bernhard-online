import type { Metadata, ResolvingMetadata } from "next";
import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";

import { DateRange } from "#/components/date-range.tsx";
import { WorkBreadcrumb } from "#/components/entity-breadcrumbs.tsx";
import { TBNavLink } from "#/components/entity-links/tb-nav-link.tsx";
import { LanguageLabel } from "#/components/language-label.tsx";
import { MainContent } from "#/components/ui/main-content.tsx";
import type { Person, RelatedPoster } from "#/lib/data.ts";
import { type DetailEntityType, type EntityDetail, getEntityDetail } from "#/lib/entity-detail.ts";
import { formatDateRange } from "#/lib/formatting/date-range.ts";
import { translationLabel } from "#/lib/formatting/translation-label.ts";
import { getLocalizedMetadata } from "#/lib/i18n/alternates.ts";

export interface EntityPageProps {
	params: Promise<{ id: string }>;
}

interface DetailField {
	label: string;
	value: ReactNode;
}
interface RelatedEntity {
	id: string;
	label: string;
	href?: string;
	description?: ReactNode;
	inlineDescription?: boolean;
}
interface RelationList {
	label: string;
	values: ReadonlyArray<RelatedEntity>;
}

/** The same definition list and relation sections are used for every entity. */
export function EntityDetailLayout(
	props: Readonly<{
		title: string;
		entityLabel: string;
		fields: ReadonlyArray<DetailField>;
		relations: ReadonlyArray<RelationList>;
		breadcrumb?: ReactNode;
		document: object;
		rawDataLabel: string;
	}>,
): ReactNode {
	const { title, entityLabel, fields, relations, breadcrumb, document, rawDataLabel } = props;
	return (
		<MainContent className="layout-grid content-start">
			<article className="relative layout-subgrid gap-y-10 py-16 xs:py-24">
				{breadcrumb}
				<header className="grid max-w-text gap-y-3">
					<p className="text-small font-strong text-text-weak">{entityLabel}</p>
					<h1 className="font-heading text-display font-strong text-balance text-text-strong">
						{title}
					</h1>
				</header>
				<dl className="max-w-text divide-y divide-stroke-weak border-y border-stroke-weak">
					{fields
						.filter((field) => {
							return field.value != null && field.value !== "";
						})
						.map((field) => {
							return (
								<div
									key={field.label}
									className="grid gap-x-6 gap-y-1 py-3 sm:grid-cols-[12rem_minmax(0,1fr)]"
								>
									<dt className="font-strong text-text-strong">{field.label}</dt>
									<dd className="min-w-0 text-pretty wrap-break-word text-text-weak">
										{field.value}
									</dd>
								</div>
							);
						})}
				</dl>
				<div className="grid max-w-text gap-y-8">
					{relations
						.filter((relation) => {
							return relation.values.length > 0;
						})
						.map((relation) => {
							return (
								<section key={relation.label} aria-label={relation.label}>
									<h2 className="mb-3 font-heading text-heading-4 font-strong text-text-strong">
										{relation.label}
									</h2>
									<ul className="list-disc space-y-3 pl-5 text-text-weak">
										{relation.values.map((value) => {
											return (
												<li key={value.id}>
													{value.href ? (
														<TBNavLink href={value.href}>{value.label}</TBNavLink>
													) : (
														value.label
													)}
													{value.description ? (
														value.inlineDescription ? (
															<span className="text-small">
																{" · "}
																{value.description}
															</span>
														) : (
															<div className="mt-1 text-small">{value.description}</div>
														)
													) : null}
												</li>
											);
										})}
									</ul>
								</section>
							);
						})}
				</div>
				<details>
					<summary className="interactive w-fit cursor-pointer rounded-2 border border-stroke-weak bg-background-raised px-3 py-2 text-small text-text-strong select-none hover:hover-overlay focus-visible:focus-outline">
						{rawDataLabel}
					</summary>
					<pre className="mt-2 overflow-x-auto rounded-2 border border-stroke-weak bg-background-raised p-4 font-code text-tiny text-text-weak">
						{JSON.stringify(document, null, 2)}
					</pre>
				</details>
			</article>
		</MainContent>
	);
}

function entityLabel(entity: EntityDetail): string {
	return "title" in entity.document ? entity.document.title : entity.document.name;
}

export async function entityMetadata(
	type: DetailEntityType,
	props: Readonly<EntityPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	const { id } = await props.params;
	const entity = await getEntityDetail(type, id);
	if (entity == null) notFound();
	return {
		title: entityLabel(entity),
		...(await getLocalizedMetadata(`/${type}/${id}`, parent)),
	};
}

function related(
	type: DetailEntityType,
	values: ReadonlyArray<{ id: string; title?: string; name?: string }> = [],
): Array<RelatedEntity> {
	return values.map((value) => {
		return {
			id: value.id,
			href: `/${type}/${value.id}`,
			label: value.title ?? value.name ?? value.id,
		};
	});
}

/** Keep names without IDs, and prefer the current person document's label when it exists. */
function people(
	values: ReadonlyArray<{ id?: string | null; name?: string | null }> = [],
	resolved: ReadonlyArray<Person> = [],
): Array<RelatedEntity> {
	return values
		.map((value, index) => {
			return {
				id: value.id ?? `name-${String(index)}`,
				href: value.id ? `/person/${value.id}` : undefined,
				label:
					resolved.find((person) => {
						return person.id === value.id;
					})?.name ??
					value.name ??
					value.id ??
					"",
			};
		})
		.filter((value) => {
			return value.label !== "";
		});
}

export async function EntityDetailPage(
	props: Readonly<EntityPageProps & { type: DetailEntityType }>,
): Promise<ReactNode> {
	const { params, type } = props;
	const { id } = await params;
	const [entity, t, tCard, tWork] = await Promise.all([
		getEntityDetail(type, id),
		getTranslations("EntityDetail"),
		getTranslations("ResultCard"),
		getTranslations("WorkPage"),
	]);
	if (entity == null) notFound();
	const fields: Array<DetailField> = [];
	const relations: Array<RelationList> = [];
	let breadcrumb: ReactNode;
	const field = (label: string, value: ReactNode) => {
		fields.push({ label, value });
	};
	const relation = (label: string, values: ReadonlyArray<RelatedEntity>) => {
		relations.push({ label, values });
	};
	const activities = (
		type: "performance" | "event",
		values: ReadonlyArray<{
			id: string;
			title: string;
			date_range_from: number;
			date_range_to: number;
		}> = [],
	) => {
		return values.map((value) => {
			return {
				...related(type, [value])[0]!,
				description: <DateRange from={value.date_range_from} to={value.date_range_to} />,
			};
		});
	};
	const translations = (
		values: ReadonlyArray<{
			id: string;
			title: string;
			language: string;
			year?: number | null;
			work?: { title: string };
		}> = [],
		work?: { title: string },
		publication?: { year: string; language: string },
	) => {
		return values.map((value) => {
			const showYear = value.year != null && String(value.year) !== publication?.year;
			const showLanguage = value.language !== publication?.language;
			return {
				id: value.id,
				label: translationLabel({ ...value, work: value.work ?? work }),
				href: `/translation/${value.id}`,
				inlineDescription: publication != null,
				description:
					showYear || showLanguage ? (
						<>
							{showYear ? value.year : null}
							{showYear && showLanguage ? " · " : null}
							{showLanguage ? <LanguageLabel code={value.language} expand={true} /> : null}
						</>
					) : null,
			};
		});
	};

	const posters = (values: ReadonlyArray<RelatedPoster> = []): Array<RelatedEntity> => {
		return values.map((value) => {
			return {
				id: value.id,
				label: value.title,
				href: value.sameas.find((reference) => {
					return /^https?:\/\//i.test(reference);
				}),
				description: [value.year, value.country]
					.filter((part) => {
						return part != null && part !== "";
					})
					.join(" · "),
			};
		});
	};

	switch (entity.type) {
		case "work": {
			const document = entity.document;
			field(tCard("year"), document.year);
			field(tCard("category"), document.category);
			relation(tCard("translations"), translations(document.translations, document));
			relation(tCard("performances"), activities("performance", document.performances));
			relation(tCard("events"), activities("event", document.events));
			relation(t("posters"), posters(document.posters));
			break;
		}
		case "translation": {
			const document = entity.document;
			field(tCard("year"), document.year);
			field(tCard("language"), <LanguageLabel code={document.language} expand={true} />);
			field(t("type"), document.type);
			relation(
				tCard("original-work"),
				related("work", document.work ? [document.work] : [{ id: document.work_id }]),
			);
			relation(
				tCard("translators"),
				related(
					"person",
					document.authors ??
						document.translator_ids?.map((id) => {
							return { id };
						}),
				),
			);
			relation(
				tCard("published-in"),
				(document.manifestations ?? []).map((value) => {
					return {
						...related("publication", [value])[0]!,
						description: (
							<DateRange
								from={value.publication_date_from}
								options={{ year: "numeric" }}
								to={value.publication_date_to}
							/>
						),
					};
				}),
			);
			breadcrumb = <WorkBreadcrumb items={[{ label: document.title }]} work={document.work} />;
			break;
		}
		case "publication": {
			const document = entity.document;
			const translators = new Map(
				(document.contained_translations ?? []).flatMap((translation) => {
					return (translation.authors ?? []).map((translator) => {
						return [translator.id, translator] as const;
					});
				}),
			);
			const year =
				document.year != null
					? String(document.year)
					: formatDateRange(document.publication_date_from, document.publication_date_to, "en", {
							year: "numeric",
						});
			field(t("subtitle"), document.subtitle);
			field(t("other-title-information"), document.other_title_information);
			field(
				t("publication-date"),
				<DateRange
					from={document.publication_date_from}
					options={{ year: "numeric" }}
					to={document.publication_date_to}
				/>,
			);
			field(tCard("year"), year);
			field(tCard("language"), <LanguageLabel code={document.language} expand={true} />);
			field(
				tCard("translators"),
				translators.size > 0 ? (
					<ul className="space-y-1">
						{Array.from(translators.values(), (translator) => {
							return (
								<li key={translator.id}>
									<TBNavLink href={`/person/${translator.id}`}>{translator.name}</TBNavLink>
								</li>
							);
						})}
					</ul>
				) : null,
			);
			field(tCard("isbn"), document.isbn);
			field(t("relevant-pages"), document.relevant_pages);
			field(t("shelfmark"), document.tbit_shelfmark);
			field(tCard("source"), document.source);
			relation(
				tCard("contains"),
				translations(document.contained_translations, undefined, {
					year,
					language: document.language,
				}),
			);
			relation(
				tCard("publisher"),
				document.publisher?.publisher_group
					? related("group", [document.publisher.publisher_group])
					: document.publisher
						? [
								{
									id: document.publisher.id ?? "publisher",
									label: document.publisher.name ?? document.publisher.id ?? "",
									href: document.publisher.id ? `/group/${document.publisher.id}` : undefined,
								},
							].filter((value) => {
								return value.label !== "";
							})
						: [],
			);
			break;
		}
		case "performance": {
			const document = entity.document;
			field(t("type"), document.type);
			field(t("date"), <DateRange from={document.date_range_from} to={document.date_range_to} />);
			field(t("date-as-recorded"), document.date_range);
			relation(t("posters"), posters(document.posters));
			relation(
				tCard("original-work"),
				related("work", document.work ? [document.work] : [{ id: document.work_id }]),
			);
			relation(
				tCard("theaters"),
				related(
					"group",
					document.theaters ??
						document.theater_ids?.map((id) => {
							return { id };
						}),
				),
			);
			relation(tCard("directors"), people(document.directors ?? [], document.director_people));
			relation(tCard("actors"), people(document.actors ?? [], document.actor_people));
			breadcrumb = <WorkBreadcrumb items={[{ label: document.title }]} work={document.work} />;
			break;
		}
		case "event": {
			const document = entity.document;
			field(t("type"), document.type);
			field(tCard("event-type"), document.type_of_event);
			field(t("date"), <DateRange from={document.date_range_from} to={document.date_range_to} />);
			field(t("date-as-recorded"), document.date_range);
			relation(
				tCard("original-work"),
				related(
					"work",
					document.work ? [document.work] : document.work_id ? [{ id: document.work_id }] : [],
				),
			);
			relation(
				tCard("location"),
				related(
					"group",
					document.location
						? [document.location]
						: document.location_id
							? [{ id: document.location_id }]
							: [],
				),
			);
			relation(
				tCard("participants"),
				people(document.participant_ids ?? [], document.participants),
			);
			breadcrumb = <WorkBreadcrumb items={[{ label: document.title }]} work={document.work} />;
			break;
		}
		case "person": {
			const document = entity.document;
			relation(tCard("translator-of"), translations(document.translations));
			relation(
				t("directed-performances"),
				activities("performance", document.directed_performances),
			);
			relation(t("acted-performances"), activities("performance", document.acted_performances));
			relation(t("participated-events"), activities("event", document.events));
			break;
		}
		case "group": {
			const document = entity.document;
			relation(tCard("performances"), activities("performance", document.performances));
			relation(tCard("events"), activities("event", document.events));
			relation(tCard("publications"), related("publication", document.publications));
			break;
		}
	}
	field(t("id"), entity.document.id);
	field(
		tCard("identifiers"),
		entity.document.sameas.length ? (
			<ul className="space-y-1">
				{entity.document.sameas.map((value) => {
					return (
						<li key={value}>
							{/^https?:\/\//i.test(value) ? (
								<a
									className="text-text-brand underline underline-offset-2 focus-visible:focus-outline"
									href={value}
								>
									{value}
								</a>
							) : (
								value
							)}
						</li>
					);
				})}
			</ul>
		) : null,
	);
	return (
		<EntityDetailLayout
			breadcrumb={breadcrumb}
			document={entity.document}
			entityLabel={t(entity.type)}
			fields={fields}
			rawDataLabel={tWork("raw-data")}
			relations={relations}
			title={entityLabel(entity) || tWork("untitled")}
		/>
	);
}

import { cache } from "react";

import {
	getEvent,
	getGroup,
	getManifestation,
	getPerformance,
	getPerson,
	getTranslation,
	getWorkWithRelations,
} from "#/lib/data.ts";

const loaders = {
	work: getWorkWithRelations,
	translation: getTranslation,
	publication: getManifestation,
	performance: getPerformance,
	event: getEvent,
	person: getPerson,
	group: getGroup,
};

export type DetailEntityType = keyof typeof loaders;
export type EntityDetail = {
	[K in DetailEntityType]: {
		type: K;
		document: NonNullable<Awaited<ReturnType<(typeof loaders)[K]>>>;
	};
}[DetailEntityType];

/** Share the complete detail query between page metadata and page rendering. */
export const getEntityDetail = cache(
	async (type: DetailEntityType, id: string): Promise<EntityDetail | null> => {
		const document = await loaders[type](id);
		return document == null ? null : ({ type, document } as EntityDetail);
	},
);

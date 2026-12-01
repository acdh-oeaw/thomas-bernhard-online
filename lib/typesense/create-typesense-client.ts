import { Client } from "typesense";

import { env } from "#/config/env.config.ts";
import { clientConfig } from "#/config/typesense.config.ts";

export function createTypesenseClient(): Client {
	return new Client({
		...clientConfig,
		apiKey: env.NEXT_PUBLIC_TYPESENSE_SEARCH_API_KEY,
		nodes: [
			{
				host: env.NEXT_PUBLIC_TYPESENSE_HOST,
				port: env.NEXT_PUBLIC_TYPESENSE_PORT,
				protocol: env.NEXT_PUBLIC_TYPESENSE_PROTOCOL,
			},
		],
	});
}

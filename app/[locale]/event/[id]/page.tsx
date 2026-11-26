import type { Metadata, ResolvingMetadata } from "next";
import type { ReactNode } from "react";

import { EntityDetailPage, entityMetadata } from "#/app/[locale]/_components/entity-detail.tsx";

type EventPageProps = PageProps<"/[locale]/event/[id]">;

export function generateMetadata(
	props: Readonly<EventPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return entityMetadata("event", props, parent);
}

export default function Page(props: Readonly<EventPageProps>): Promise<ReactNode> {
	return EntityDetailPage({ ...props, type: "event" });
}

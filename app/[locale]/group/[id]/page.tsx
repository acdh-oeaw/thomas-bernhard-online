import type { Metadata, ResolvingMetadata } from "next";
import type { ReactNode } from "react";

import { EntityDetailPage, entityMetadata } from "#/app/[locale]/_components/entity-detail.tsx";

type GroupPageProps = PageProps<"/[locale]/group/[id]">;

export function generateMetadata(
	props: Readonly<GroupPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return entityMetadata("group", props, parent);
}

export default function Page(props: Readonly<GroupPageProps>): Promise<ReactNode> {
	return EntityDetailPage({ ...props, type: "group" });
}

import type { Metadata, ResolvingMetadata } from "next";
import type { ReactNode } from "react";

import { EntityDetailPage, entityMetadata } from "#/app/[locale]/_components/entity-detail.tsx";

type WorkPageProps = PageProps<"/[locale]/work/[id]">;

export function generateMetadata(
	props: Readonly<WorkPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return entityMetadata("work", props, parent);
}

export default function Page(props: Readonly<WorkPageProps>): Promise<ReactNode> {
	return EntityDetailPage({ ...props, type: "work" });
}

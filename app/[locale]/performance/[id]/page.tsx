import type { Metadata, ResolvingMetadata } from "next";
import type { ReactNode } from "react";

import { EntityDetailPage, entityMetadata } from "#/app/[locale]/_components/entity-detail.tsx";

type PerformancePageProps = PageProps<"/[locale]/performance/[id]">;

export function generateMetadata(
	props: Readonly<PerformancePageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return entityMetadata("performance", props, parent);
}

export default function Page(props: Readonly<PerformancePageProps>): Promise<ReactNode> {
	return EntityDetailPage({ ...props, type: "performance" });
}

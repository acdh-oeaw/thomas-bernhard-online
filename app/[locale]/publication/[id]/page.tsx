import type { Metadata, ResolvingMetadata } from "next";
import type { ReactNode } from "react";

import { EntityDetailPage, entityMetadata } from "#/app/[locale]/_components/entity-detail.tsx";

type PublicationPageProps = PageProps<"/[locale]/publication/[id]">;

export function generateMetadata(
	props: Readonly<PublicationPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return entityMetadata("publication", props, parent);
}

export default function Page(props: Readonly<PublicationPageProps>): Promise<ReactNode> {
	return EntityDetailPage({ ...props, type: "publication" });
}

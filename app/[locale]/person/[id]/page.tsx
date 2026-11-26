import type { Metadata, ResolvingMetadata } from "next";
import type { ReactNode } from "react";

import { EntityDetailPage, entityMetadata } from "#/app/[locale]/_components/entity-detail.tsx";

type PersonPageProps = PageProps<"/[locale]/person/[id]">;

export function generateMetadata(
	props: Readonly<PersonPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return entityMetadata("person", props, parent);
}

export default function Page(props: Readonly<PersonPageProps>): Promise<ReactNode> {
	return EntityDetailPage({ ...props, type: "person" });
}

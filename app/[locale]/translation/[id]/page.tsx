import type { Metadata, ResolvingMetadata } from "next";
import type { ReactNode } from "react";

import { EntityDetailPage, entityMetadata } from "#/app/[locale]/_components/entity-detail.tsx";

type TranslationPageProps = PageProps<"/[locale]/translation/[id]">;

export function generateMetadata(
	props: Readonly<TranslationPageProps>,
	parent: ResolvingMetadata,
): Promise<Metadata> {
	return entityMetadata("translation", props, parent);
}

export default function Page(props: Readonly<TranslationPageProps>): Promise<ReactNode> {
	return EntityDetailPage({ ...props, type: "translation" });
}

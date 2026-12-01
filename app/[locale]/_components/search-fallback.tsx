import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { LoadingIndicator } from "#/components/ui/loading-indicator.tsx";

/**
 * Fallback for search views, which read their state via `useSearchParams()` and need a suspense
 * boundary.
 */
export function SearchFallback(): ReactNode {
	const t = useTranslations("Loading");

	return (
		<div className="flex justify-center p-8">
			<LoadingIndicator aria-label={t("loading")} size="small" />
		</div>
	);
}

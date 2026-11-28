import { createUrl } from "@acdh-oeaw/lib";

import { env } from "#/config/env.config.ts";
import { expect, test } from "#/e2e/lib/test.ts";
import { defaultLocale } from "#/lib/i18n/locales.ts";

test.describe("analytics service", () => {
	test("should track page views", async ({ createIndexPage }) => {
		const matomoBaseUrl = env.NEXT_PUBLIC_MATOMO_BASE_URL;
		if (matomoBaseUrl == null || env.NEXT_PUBLIC_MATOMO_ID == null) {
			// oxlint-disable-next-line playwright/no-skipped-test
			test.skip(true, "Analytics service disabled.");
			return;
		}

		const baseUrl = String(createUrl({ baseUrl: matomoBaseUrl, pathname: "/matomo.php?**" }));
		const { indexPage, i18n } = await createIndexPage(defaultLocale);
		const { page } = indexPage;

		const initialResponsePromise = page.waitForResponse(baseUrl);
		await indexPage.goto();
		const initialResponse = await initialResponsePromise;
		expect(initialResponse.status()).toBe(204);

		const responsePromise = page.waitForResponse(baseUrl);
		await page.getByRole("link", { name: i18n.t("AppFooter.navigation.items.imprint") }).click();
		const response = await responsePromise;
		expect(response.status()).toBe(204);
	});
});

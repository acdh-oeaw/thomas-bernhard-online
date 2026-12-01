import "client-only";

/**
 * Executes an inline script on the client.
 *
 * Scripts inserted by react on the client are not executed. When next.js renders a page on the
 * client only, which is currently the case for `notFound()` responses with a 404 status code, the
 * inline scripts in the root layout never run. Client components rendering such scripts can use
 * this to execute them manually.
 *
 * Callers should guard against repeated execution by checking global state set by the script (not
 * whether the `<script>` element exists), since react strict mode renders twice.
 *
 * Next.js does not server-render not-found boundaries, because react error boundaries do not work
 * during server rendering, and instead falls back to rendering the page on the client.
 *
 * @see {@link https://github.com/vercel/next.js/issues/62228}
 */
export function executeScript(script: string): void {
	const element = document.createElement("script");
	element.text = script;
	document.head.append(element);
	element.remove();
}

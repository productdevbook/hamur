# A mostly static site

Goal: most pages are HTML files made at build time, and a few are rendered per request or in the browser. In Nuxt this is `routeRules` with `prerender`, `swr` and `ssr: false`.

1. Pick a preset with a server, so the pages that are not prerendered have somewhere to run, and say what is prerendered. `prerender: true` in a rule marks a path, `prerender.routes` lists more, and `crawl: true` follows the links of the pages it renders. `swr` serves a stored copy for that many seconds and renders again in the background. `ssr: false` sends a shell that the browser fills in:

@include samples/recipes/mostly-static-config.ts

2. Make sure both `/about` and `/pricing` exist. The starter has `/about`. Add [the Markdown page](/markdown) at `app/pages/pricing.md` for `/pricing`. Build and look at what was written. `hamur build` writes the prerendered pages as files and the server answers the rest; `failOnError: true` fails the build when a page does not prerender:

@include samples/recipes/mostly-static.sh

3. If every page can be prerendered, drop the server: with the `static` preset `hamur generate` prerenders every page without params and the output is files for any static host. A path in `prerender.routes` is written as a full page even under `ssr: false`; the other pages of that kind share the shell `200.html`.

A page that reads the request (a cookie, the session) cannot be prerendered: add `ensureStatic: true` to its rule and the build names the line that reads it. A page that changes without a deploy needs `swr` or `isr`, and `revalidateTag` or `revalidatePath` drops it when its data changes ([Caching and ISR](/caching-and-isr)).

## Ship little or no JavaScript

Prerendering changes when the HTML is made, not what the browser loads. A prerendered page still has the import map, the entry and the payload, and the browser hydrates the whole page. To load less, change how the page hydrates:

- **No interactivity at all.** `app.scripts: false` makes every page script-free: none of Hamur's scripts, and no client build. A copy button or a menu is then a [page script](/head#a-script-of-your-own).

@include samples/recipes/static-no-js-config.ts

- **Some pages with no script.** `meta.scripts: false` in a page, or the rule `scripts: false` on a path, as `/legal/**` below. Set it in one place only, or the scan fails.
- **A few interactive parts.** `app.hydrate: "islands"` is the one setting: every page renders on the server and only the components in `app/islands/` that it renders through `Island` hydrate, each with its own chunk. A page without an island ships no script but the registration of a [service worker](/pwa), when the app has one. A page that needs the whole app, such as an editor, sets `meta.hydrate: "full"`; to try one page first, leave the setting out and write `islands: true` and `meta.hydrate: "islands"` in that page.

@include samples/recipes/static-some-js-config.ts

@include samples/rendering/app/pages/post.tsx

The costs: a link to or from a script-free or island page is a document load, not a client navigation. On a script-free page an island, lazy component or `ClientOnly` renders its server HTML or fallback and nothing more. An island page still runs the client plugins its islands can read, and ships their code. It links every stylesheet its components use, as a full page does.

`app.speculationRules: { prefetch: "moderate" }` softens the document loads: on a script-free page and on an island page it covers every same-origin link, so the browser fetches the next page ahead, as long as the path is not left out (a rule `speculation: false`, `data-hamur-prefetch="none"`, server routes, public files). A browser without the API ignores it. See [Speculation Rules](/api-reference/navigation-details#speculation-rules).

To see the result, read the route report `hamur build` prints ([Build output](/build-output#the-route-report)): each page line ends with its first-load JavaScript in gzip, and a script-free page shows `∅` and `0 B`. The modes are in [Rendering modes](/rendering-modes#script-free-pages) and [Islands](/islands-and-streaming#islands).

See also: [Route rules and prerender](/route-rules#prerender), [Rendering modes](/rendering-modes), [Deploy](/deploy).

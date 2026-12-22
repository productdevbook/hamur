# `@hamur/seo`

The first-party seo module. Add it to `use` and pass its options to its call, `seo({ … })`. It serves `/robots.txt` and `/sitemap.xml` and, with `site.indexable` false, tells every crawler to stay away.

```ts
// hamur.config.ts
import seo from "@hamur/seo"

export default defineConfig(() => ({
  use: [
    seo({
      robots: { groups: [{ userAgent: "*", disallow: ["/drafts/"] }], blockAiBots: true },
      sitemap: { exclude: ["/legal/**"] },
    }),
  ],
  site: { url: "https://example.com" },
  routeRules: { "/admin/**": { noindex: true } },
}))
```

### `default`

The module, as `defineModule({ meta: { name: "seo" } })`. Its setup checks `robots` and `sitemap` (a wrong value is a build error naming the key), adds the server routes `GET /robots.txt`, `GET /sitemap.xml` and `GET /sitemap-:n.xml` (the parts of a sitemap index), `/robots.txt` with the route rule `swr: 600` (the app's own rule wins) and the sitemap with a cached URL list, and on a static preset adds the first two to the prerender routes, so `.output/public/robots.txt` and `.output/public/sitemap.xml` are written, and the sitemap hands its parts to `prerenderRoutes`.

The app's own answer wins. A `public/robots.txt`, or a handler whose literal `route` is `/robots.txt`, makes the module drop its route in `server:extend` and log `public/robots.txt exists; @hamur/seo serves no /robots.txt` (or `server/robots.ts#robots answers /robots.txt; @hamur/seo serves none`); the build does not fail. `/sitemap.xml` follows the same rule, and the part route goes with it. With `app.baseURL` other than `/` the build warns that crawlers read `robots.txt` only at the origin's root.

### `SeoConfig`

| Key           | Type                                     | Default                                                                                                                                |
| ------------- | ---------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `robots`      | `boolean \| RobotsConfig`                | `true`: one group `User-agent: *` / `Allow: /`; `false` serves no robots file                                                          |
| `sitemap`     | `boolean \| SitemapConfig`               | `true`: `/sitemap.xml` from the route table and the prerender list; `false` serves none and drops the `Sitemap:` line of `/robots.txt` |
| `schemaOrg`   | `boolean \| { identity?: IdentityNode }` | `true`: every page gets a schema.org graph; `false` writes none; `identity` is the node of who publishes the site                      |
| `linkChecker` | `boolean \| LinkCheckerConfig`           | `true`: the link rules run on every page the prerender writes; `false` runs none                                                       |
| `llms`        | `boolean \| LlmsConfig`                  | `false`: `true` serves `/llms.txt`, `/llms-full.txt` and the Markdown of every page                                                    |

### `RobotsConfig`

| Key           | Type            | Default                                                                                                                                                                                                                                                                                        |
| ------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `groups`      | `RobotsGroup[]` | one `*` group allowing `/`; a list replaces it                                                                                                                                                                                                                                                 |
| `blockAiBots` | `boolean`       | `false`: `true` adds one `Disallow: /` group per name of a fixed list (`GPTBot`, `ClaudeBot`, `anthropic-ai`, `CCBot`, `Google-Extended`, `Applebot-Extended`, `PerplexityBot`, `Bytespider`, `meta-externalagent`, `Amazonbot`, `cohere-ai`)                                                  |
| `fromRules`   | `boolean`       | `true`: each route rule pattern with `noindex: true` adds a `Disallow:` line to every configured group (`/admin/**` and `/admin/*` give `/admin/`, `/admin` gives `/admin$`, a `*` inside stays `*` and the line ends in `$`), with the locale-prefixed copies when `@hamur/i18n` is installed |

When `site.indexable` is false (a staging deploy, `HAMUR_SITE_ENV=staging`) the answer is `User-agent: *` / `Disallow: /`, whatever the config says.

### `SitemapConfig`

| Key         | Type       | Default                                                                                                                |
| ----------- | ---------- | ---------------------------------------------------------------------------------------------------------------------- |
| `sources`   | `string[]` | `[]`: the literal routes of `GET` handlers that answer `SitemapEntry[]`; their entries follow the pages, in this order |
| `exclude`   | `string[]` | `[]`: route rule patterns (`/legal/**`, `/blog/*`) whose paths are left out                                            |
| `chunkSize` | `number`   | `50000`: an integer from 1 to 50000; more URLs than this make `/sitemap.xml` an index of `/sitemap-<n>.xml` parts      |

`GET /sitemap.xml` answers `200`, `application/xml; charset=utf-8` and a `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` with one `<url><loc>` for each page route without params (the copies of `@hamur/i18n` included), each `prerender.routes` entry and each `routeRules` pattern with `prerender: true`, in that order and each once. A path whose merged route rule has `noindex: true` or `redirect`, and a path matching `exclude`, is left out. Each `loc` is absolute from `site.url` and `app.baseURL`, and `&`, `<`, `>`, `'` and `"` are escaped. Paths that only the `prerender:routes` hook adds are not listed; each sitemap source then adds its entries.

Without `site.url` the build warns `site.url is not set; /sitemap.xml needs HAMUR_SITE_URL at run time`, and the answer is `500` with the log line `@hamur/seo: sitemap needs site.url (set site.url or HAMUR_SITE_URL)`; a preset that prerenders fails on that answer. With `site.url`, `/robots.txt` ends with `Sitemap: <site.url><app.baseURL>sitemap.xml`. The load errors are `seo.sitemap must be a boolean or an object (got "yes")`, `seo.sitemap.<key> is not an option`, `seo.sitemap.exclude must be an array of route rule patterns (got "/a")` and `seo.sitemap.exclude[0] must be a route rule pattern starting with "/"`, `seo.sitemap.sources[0] "posts" must be a path starting with "/"` and `seo.sitemap.chunkSize must be an integer from 1 to 50000 (got 60000)`. After the server routes are known, a source that is no `GET` handler route fails the build: `seo.sitemap.sources[0] "/_sitemap/posts" is not the route of a GET handler`.

### `LinkCheckerConfig`, `LinkRuleId`

`seo.linkChecker` checks the links of every HTML page the prerender writes, so `hamur generate` reports them and `hamur build --check-links` reports them for every static route. The module reads each `<a href>` of the page with its own tokenizer, with the element's text, `aria-label`, `aria-labelledby`, `title` and `<img alt>`, every `id` and `<a name>`, and the files the page loads.

```ts
type LinkRuleId =
  | "broken"
  | "missing-anchor"
  | "redirect"
  | "trailing-slash"
  | "absolute-site-url"
  | "javascript-href"
  | "empty-text"
  | "double-slash"
  | "uppercase"
  | "whitespace"
  | "external-broken"
  | "broken-asset"

interface LinkCheckerConfig {
  failOnError?: boolean
  external?: boolean
  report?: Array<"json" | "markdown" | "html">
  exclude?: string[]
  rules?: Partial<Record<LinkRuleId, "error" | "warning" | false>>
}
```

| Key           | Type                                                         | Default                                                                                                          |
| ------------- | ------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------- |
| `failOnError` | `boolean`                                                    | `false`: `true` fails the build when a finding has the level `error`                                             |
| `external`    | `boolean`                                                    | `false`: external links are not fetched; `true` asks each distinct URL once with `HEAD`                          |
| `report`      | `Array<"json" \| "markdown" \| "html">`                      | `[]`: each name writes `link-checker.json`, `link-checker.md` or `link-checker.html` under `<buildDir>/reports/` |
| `exclude`     | `string[]`                                                   | `[]`: route rule patterns of paths, of links and files, that are skipped                                         |
| `rules`       | `Partial<Record<LinkRuleId, "error" \| "warning" \| false>>` | `{}`: a rule's level, or `false` to turn it off                                                                  |

| Rule id             | Level   | Finding when                                                                                                                                               | Message                                                                                                  |
| ------------------- | ------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `broken`            | error   | a same-origin target the prerender answered with 400 or more, or that no page route, server route, public file or route rule (`redirect`, `proxy`) matches | `link to /missing answers 404`; `link to /missing matches no route`                                      |
| `missing-anchor`    | warning | a `#fragment`, on the page itself or on a prerendered target, that no `id` or `<a name>` there holds; `#` and `#top` pass                                  | `link to /b#nope: /b has no element with id "nope"`                                                      |
| `redirect`          | warning | a target the prerender answered with 301, 302, 303, 307 or 308, or that a `redirect` route rule matches                                                    | `link to /old redirects to /new; link to /new`                                                           |
| `trailing-slash`    | warning | a path other than `/` whose trailing slash differs from the form `app.trailingSlash` answers with (`"always"` ends in `/`, any other value does not)       | `link to /about/ does not follow app.trailingSlash "ignore"; write /about`                               |
| `absolute-site-url` | warning | an absolute `href` on the origin of `site.url`                                                                                                             | `link to https://example.com/a is absolute on site.url; write /a`                                        |
| `javascript-href`   | error   | an `href` whose scheme is `javascript:`                                                                                                                    | `link href "javascript:x()" runs script; use a button`                                                   |
| `empty-text`        | warning | no text, `aria-label`, `aria-labelledby`, `title` or `<img alt>`                                                                                           | `link to /a has no text, aria-label or image alt`                                                        |
| `double-slash`      | warning | `//` in the path of a same-origin link                                                                                                                     | `link to /a//b has a double slash in its path`                                                           |
| `uppercase`         | warning | an upper-case letter in the path of a same-origin link                                                                                                     | `link to /About has upper-case letters in its path`                                                      |
| `whitespace`        | warning | white space at either end of the `href`, or unencoded in its path                                                                                          | `link href " /a" holds white space`                                                                      |
| `external-broken`   | warning | with `external: true`, a `HEAD` answered 400 or more, or failed                                                                                            | `external link https://x.test/a answered 404`; `external link https://x.test/a failed: no answer in 5 s` |
| `broken-asset`      | error   | a file the page loads that is not there                                                                                                                    | `img src /missing.png is no file of the build and no server route`; `img src /old.png answers 404`       |

A param route the prerender did not render (`/blog/:slug` with no `/blog/x` written) matches as a route, so a link to `/blog/x` is not `broken`. Rules that need other pages (`broken`, `missing-anchor`, `redirect`) run when the prerender is done, once every status and id is known; a target the crawl did not visit is looked up in the route table, the server routes, the public files and the route rules. External links are fetched only with `external: true`, each distinct URL once with `user-agent: hamur-link-checker`, a 5 s timeout and at most 8 at once; a `405` or `501` answer is tried once more with `GET`, and the body is not read.

`broken-asset` reads `src` of `img`, `source`, `video`, `audio`, `track`, `script` and `input type="image"`, each candidate of `srcset` of `img` and `source`, `poster` of `video`, and `href` and `imagesrcset` of a `link` whose `rel` is `stylesheet`, `icon`, `apple-touch-icon`, `manifest`, `preload` or `modulepreload`. It does not read `<meta>` images, CSS `url()`, `<iframe>`, `<object>` or a `link` of another `rel`. The file is there when it is a file of `public/` or of a module, a file the build or the prerender wrote, the path of a `GET` server route (not on a static preset, whose output has no server: there the message ends at `is no file of the build`), or a path with a `redirect`, `rewrite` or `proxy` route rule. A page route is not enough, so a `[...slug]` page does not answer for a missing image. `data:` and `blob:` URLs and every path below `app.buildAssetsDir` or `<app.baseURL>_hamur/` are not looked up: the first need no file, the others are the build's own files and the images made at request time. A URL on the origin of `site.url` is looked up as a path, except below `app.cdnURL`, which is the CDN also when it is a path of the site. The files are looked up after every module has emitted its own, whatever the order in `use`. A file of another origin is fetched only with `external: true` and reported as `external-broken`: `external img src https://x.test/a.png answered 404`. A page gives one finding per element name, attribute and URL. `hamur build --check-links` without the module checks links only.

An address that something in front of the app answers is never an error, as a link or as a file: every path below `/_vercel/`, `/.netlify/`, `/cdn-cgi/` and `/_amplify/`, and every path below the `options.origin` of a provider in the options of `@hamur/image` when that origin is the site's. Where a platform's image address holds its source (`/_vercel/image?url=%2Fa.jpg&w=640&q=75`, `/.netlify/images?url=…`, `/_amplify/image?url=…`, `/cdn-cgi/image/width=640/a.jpg`), the source is checked in its place: `img src /a.jpg is no file of the build and no server route`. A provider that answers at the root of the site (`glide`, `umbraco`, `strapi` or `strapi5` without an `origin` elsewhere, a provider file of your own without one, or any other whose `origin` is the site itself) has addresses that look like the app's own files, so images are then not looked up; `fastly`, `edgeonePages` and `netlifyLargeMedia` read the app's own files there, so theirs are.

After the prerender the findings are printed grouped by page in path order, in the order of the links on the page, then of the files it loads, one line each, then a count:

```text
[seo] link checker: 3 findings on 1 page
  /a
    error    broken            link to /missing answers 404
    warning  missing-anchor    link to /b#nope: /b has no element with id "nope"
    error    javascript-href   link href "javascript:x()" runs script; use a button
```

Nothing is printed when there is no finding, except in `hamur build --check-links`, which prints `link checker: no findings on 12 pages`. With `failOnError: true` an `error` finding fails the build after the output and the report files are written: `[seo] link checker found 2 errors (seo.linkChecker.failOnError)`. The report files are in `.hamur/reports/` (the build dir), never in `.output/`; the JSON file is `{ pages: number, findings: Array<{ page, rule, level, link, message }> }`, the Markdown file one table and the HTML file one page without script.

The module reads each page through `prerender:page`, so the prerender cache (`prerender.cache`) is off while it is installed; `seo.linkChecker: false` removes the hook. The load errors are `seo.linkChecker must be a boolean or an object (got "yes")`, `seo.linkChecker.<key> is not an option`, `seo.linkChecker.report[0] must be "json", "markdown" or "html" (got "pdf")`, `seo.linkChecker.rules.nope is not a link rule (have: broken, missing-anchor, …)`, `seo.linkChecker.rules.broken must be "error", "warning" or false (got "off")` and `seo.linkChecker.exclude[0] must be a route rule pattern starting with "/"`.

### `hamur audit`

`hamur audit [root] --rules seo [--strict]` is a core command: it needs no module and makes no network request. Without `--rules seo` it also runs the `perf` rules, and its other flags are in [CLI](/cli#hamur-audit). It reads every `.output/public/**/*.html` except `200.html`, `404.html` and redirect pages (a `<meta http-equiv="refresh">`), mapping `index.html` to `/`, and `a.html` and `a/index.html` to `/a`. With none it exits 1 with `No prerendered HTML in .output/public; run hamur generate first`.

| Rule                    | Code                               | Finding when                                                | Message                                                       |
| ----------------------- | ---------------------------------- | ----------------------------------------------------------- | ------------------------------------------------------------- |
| `title-missing`         | [HAMUR_W0240](/errors/HAMUR_W0240) | no `<title>` or an empty one                                | `/a has no <title>`                                           |
| `description-missing`   | [HAMUR_W0241](/errors/HAMUR_W0241) | no `<meta name="description">`                              | `/a has no meta description`                                  |
| `title-duplicate`       | [HAMUR_W0242](/errors/HAMUR_W0242) | two or more pages with one title                            | `duplicate title "X" on /a, /b`                               |
| `description-duplicate` | [HAMUR_W0243](/errors/HAMUR_W0243) | two or more pages with one description                      | `duplicate description "X" on /a, /b`                         |
| `description-length`    | [HAMUR_W0244](/errors/HAMUR_W0244) | a description shorter than 50 or longer than 160 characters | `/a description is 32 characters; keep it between 50 and 160` |
| `lang-missing`          | [HAMUR_W0245](/errors/HAMUR_W0245) | no `lang` on `<html>`                                       | `/a has no <html lang>`                                       |
| `canonical-missing`     | [HAMUR_W0246](/errors/HAMUR_W0246) | no `<link rel="canonical">`                                 | `/a has no canonical link`                                    |
| `img-alt-missing`       | [HAMUR_W0247](/errors/HAMUR_W0247) | an `<img>` without `alt` (`alt=""` passes)                  | `/a: <img src="/x.png"> has no alt`                           |
| `h1-count`              | [HAMUR_W0248](/errors/HAMUR_W0248) | a number of `<h1>` other than 1                             | `/a has 2 <h1> elements; a page has one`                      |
| `noindex-in-sitemap`    | [HAMUR_W0249](/errors/HAMUR_W0249) | a `noindex` page that `sitemap*.xml` lists                  | `/a is noindex and listed in sitemap.xml`                     |

The output is `hamur audit: 12 pages, 2 findings` and one message per line; a duplicate is one finding at the first page in path order. Each finding is a warning with its code, so `--format agent` prints one line per finding with its fix, `--format github` marks it on the pull request, and `--format json` lists it in `diagnostics`. A finding carries the source `file` of the page whose pattern in `.hamur/routes.json` matches its path (`/blog/hello` gets `app/pages/blog/[slug].tsx`); a build without that file, or a path no page matches, has none. The exit code is 0, or 1 under `--strict` when there is any finding. `--format json` has `{ pages: number, rules: string[], urls: number }` as its `result`: the pages read, the rules that ran and the third-party URLs asked, `0` for this group.

### `LlmsConfig`

`seo.llms` is off by default. On, it answers `GET /llms.txt` and `GET /llms-full.txt` as `text/markdown; charset=utf-8`, and every page has an **agent Markdown**: the Markdown of its rendered `<main>` (the app root element when the page has none).

```ts
interface LlmsConfig {
  title?: string
  description?: string
  exclude?: string[]
}
```

| Key           | Type       | Default                                                                                                  |
| ------------- | ---------- | -------------------------------------------------------------------------------------------------------- |
| `title`       | `string`   | `site.name`, else the host of `site.url`                                                                 |
| `description` | `string`   | `site.description`; without one there is no quote line                                                   |
| `exclude`     | `string[]` | `[]`; route rule patterns whose pages are left out of both files and get no `<path>.md` in the prerender |

`/llms.txt` is the llmstxt.org layout: `# <title>`, `> <description>`, then `## Pages` with one `- [<page title>](<absolute URL>): <page description>` line per URL of the sitemap. The list is the sitemap's (sources included) whether or not `seo.sitemap` serves `/sitemap.xml`. Each page is rendered in process (`accept: text/html`, no `cookie`, at most 8 at once) for its `<title>` and `<meta name="description">`; a page that answers other than 2xx, or whose robots meta or `X-Robots-Tag` holds `noindex`, is left out. `/llms-full.txt` holds each listed page's Markdown joined by `\n\n---\n\n`. Both files come from one run, cached 600 s per `site.url`; without `site.url` both answer `500` with the log line `@hamur/seo: /llms.txt needs site.url (set site.url or HAMUR_SITE_URL)`. A list over 500 pages logs once `[seo] /llms.txt renders 1200 pages per refresh; seo.llms.exclude narrows the list`.

A page's Markdown is served at `<path>.md` (`/` is `/index.md`, `/docs/` is `/docs.md`) and at the page path for a request whose `Accept` names `text/markdown` with a higher quality than `text/html`, or names no `text/html`. A server route that matches `<path>.md`, such as `/files/:name`, answers it itself. The page is rendered with the request's query and, for a visitor who sends them, its `cookie`, `authorization` and `x-forwarded-for`, so a session and an access rule hold for the Markdown as for the page; that answer is `private, no-store`. An `ipRestriction` rule admits a visitor here only by `x-forwarded-for` (`server.requestIP.xForwardedFor`). A redirect is passed on, any other status is kept with the converted body, and every HTML answer of a page carries `Vary: Accept`. The converter handles `h1`–`h6`, `p`, `br`, `strong`, `b`, `em`, `i`, inline `code`, `pre` with `code` (the language from `class="language-x"`), `a` and `img` (made absolute), `ul`, `ol`, `li`, `blockquote`, `table` and `hr`; `script`, `style`, `nav`, `noscript`, `template`, `svg`, `iframe`, `form` and `button` are dropped with their content, any other element gives its content.

`public/` files answer first, so with `content.raw` a content page's `<path>.md` is its source. The prerender writes `llms.txt`, `llms-full.txt` and `<path>.md` beside each HTML page, skipping a path `public/` already has. A static preset serves files only, so its build warns that the module's middleware is dropped; the `.md` files stay. The middleware does nothing while `seo.llms` is off.

`/llms.txt` and `/llms-full.txt` have one owner: setting `seo.llms` and `content.llms` fails at load with `seo.llms and content.llms both serve /llms.txt; set one`. A `public/llms.txt` or an app route on the path wins, logging `public/llms.txt exists; @hamur/seo serves no /llms.txt`. The load errors are `seo.llms must be a boolean or an object (got "yes")`, `seo.llms.<key> is not an option`, `seo.llms.title must be a non-empty string (got "")` and `seo.llms.exclude[0] must be a route rule pattern starting with "/"`.

### Sitemap sources

A source is a `GET` handler whose answer is a JSON array of `SitemapEntry`, named in `seo.sitemap.sources`; the sitemap calls it in process, with no `cookie` or `authorization`, so the route needs no extra auth (give it a route rule to keep it from the public if you want). A source path is a literal route: `/sitemap.xml`, a part route and a path with a param or wildcard fail the build (`seo.sitemap.sources[0] "/sitemap.xml" is a route of the sitemap itself`). A relative `loc`, image, video or alternate URL resolves against `site.url` and `app.baseURL` as a browser resolves it; an absolute one is kept. A `loc` must be an `http(s)` URL on `site.url`'s origin (else the entry is left out and logged), the other URLs must be `http(s)`, and `lastmod` a W3C datetime (`2026-03-07`, `2026-03-07T10:00:00Z`; `March 7, 2024` is left out). Entries come after the pages, and an entry with the `loc` of an earlier one replaces it.

```ts
// server/sitemap.ts, exported from server/index.ts
export const postEntries = defineHandler({
  route: "/_sitemap/posts",
  method: "GET",
  async handler() {
    return (await listPosts()).map((post) => ({
      loc: `/blog/${post.slug}`,
      lastmod: post.updatedAt,
    })) satisfies SitemapEntry[]
  },
})
```

```ts
// hamur.config.ts
seo: {
  sitemap: {
    sources: ["/_sitemap/posts"]
  }
}
```

A source that answers a status other than `2xx`, throws, or answers a value that is not an array of objects with a string `loc` makes `/sitemap.xml` answer `500` with the body `@hamur/seo: sitemap source /_sitemap/posts failed` and the log line `sitemap source /_sitemap/posts failed: 503` (or `… answered a value that is not an array of entries`): a crawler retries a `500` and keeps a sitemap that silently lost half its pages. A field that is wrong is left out and logged once per source and field, for example `sitemap entry /blog/a: priority 2 is outside 0 to 1; left out` and `sitemap entry /blog/a: a video needs content_loc or player_loc; left out`.

### `addSitemapSource`

```ts
function addSitemapSource(path: string): void
```

Called in a module's setup. `path` is the absolute path of a `.ts`, `.js` or `.mjs` file that default-exports `defineSitemapSource(…)`; anything else throws `addSitemapSource takes an absolute .ts, .js or .mjs path (got "sitemap.ts")`. Adding the same path twice adds it once. The sitemap calls the file's function in process, with no request to a route and the request's own `event`, after the sources of `seo.sitemap.sources` and in the order the modules added their files. The cached list is keyed by the build, `useSiteConfig(event).tenant` and the origin, so a tenant never reads another's list, and a source that awaits `cacheTag(event, …)` has the list dropped when `revalidateTag` reaches the tag. A source that throws, answers a value that is not an array of entries (or `{ total, entries }`), or whose default export is not a function makes `/sitemap.xml` answer `500` with the body `@hamur/seo: sitemap source module 1 failed` (the number is the file's place among the module sources, never its path) and the file's path from the app's root and the reason in the log `sitemap source modules/blog/sitemap.ts failed: database is down`. Its entries follow the rules of the entries of a route source. The list is shared by every visitor, so `event` is never the visitor's: it is an anonymous copy of the request (no cookie, `authorization` header or `context` of the visitor, the tenant kept), for the call that builds the list and for the rows of a paged source read on each request for a part. Tags belong to the call that builds the list; on a runtime without the request context that call tags nothing, and the list lives its 600 seconds.

### Paged sources

A source answers a page instead of an array when it holds more rows than one request should read. The sitemap asks every source with `?offset=0&limit=0`: an array is an unpaged source, read whole; an object `{ total, entries }` is a paged one, with `total` a non-negative integer and `entries` the rows from `offset` to `offset + limit` (none for `limit=0`). `GET /sitemap.xml` takes its part count from `total` of each paged source added to the pages and unpaged entries, and `GET /sitemap-<n>.xml` asks each paged source only for the rows that fall in part `n`, with `?offset=<o>&limit=<k>`. The list is the pages and unpaged sources (deduplicated by `loc`), then each paged source in config order; rows of a paged source are not deduplicated against others. An answer that is neither an array nor `{ total, entries }` is the same `500` as a source that answers a wrong value. The totals are cached for 600 seconds; the rows of a part are read on each request. `/llms.txt` reads every row of a paged source, in pages of `chunkSize`.

### Index, parts and the static preset

With more than `chunkSize` URLs `GET /sitemap.xml` answers a `<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">` with one `<sitemap><loc>` per part, and each part is `GET <app.baseURL>sitemap-<n>.xml`, `n` from 1, holding URLs `(n-1)·chunkSize + 1` to `n·chunkSize`. A part past the end, or a name that is not a positive integer, answers `404`. A document over 50 MiB is still answered and logs `/sitemap-2.xml is 53 MB, over the 50 MB a sitemap may hold; lower seo.sitemap.chunkSize`. The URL list is cached for 600 seconds (one run), and `/sitemap.xml` and its parts read it, so a part number outside that run is `404`. On a static preset the sitemap hands every part to `prerenderRoutes`, so `.output/public/sitemap-<n>.xml` is written beside `sitemap.xml`.

### Images, videos and alternates

`images` and `videos` add `xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"` and `xmlns:video="http://www.google.com/schemas/sitemap-video/1.1"` to the root when any entry has them, and one `<image:image><image:loc>` or `<video:video>` per item. With `@hamur/i18n`, the root gains `xmlns:xhtml="http://www.w3.org/1999/xhtml"` and each page's `<url>` holds one `<xhtml:link rel="alternate" hreflang="<language>" href>` per locale plus `hreflang="x-default"` for the default locale's URL, the set of the head's `hreflang` links, for a route and each of its copies. A source's entry gets exactly the `alternates` it gives.

### `SitemapEntry`, `SitemapPage`, `SitemapVideo`, `SitemapChangeFrequency`

```ts
interface SitemapEntry {
  loc: string
  lastmod?: string | Date // a Date is written as toISOString(), a string only when it is a W3C datetime
  changefreq?: SitemapChangeFrequency
  priority?: number // 0.0 – 1.0
  images?: Array<{ loc: string }>
  videos?: SitemapVideo[]
  alternates?: Array<{ hreflang: string; href: string }>
}

interface SitemapPage {
  total: number // every entry the paged source holds
  entries: SitemapEntry[] // the rows from ?offset for ?limit of them
}

interface SitemapVideo {
  thumbnail_loc: string
  title: string
  description: string
  content_loc?: string // one of content_loc and player_loc is required
  player_loc?: string
  duration?: number // seconds
}

type SitemapChangeFrequency = "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never"
```

### `RobotsGroup`

```ts
interface RobotsGroup {
  userAgent: string | string[]
  allow?: string[]
  disallow?: string[]
  crawlDelay?: number
}
```

Each group writes one `User-agent:` line per agent, then `Allow:`, `Disallow:` and `Crawl-delay:`. A path starts with `/` or `*` and holds no line break; `crawlDelay` is a positive number. The load errors are `seo.robots must be a boolean or an object (got "yes")`, `seo.robots.<key> is not an option`, `seo.robots.groups[0].userAgent must be a non-empty string or an array of them (got "")`, `seo.robots.groups[0].disallow[1] "admin" must be a path starting with "/" or "*"`, `seo.robots.groups[0].allow[0] cannot contain a line break` and `seo.robots.groups[0].crawlDelay must be a positive number (got 0)`.

## `@hamur/seo/server`

### `defineSitemapSource`

```ts
function defineSitemapSource(
  source: (event: HamurEvent, page: { offset: number; limit: number }) => Promise<SitemapEntry[] | SitemapPage>,
): typeof source
```

Returns `source` unchanged, typed, for the file `addSitemapSource` names to default-export. The sitemap first calls it with `{ offset: 0, limit: 0 }`: an array is the whole list of an unpaged source, a `SitemapPage` makes it a paged one, asked for `{ offset, limit }` of the rows of each part (see Paged sources). `event` is an anonymous copy of the request, the cache fork in the call that builds the list, so `useSiteConfig(event).tenant` and `cacheTag(event, …)` work as in a cached handler and nothing of the visitor (cookie, `authorization` header, `context`) reaches the source.

## `@hamur/seo/schema`

The node helpers and two types. No UI library is imported.

Each `defineX(input)` returns `{ "@type": X, ...input }` typed with schema.org's property names; a missing required property or a wrong value type is a compile error (`defineArticle({})`, `offers: { price: "a" }`). A `Date` is accepted wherever schema.org takes a date and is written as an ISO 8601 string. Pass the result to `useSchemaOrg`, nested in another helper's property or both: a nested node moves into the graph and leaves a reference.

Where a property takes a node of a known type (`offers`, `aggregateRating`, `review`, `reviewRating`, `address`, `contactPoint`, `mainEntity` of an FAQ page, `acceptedAnswer`, `step`, `location` of an event), a plain object without `@type` gets that type, so `offers: { price: 9, priceCurrency: "EUR" }` is an `Offer`. `defineBreadcrumbList` gives each `itemListElement` entry without `@type` the type `ListItem` and, when it has none, `position` 1…n.

```ts
import { defineArticle, definePerson } from "@hamur/seo/schema"

useSchemaOrg(defineArticle({ headline: "A", author: definePerson({ name: "Ada" }), datePublished: new Date() }))
```

### `defineWebSite`

```ts
function defineWebSite(input: WebSiteInput): SchemaNode
```

Returns `{ "@type": "WebSite", ...input }`. Required: —.

### `defineWebPage`

```ts
function defineWebPage(input: WebPageInput): SchemaNode
```

Returns `{ "@type": "WebPage", ...input }`; an `@type` in the input names a subtype such as `AboutPage`. Required: —.

### `defineOrganization`

```ts
function defineOrganization(input: OrganizationInput): SchemaNode
```

Returns `{ "@type": "Organization", ...input }`. Required: `name`.

### `definePerson`

```ts
function definePerson(input: PersonInput): SchemaNode
```

Returns `{ "@type": "Person", ...input }`. Required: `name`.

### `defineLocalBusiness`

```ts
function defineLocalBusiness(input: LocalBusinessInput): SchemaNode
```

Returns `{ "@type": "LocalBusiness", ...input }`. Required: `name`, `address`.

### `defineArticle`

```ts
function defineArticle(input: ArticleInput): SchemaNode
```

Returns `{ "@type": "Article", ...input }`. Required: `headline`.

### `defineBlogPosting`

```ts
function defineBlogPosting(input: BlogPostingInput): SchemaNode
```

Returns `{ "@type": "BlogPosting", ...input }`. Required: `headline`.

### `defineProduct`

```ts
function defineProduct(input: ProductInput): SchemaNode
```

Returns `{ "@type": "Product", ...input }`. Required: `name`.

### `defineOffer`

```ts
function defineOffer(input: OfferInput): SchemaNode
```

Returns `{ "@type": "Offer", ...input }`. Required: `price`, `priceCurrency`.

### `defineAggregateRating`

```ts
function defineAggregateRating(input: AggregateRatingInput): SchemaNode
```

Returns `{ "@type": "AggregateRating", ...input }`. Required: `ratingValue`, and `ratingCount` or `reviewCount`.

### `defineReview`

```ts
function defineReview(input: ReviewInput): SchemaNode
```

Returns `{ "@type": "Review", ...input }`. Required: `reviewRating`, `author`.

### `defineBreadcrumbList`

```ts
function defineBreadcrumbList(input: BreadcrumbListInput): SchemaNode
```

Returns `{ "@type": "BreadcrumbList", ...input }`. Required: `itemListElement`.

### `defineFaqPage`

```ts
function defineFaqPage(input: FaqPageInput): SchemaNode
```

Returns `{ "@type": "FAQPage", ...input }`. Required: `mainEntity`.

### `defineQuestion`

```ts
function defineQuestion(input: QuestionInput): SchemaNode
```

Returns `{ "@type": "Question", ...input }`. Required: `name`, `acceptedAnswer`.

### `defineHowTo`

```ts
function defineHowTo(input: HowToInput): SchemaNode
```

Returns `{ "@type": "HowTo", ...input }`. Required: `name`, `step`.

### `defineEvent`

```ts
function defineEvent(input: EventInput): SchemaNode
```

Returns `{ "@type": "Event", ...input }`. Required: `name`, `startDate`, `location`.

### `defineRecipe`

```ts
function defineRecipe(input: RecipeInput): SchemaNode
```

Returns `{ "@type": "Recipe", ...input }`. Required: `name`, `image`.

### `defineVideoObject`

```ts
function defineVideoObject(input: VideoObjectInput): SchemaNode
```

Returns `{ "@type": "VideoObject", ...input }`. Required: `name`, `thumbnailUrl`, `uploadDate`.

### `defineImageObject`

```ts
function defineImageObject(input: ImageObjectInput): SchemaNode
```

Returns `{ "@type": "ImageObject", ...input }`. Required: `contentUrl`.

### `defineSoftwareApp`

```ts
function defineSoftwareApp(input: SoftwareAppInput): SchemaNode
```

Returns `{ "@type": "SoftwareApplication", ...input }`. Required: `name`.

### `defineBook`

```ts
function defineBook(input: BookInput): SchemaNode
```

Returns `{ "@type": "Book", ...input }`. Required: `name`, `author`. Takes `aggregateRating` and `review` as `defineProduct` does; each becomes its own node in the graph.

### `defineCourse`

```ts
function defineCourse(input: CourseInput): SchemaNode
```

Returns `{ "@type": "Course", ...input }`. Required: `name`, `description`.

### `defineJobPosting`

```ts
function defineJobPosting(input: JobPostingInput): SchemaNode
```

Returns `{ "@type": "JobPosting", ...input }`. Required: `title`, `description`, `datePosted`, `hiringOrganization`.

### `SchemaNode`

```ts
type SchemaNode = { "@type": string | string[]; "@id"?: string; [key: string]: unknown }
```

One schema.org node, as `useSchemaOrg` takes it.

### `IdentityNode`

```ts
type IdentityNode = SchemaNode & { "@type": "Organization" | "Person" | "LocalBusiness"; name: string }
```

The value of `seo.schemaOrg.identity`. Its `@id` is `<site.url><app.baseURL>#identity`, set by the module. Load errors: `seo.schemaOrg must be a boolean or an object (got "yes")`, `seo.schemaOrg.<key> is not an option`, `seo.schemaOrg.identity must be an object whose @type is Organization, Person or LocalBusiness (got "Thing")`, `seo.schemaOrg.identity.name must be a non-empty string (got "")` and `seo.schemaOrg.identity.@id is set by @hamur/seo; remove it`.

## `@hamur/seo/share`

### `shareLinks`

`shareLinks(input)` returns one share URL per network; no UI library is imported. Each `{…}` is the value through `encodeURIComponent`, and `text` defaults to `title`.

```ts
function shareLinks(input: { url: string; title: string; text?: string; mastodon?: string }): ShareLinks
interface ShareLinks {
  x: string
  facebook: string
  linkedin: string
  bluesky: string
  email: string
  whatsapp: string
  reddit: string
  telegram: string
  mastodon?: string
}
```

| Key        | URL                                                                               |
| ---------- | --------------------------------------------------------------------------------- |
| `x`        | `https://x.com/intent/tweet?url={url}&text={text}`                                |
| `facebook` | `https://www.facebook.com/sharer/sharer.php?u={url}`                              |
| `linkedin` | `https://www.linkedin.com/sharing/share-offsite/?url={url}`                       |
| `bluesky`  | `https://bsky.app/intent/compose?text={text + " " + url}`                         |
| `email`    | `mailto:?subject={title}&body={text + "\n\n" + url}`                              |
| `whatsapp` | `https://wa.me/?text={text + " " + url}`                                          |
| `reddit`   | `https://www.reddit.com/submit?url={url}&title={title}`                           |
| `telegram` | `https://t.me/share/url?url={url}&text={text}`                                    |
| `mastodon` | `https://<mastodon>/share?text={text + " " + url}`, only when `mastodon` is given |

Errors: `shareLinks: url must be absolute (got "/a")` for a `url` that `new URL(url)` refuses or whose scheme is not `http:` or `https:`, and `shareLinks: mastodon must be a host name such as "mastodon.social" (got "https://x")`. A page gets an absolute URL from `useSiteConfig().url` or `useRequestURL()`.

## `@hamur/seo/react`, `@hamur/seo/vue`, `@hamur/seo/preact`, `@hamur/seo/svelte`, `@hamur/seo/solid`, `@hamur/seo/html`

Every entry exports `useSchemaOrg` and `useBreadcrumbItems`, in its library's form. The UI library and its `@hamur/adapter-<library>` are peer dependencies.

### `useSchemaOrg`

```tsx
import { useSchemaOrg } from "@hamur/seo/react"

useSchemaOrg({ "@type": "Article", headline: "A" })
```

`useSchemaOrg(nodes: SchemaNode | SchemaNode[])` adds nodes to the page's schema.org graph. The graph is one `<script type="application/ld+json">` written on every page, with or without a call: its `@graph` holds a `WebSite` (`@id` `<site root>#website`), the identity node when `seo.schemaOrg.identity` is set (`<site root>#identity`), a `WebPage` (`<page url>#webpage`, `isPartOf` the website) and the nodes of the calls, in call order. `<site root>` is `<site.url><app.baseURL>` and the page URL is the canonical URL of `site`.

- A node without an `@id` takes `<page url>#<type in lower case>` (`#article`; a second one of a type `-2`); a `WebSite` takes the website's id, and a `WebPage` or subtype (`AboutPage`, `FAQPage`, …) the web page's, replacing its type.
- An object with an `@type` inside a property moves into the graph and leaves `{ "@id": … }`; it takes `<parent @id>/<property>` (`/<index>` for an array entry) unless it has an `@id`.
- Nodes with one `@id` merge: the later call wins each key whole.
- A node lacking the key gets `isPartOf` (web pages), `publisher` → identity (`WebSite` and articles) and `mainEntityOfPage` → the web page (`Article`, `BlogPosting`, `NewsArticle`, `TechArticle`, `Report`, `ScholarlyArticle`).
- A relative `url`, `image`, `logo`, `item`, `contentUrl`, `thumbnailUrl`, `embedUrl` or `sameAs` becomes absolute; a `Date` becomes its ISO string; an `undefined` value drops its key.
- The script is written through `useHead`'s `jsonLd`, so `<` is escaped, the CSP nonce is on it and a hash policy lists nothing for it. After a client navigation the head holds one graph script, the new page's.

| Library       | Input                                                       | Leaves the graph                 |
| ------------- | ----------------------------------------------------------- | -------------------------------- |
| react, preact | a value; a new value on re-render replaces the call's nodes | on unmount                       |
| vue           | refs and getters anywhere in the value, reactive            | when the setup scope is disposed |
| solid, svelte | a value or a getter, tracked                                | on cleanup / destroy             |
| html          | a value                                                     | with the page                    |

Outside an app it throws `useSchemaOrg() must be called inside a Hamur app`. Without `site.url` no graph is written and `hamur dev` logs once `[seo] schema.org needs site.url for @id URLs; no graph is written`; with `seo.schemaOrg: false` a call does nothing and `hamur dev` logs `[seo] useSchemaOrg is called but seo.schemaOrg is false; no schema.org graph is written`.

### `useBreadcrumbItems`

```tsx
import { useBreadcrumbItems } from "@hamur/seo/react"

const items = useBreadcrumbItems({ hideRoot: false, overrides: [undefined, { label: "Guide" }] })
```

`useBreadcrumbItems(options?)` returns one `BreadcrumbItem` (`{ label: string; to: string | undefined; current: boolean }`) per path prefix of the current route, root first: a `ComputedRef` in vue, an `Accessor` in solid, a plain array in react, preact, svelte and html. On `/docs/getting-started/install` it gives `Home`, `Docs`, `Getting started`, `Install`.

| Option      | Type                                                | Default                                                                                                                                                     |
| ----------- | --------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `hideRoot`  | `boolean`                                           | `false`: `true` drops the root                                                                                                                              |
| `overrides` | `(Partial<BreadcrumbItem> \| false \| undefined)[]` | none: `overrides[i]` applies to the `i`th item of the list as returned (after `hideRoot`); an object merges over it, `false` drops it, `undefined` keeps it |
| `schemaOrg` | `boolean`                                           | `true`: the call adds one `BreadcrumbList`; `false` adds none                                                                                               |

- `label` is the `meta.title` of the page route the prefix matches, else the last segment with `-` as spaces and the first letter in upper case; the root's is its `meta.title`, else `Home`. A `meta.title` is read at build from the page's literal `meta`, so no page module loads; a title that is not a string literal falls back to the segment.
- `to` is the prefix as an app path, localized by `@hamur/i18n` (`/fr/docs/…`), and `undefined` when no page route matches it, so a crumb never links to a 404. Only the last item has `current: true`.
- The `BreadcrumbList` has `@id` `<page url>#breadcrumblist`, one `ListItem` per item (`position` from 1, `name` the label, `item` the absolute URL of `to`, left out when `to` is `undefined`), and the `WebPage` gains `breadcrumb` pointing at it.
- The list follows each navigation: react and preact compute it on each render, vue and solid as a reactive value, html on each page render; svelte returns the array of the call and its node follows the route.

## `@hamur/seo/diagnostics`

Internal: an app never imports it, and any release may change it. The rows of the package's diagnostic codes, `DIAGNOSTICS`, each a `DiagnosticRow` of `hamur/kit`. `hamur`'s CLI and the error pages read them.

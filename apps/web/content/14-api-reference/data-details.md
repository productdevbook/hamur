# Data details

The options, limits and messages behind the [Data](/data) guide. The signatures are in [`hamur/app`](/api-reference/app) and [`@hamur/adapter-<library>`](/api-reference/adapters).

## Options of `useAsyncData` and `useFetch`

| Option          | Meaning                                                                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `server`        | `false` skips the call on the server; the browser makes it                                                                                                                       |
| `lazy`          | does not block rendering or navigation on this data                                                                                                                              |
| `default`       | a function that returns the value of `data` while there is no result                                                                                                             |
| `transform`     | maps the result; the mapped value is stored and sent                                                                                                                             |
| `pick`          | the top-level keys of an object result to keep, after `transform`                                                                                                                |
| `immediate`     | `false` waits for `refresh()` or `execute()`; `status` stays `idle`                                                                                                              |
| `dedupe`        | what `refresh` does while a call is pending: `cancel` (the default) aborts it and starts again, `defer` waits for it                                                             |
| `watch`         | values that call `refresh` when they change; html has no list. Vue's `useFetch` also follows its `url`, `query` and `body`; `watch: false` stops that                            |
| `key`           | `useFetch` only: the store key, instead of the one made from the URL and the options                                                                                             |
| `getCachedData` | `(key, app, { cause })` returns data to use instead of a call, or `undefined` to call; `cause` is `initial`, `refresh:manual`, `refresh:hook` (`router.refresh(key)`) or `watch` |

- Both return `data`, `error`, `status` (`idle`, `pending`, `success` or `error`), `pending`, `refresh()`, `execute()` (the same function) and `clear()`.
- The key of `useAsyncData(fn, input)` is made from the handler and the input. Any other function needs a key first: `useAsyncData("comments", () => $fetch("/api/comments"))`.
- Components with the same key share one call.
- The URL, `query`, `body` and the key may be getters (in Vue also refs). A new value moves the component to the new key.
- The function of a keyed call gets `{ signal, runtimeConfig }`. `signal` aborts when a newer run replaces it, when the entry is cleared and when no component uses the key any more; `runtimeConfig` is what `useRuntimeConfig()` returns.
- After `hamur typegen`, `useFetch("/api/posts/hello").data` has the type of the handler with that `route`.

@include samples/react/comments.tsx

### Keep data between pages

An entry is dropped when no component on screen uses its key, so a page visited again loads again. Return the entry from `getCachedData` to keep it:

@include samples/react/cached-fetch.tsx

`clearAsyncData(app, key?)` of `hamur/app` empties entries, as on logout ([`clearAsyncData`](/api-reference/app#clearasyncdata)).

## Server rendering

| Library                     | How the server waits for the data                 |
| --------------------------- | ------------------------------------------------- |
| React                       | the component suspends while the call runs        |
| Vue, Angular                | the render waits for the call                     |
| Solid, Preact, Svelte, html | the render is repeated until the data has arrived |

- In React, a component behind `Suspense` cannot change the status of the response: the first part of the page has been sent. Use a `load` for that.
- A `useFetch` of a URL that starts with `/` is answered in process, with the request's `cookie` and `authorization` headers. A URL with a host gets neither.
- A `set-cookie` of such an in-process answer is added to the page's response, and later calls of the same request send the cookie. No other header is copied.

### Errors in production

`error` is what you threw with `createError`, with its status, message, `data` and `fatal`. Any other error becomes a 500 `Internal Server Error` without `data`. One with an HTTP status, such as the `FetchError` of another server, keeps that status in `error.status` with the status's text; a page that throws it answers 500. The original is in the server log.

## `load`

The context is listed under [`Loader`](/api-reference/app#loader-loadercontext), with what differs in the browser under [`SharedLoaderContext`](/api-reference/app#sharedloadercontext). The types of one page are its [route types](/typescript).

| Case                                           | What happens                                                                                              |
| ---------------------------------------------- | --------------------------------------------------------------------------------------------------------- |
| a handler sets a status or a cookie, or throws | on the server it shares the page's request, so the page gets that status, cookie, error or redirect       |
| `redirect(to)` returned or thrown              | the visitor goes to `to`; another origin needs `redirect(to, { external: true })`                         |
| any other throw                                | the [error page](/errors)                                                                                 |
| a value that cannot be serialized              | the request fails with a 500. The server log names the path, such as `payload.data["posts-id"].post.save` |
| a static site                                  | `hamur generate` writes the data at build time, and the browser never runs the `load`                     |

### Parent loads

`parent()` is the data of the nearest parent route with a `load`, or `undefined`.

@include samples/forms/app/pages/dashboard/orders.load.ts

N routes that each await `parent()` make N requests in a row in the browser. One handler that returns everything makes one:

@include samples/forms/app/pages/dashboard/summary.load.ts

### Layouts

- A layout's `load` starts with the loads of the page, and `ctx.route` is the matched page.
- It keeps its data between two pages with the same layout while the params and the query (or its `searchKeys`) stay the same. `router.refresh()` runs it again.
- The `load` of the first page with no parent `load` above it gets the layout's data from `parent()`. The page's own `useData()` never has it.

### `searchKeys` and `search`

- `ctx.query`, `ctx.search` and `ctx.url.search` hold only the keys in `searchKeys`.
- It must be an array literal of string literals, else the build fails with [HAMUR_E1025](/errors/HAMUR_E1025).
- A page's `search` schema checks the whole query, so a key it requires must be in `searchKeys`.

### Fill `useAsyncData` from a `load`

`prime(fn, input, value)` stores the answer that `useAsyncData(fn, input)` will read, so the handler does not run twice. `prime(key, value)` does the same for a keyed call. When two loads prime one key, the innermost route wins, and `hamur dev` logs both names.

@include samples/forms/app/pages/posts/[id].load.ts

@include samples/forms/app/pages/posts/[id].tsx

### `serialization`

Export `serialization` from the `load` file to choose what goes into the page. The server's HTML is the same either way.

| `serialization`          | Effect                                                                       |
| ------------------------ | ---------------------------------------------------------------------------- |
| `"always"` (the default) | the data is in the page                                                      |
| `"auto"`                 | the data is in the page when its serialized text has at most 8192 characters |
| `"never"`                | the data is not in the page; the browser runs the `load` before it hydrates  |

Any other value fails the request: `serialization of route "feed" must be "always", "never" or "auto", got "sometimes"`. A `meta.ssr: false` page and a `"never"` page are still written in full into the payload file of a static build.

## Values in the payload

Besides JSON values, these arrive as they were: `Date`, `RegExp`, `URL`, `BigInt`, `Map`, `Set`, typed arrays, errors, and repeated or circular references. What `useData()` returns is read-only; copy it into local state to change it on the page.

## Your own types

`app/transport.ts` teaches the payload a class. It also covers the payload file and the inputs and answers of handlers:

@include samples/api/app-transport-file.ts

An app plugin can register one too, for the page payload only. This is `app/plugins/tag.ts`:

@include samples/api/app-payload-plugin.ts

`encode` returns `false` for a value that is not its type. On the server, `decode` runs on what any client sends as a handler's input, before the handler's `input` schema, so it checks its data and throws for anything else; a throw answers 400 `Invalid function input`. The messages are under [`Transport`](/api-reference/app#transport-definepayloadreducer-definepayloadreviver).

## Refresh keys

| Call or key                                                                  | What it does                                                                                                                                                                    |
| ---------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `router.refresh()`                                                           | runs every `load`, read and `useAsyncData` on screen; adds no history entry and does not scroll                                                                                 |
| `router.refresh(key)`, or a list                                             | runs the `load` files that declared a key, layouts included, and the `useAsyncData` entries of that key                                                                         |
| `router.refresh(fn, input)`, `router.refresh(fn)`, `router.refresh([fn, …])` | runs the [reads](/api-reference/app#reads) and the `useAsyncData` entries of one call of a handler, of all its calls, or of several handlers; of a function of `app/` the reads |
| `ctx.depends(...keys)`                                                       | declares keys, any strings. Handler calls are not recorded, so name them here                                                                                                   |
| `ctx.fetch(url)`                                                             | declares its URL: an app path with its `query` and without `app.baseURL`, any other URL as its `href`                                                                           |
| `ctx.untrack(fn)`                                                            | records nothing that `fn` calls before its first `await`                                                                                                                        |
| a key without `?`                                                            | also matches that URL with any query: `/api/posts` matches `/api/posts?page=2`, not `/api/posts/1`                                                                              |
| a key that nothing declared                                                  | does nothing                                                                                                                                                                    |

Calls in the same tick share one run, and a call during a navigation waits for it. A page that exports [`shouldRefresh`](/api-reference/app#shouldrefreshargs) can keep its data. [`usePoll`](/api-reference/adapters#usepoll-useonline) refreshes on a timer.

## The client data cache

The browser keeps the data of the `load` files it ran, by route and the values of the params and query keys each run read (only the `searchKeys` when there are some). A run that lists `params` or the query, or reads the whole URL, is kept by all of them.

| Setting                                  | Default        | Meaning                                                                                                                      |
| ---------------------------------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------- |
| `app.data.staleTime` or `meta.staleTime` | `0`            | milliseconds an entry is shown without running its `load`; the innermost page's `meta` wins                                  |
| `app.data.gcTime` or `meta.gcTime`       | `300000`       | milliseconds until an entry that is no longer on screen is deleted                                                           |
| `app.data.staleReload`                   | `"background"` | `"background"` shows a stale entry at once and runs the `load` after the navigation; `"blocking"` waits for the `load` first |
| `app.data.refreshOnFocus`                | `false`        | a number of milliseconds: `refresh()` when the tab becomes visible, at most once in that time                                |
| `app.data.refreshOnReconnect`            | `false`        | `true` calls `refresh()` when the browser is online again                                                                    |

- Back and forward show the data the entry showed, fresh or stale, with no request, until `gcTime` after it left the screen or a drop below; a page whose `shouldRefresh` answers `true` (asked with `defaultShouldRefresh: false`) loads instead. A prerendered page's data file is read once per tab.
- A navigation takes a fresh entry first, then a prefetched answer that has arrived, then a stale entry, then runs the `load`. After a prefetched answer nothing loads again; a prefetch still on its way becomes the background load.
- The background load runs the route whose entry is stale and every route with a `load` below it. When one of them has no entry, or a failed route middleware or `search` schema shows a route boundary, the navigation waits for those loads instead.
- The background load commits as `router.refresh()` does: `useRouter().revalidation` is `"loading"` while it runs, it does not scroll and shows no pending state, a redirect is followed, and an error or a 404 shows the error page. The next navigation cancels it. Route middleware runs before the kept data shows and again with the background load; server middleware runs with the calls that load makes.
- The cache holds 100 entries.
- A fresh entry skips the `load`, and with it any redirect or check inside. The handlers still check every call.
- Every entry is dropped by `router.refresh()`, a successful `useAction` or `Form` call of a non-`GET` handler (unless it sets `refresh: false`), a non-`GET` `$fetch`, a GraphQL mutation and a cookie change. `refresh(key)` drops the entries with that key.
- It is off on a static site, where each navigation reads the payload file.

With `app.offlineRetry: true`, a navigation, a prefetch or a `useFetch` that failed on the network waits for the browser to be online. It tries again after 1, 2, 4 … 30 seconds, for up to 5 minutes. Only `GET` and `HEAD` calls are tried again.

## `entries`

A page exports `entries` as a literal array or as one handler imported from `#server`, and says with `meta.dynamicParams: false` that no other path exists. A `load` file may export both instead, `entries` as a list or a function and `dynamicParams` as `export const dynamicParams = false`; one page lists its paths in one of the two places. The rules below are those of both.

The build reads a literal from the text of the page. It calls a handler in process, as it calls the function of a `load` file, with `{ parent }` for a page below one that has `entries`. The handler must be named only by `entries`: it has no address, so `/_hamur/fn/<id>` answers 404, also when a page imports it, and calling it in the browser throws [HAMUR_E3085](/errors/HAMUR_E3085).

The build asks for the list once and writes one page for each set of params. `hamur dev` asks for it only for a page with `dynamicParams: false`, each time the page is asked for. The types are under [`Entries`](/api-reference/app#entries-entries-dynamicparams).

| Case                                                                                                                       | Rule                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the params of a set                                                                                                        | a string for `:id`, a string or `undefined` for `:id?`, a string array for `**:path`                                                                                                                                                                                 |
| a child of a page that has `entries`                                                                                       | called once for each parent set, as `entries({ parent })`; returns only its own params. A literal list is taken for every parent set                                                                                                                                 |
| `dynamicParams: true` (the default)                                                                                        | a path that is not listed renders on request                                                                                                                                                                                                                         |
| `dynamicParams: false`                                                                                                     | a path that is not listed answers 404 `Page Not Found: /posts/c`, also in the browser, and the build does not follow links to it, nor write it for `prerenderRoutes()`, unless a server route answers the path. On the `static` preset the host's `404.html` answers |
| the browser's code                                                                                                         | has neither the list nor `dynamicParams`, nor the imports only they used, nor the id of the handler                                                                                                                                                                  |
| `prerender: false`, `prerender.ignore`                                                                                     | win over a set                                                                                                                                                                                                                                                       |
| a name in a `searchParam()` of the reads of the page, a page above it or its layout; a key of a `load` file's `searchKeys` | a query value beside the params, a string or a string array; the page is written once per set of params, and each query's data as `<path>/_search/<name>/_payload.json`                                                                                              |
| a page without params                                                                                                      | may list queries alone                                                                                                                                                                                                                                               |

The browser knows the sets of a page with `dynamicParams: false` from a file below `app.buildAssetsDir`, which anyone can read. Where a [`basicAuth` or `ipRestriction` rule](/route-rules) may cover one of the page's paths, the build writes no such file unless the same rule covers it too. A link to that page then loads a document, so the server applies the rule and answers the 404 of a path that is not listed. A change of the query, the hash or a child page under the params the document was opened with stays in the app, and neither a link's `prefetch`, `router.prefetch` nor the speculation rules fetch the page ahead. The build cannot read any other guard: the sets of a page guarded by middleware or `authorize()` alone are in the public file.
A `load` file may export `entries` without a `load`. The build logs `Prerender entries of /posts/:id: /posts/hello, /posts/second`, or `Prerender entries of /docs/:component: 70 paths, 490 queries` when the entries list queries. On the `static` preset an entry's query is a warning, `entries of app/pages/docs/[component].load.ts lists a query, which the static preset does not read: it reads a page's file for every query`, and writes no file; for the `entries` of a page it ends `: a page has one file there, that of its path`. A page that no set and no link reaches is reported by `prerender.onUnseenRoutes` ([Route rules](/route-rules)).

| Mistake                                                                                                                                                                                                                                     | Build error                                                                                                                                                                                                               |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a missing param                                                                                                                                                                                                                             | `entries of app/pages/blog/[slug].load.ts returned an entry without "slug"`                                                                                                                                               |
| an unknown param                                                                                                                                                                                                                            | `entries of app/pages/blog/[slug].load.ts returned "slg", which /blog/:slug does not have`                                                                                                                                |
| a value of the wrong type                                                                                                                                                                                                                   | `entries of app/pages/blog/[slug].load.ts returned "slug": 3; a param is a string`                                                                                                                                        |
| a matcher refuses a value                                                                                                                                                                                                                   | `entries of app/pages/items/[id=integer].load.ts returned "id": "x", which the matcher "integer" refuses`                                                                                                                 |
| not an array                                                                                                                                                                                                                                | `entries of app/pages/blog/[slug].load.ts must return an array of params (got object)`                                                                                                                                    |
| nothing to list: no param and no query key                                                                                                                                                                                                  | [HAMUR_E1048](/errors/HAMUR_E1048)                                                                                                                                                                                        |
| an `entries` of a page that is neither a literal array nor a handler of `#server`, a handler with a `route` or one that `reads`, an MCP endpoint, a JSON-RPC route or a GraphQL resolver names, or a list that other code of the page reads | [HAMUR_E1506](/errors/HAMUR_E1506)                                                                                                                                                                                        |
| `dynamicParams` or `generateStaticParams` as an export of a page                                                                                                                                                                            | [HAMUR_E1032](/errors/HAMUR_E1032)                                                                                                                                                                                        |
| a name that is neither                                                                                                                                                                                                                      | `entries of app/pages/archive/[year].tsx returned "size", which is neither a param of /archive/:year nor a searchParam of its reads (page)`; of a `load` file, `nor a key of its searchKeys (framework)`                  |
| a query no read takes                                                                                                                                                                                                                       | `entries of app/pages/blog/[slug].tsx lists the query "page", but no read of the page or its layout takes searchParam("page"), so the browser would never look for that file`                                             |
| a query value of the wrong type                                                                                                                                                                                                             | `entries of app/pages/docs/[component].load.ts returned "framework": 3; a query value is a string or an array of strings`                                                                                                 |
| a query, a loader without `searchKeys`                                                                                                                                                                                                      | `entries of app/pages/docs/[component].load.ts lists the query "framework", but app/layouts/default.load.ts declares no searchKeys, so a URL with a query still runs load; export searchKeys = [] there if it reads none` |
| a query name over 200 characters                                                                                                                                                                                                            | `entries of app/pages/docs/[component].load.ts returned a query of 241 characters for /docs/dialog; a payload file's name is at most 200`                                                                                 |
| a param value `_search`                                                                                                                                                                                                                     | `Prerender path /docs/_search holds the segment _search, which names the folder of a page's query files`                                                                                                                  |
| a query key with the name of a param                                                                                                                                                                                                        | [HAMUR_E1361](/errors/HAMUR_E1361)                                                                                                                                                                                        |
| the Next.js name                                                                                                                                                                                                                            | [HAMUR_E1072](/errors/HAMUR_E1072)                                                                                                                                                                                        |
| `dynamicParams` that is not a literal                                                                                                                                                                                                       | [HAMUR_E1026](/errors/HAMUR_E1026)                                                                                                                                                                                        |
| `dynamicParams` without `entries`                                                                                                                                                                                                           | [HAMUR_E1073](/errors/HAMUR_E1073)                                                                                                                                                                                        |

## Prerender a page without params

- `meta.rules` is a route rule for the page's own path. A rule in `hamur.config.ts` on the same pattern wins over it.
- There is no `meta.prerender`: it fails with [HAMUR_E1051](/errors/HAMUR_E1051).
- On a server preset, `prerender.staticPages: true` writes every page whose layouts, parents and page have no `load` and no `reads`.

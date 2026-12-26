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
- `useFetch` makes its key from the URL and the options. A `URLSearchParams` body counts as its pairs, and a `FormData` body as its pairs with each file as name, size, type and `lastModified`. The content of a `Blob`, a stream or a buffer cannot be read at once, so such a call needs `key`, else it throws [HAMUR_E3087](/errors/HAMUR_E3087).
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

- In React, a component behind `Suspense` cannot change the status of the response: the first part of the page has been sent. Use a [read](/data) for that.
- A `useFetch` of a URL that starts with `/` is answered in process, with the request's `cookie` and `authorization` headers. A URL with a host gets neither.
- A `set-cookie` of such an in-process answer is added to the page's response, and later calls of the same request send the cookie. No other header is copied.

### Errors in production

`error` is what you threw with `createError`, with its status, message, `data` and `fatal`. Any other error becomes a 500 `Internal Server Error` without `data`. One with an HTTP status, such as the `FetchError` of another server, keeps that status in `error.status` with the status's text; a page that throws it answers 500. The original is in the server log.

## Reads

What `read`, `param` and `searchParam` take, and the order in which reads start and end, is under [`reads`](/api-reference/app#reads).

| Case                              | What happens                                                                         |
| --------------------------------- | ------------------------------------------------------------------------------------ |
| a handler sets a cookie or throws | the document of the page has that cookie, error or redirect                          |
| a handler answers `redirect(to)`  | the visitor goes to `to`; another origin needs `redirect(to, { external: true })`    |
| any other throw                   | the [error page](/errors), or the nearest [route boundary](/errors#route-boundaries) |
| a value that cannot be serialized | the request fails with a 500. The server log names the path                          |
| a static site                     | `hamur generate` writes the data at build time, and the browser reads that file      |

### The headers of the page

A component sets a header from the data with [`useResponseHeader`](/api-reference/app#setresponsestatus-useresponseheader), and `meta.rules` sets one that does not depend on it. A handler writes cookies, `vary` and headers of its own on the page too, but not those that describe its own answer, such as `cache-control`: see [what goes on the document](/api-reference/app#read-param-searchparam-read-reads-readsource-readinput-readcontext-dataof).

### The head of the page

`useHead` in the component takes the values of `useData(reads)`: see [Head](/head).

### Parent loads

All reads of a page start together, and none gets the data of another. Where one needs it, its handler calls the other handler, which runs once in a request:

@include samples/forms/server/dashboard.ts

A component below a page or a layout shows their data with `useData` and the `reads` of that file:

@include samples/forms/app/pages/dashboard/summary.tsx

### Share a read with a component

A component that calls `useAsyncData(getPost, { id })` with the handler and the input of a read on screen takes the value of the read, and nothing is sent:

@include samples/forms/app/pages/posts/[id].tsx

### Keep data out of the page

The value of every read is in the payload, so a handler returns what the page shows and no more. A value the visitor asks for later is a `useAsyncData` with `immediate: false`. A text the browser only shows, and never works with, belongs on an [island page](/rendering-modes#island-pages), whose payload holds only what its islands use.

## Values in the payload

Besides JSON values, these arrive as they were: `Date`, `RegExp`, `URL`, `BigInt`, `Map`, `Set`, typed arrays, errors, and repeated or circular references. What `useData()` returns is read-only; copy it into local state to change it on the page.

## Your own types

`app/transport.ts` teaches the payload a class. It also covers the payload file and the inputs and answers of handlers:

@include samples/api/app-transport-file.ts

An app plugin can register one too, for the page payload only. This is `app/plugins/tag.ts`:

@include samples/api/app-payload-plugin.ts

`encode` returns `false` for a value that is not its type. On the server, `decode` runs on what any client sends as a handler's input, before the handler's `input` schema, so it checks its data and throws for anything else; a throw answers 400 `Invalid function input`. The messages are under [`Transport`](/api-reference/app#transport-definepayloadreducer-definepayloadreviver).

## Refresh keys

| Call                                     | What it does                                                                                                |
| ---------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `router.refresh()`                       | runs every read and `useAsyncData` on screen; adds no history entry and does not scroll                     |
| `router.refresh(fn)`                     | runs the reads and the `useAsyncData` entries of every call of a handler; of a function of `app/` the reads |
| `router.refresh(fn, input)`              | those of the call with that input                                                                           |
| `router.refresh([fn, …])`                | those of several functions                                                                                  |
| `router.refresh(key)`, or a list of keys | runs the `useAsyncData` and `useFetch` entries of that key                                                  |
| a key or a function that nothing uses    | does nothing                                                                                                |

Calls in the same tick share one run, and a call during a navigation waits for it. A page that exports [`shouldRefresh`](/api-reference/app#shouldrefreshargs) can keep its data. [`usePoll`](/api-reference/adapters#usepoll-useonline) refreshes on a timer.

## The client data cache

The browser keeps the value of each read by its handler and input.

| Setting                                  | Default        | Meaning                                                                                                         |
| ---------------------------------------- | -------------- | --------------------------------------------------------------------------------------------------------------- |
| `app.data.staleTime` or `meta.staleTime` | `0`            | milliseconds a value is shown without a call; the innermost page's `meta` wins                                  |
| `app.data.gcTime` or `meta.gcTime`       | `300000`       | milliseconds until a value that is no longer on screen is deleted                                               |
| `app.data.staleReload`                   | `"background"` | `"background"` shows a stale value at once and reads it again after the navigation; `"blocking"` reads it first |
| `app.data.refreshOnFocus`                | `false`        | a number of milliseconds: `refresh()` when the tab becomes visible, at most once in that time                   |
| `app.data.refreshOnReconnect`            | `false`        | `true` calls `refresh()` when the browser is online again                                                       |

- Back and forward show the values the entry showed, fresh or stale, with no request, until `gcTime` after it left the screen or a drop below; a page whose `shouldRefresh` answers `true` (asked with `defaultShouldRefresh: false`) reads again instead. A prerendered page's data file is read once per tab.
- A navigation sends only the reads whose value it does not hold. One that a prefetch has sent is taken from it.
- A stale value that is read again after the page shows changes the page when its answer is there. `useRouter().revalidation` stays `"idle"`, route middleware does not run again, and the page does not scroll. A redirect is followed and a 404 shows the error page.
- `useRouter().revalidation` is `"loading"` while a refresh runs: `refresh()`, a form or a handler that refreshes the page, [`usePoll`](/api-reference/adapters#usepoll-useonline), `refreshOnFocus` and `refreshOnReconnect`.
- The cache holds 100 entries.
- A fresh value skips the call of its handler, and with it any redirect or check inside. A page that must be guarded on every visit has [route middleware](/api-reference/routing-details#route-middleware).
- Every value is dropped by `router.refresh()`, a successful `useAction` or `Form` call of a non-`GET` handler (unless it sets `refresh: false`), a non-`GET` `$fetch`, a GraphQL mutation and a cookie change. `refresh(fn)` drops the values of that function.
- On a static site a navigation reads the payload file of the page.

With `app.offlineRetry: true`, a navigation, a prefetch or a `useFetch` that failed on the network waits for the browser to be online. It tries again after 1, 2, 4 … 30 seconds, for up to 5 minutes. Only `GET` and `HEAD` calls are tried again.

## `entries`

A page exports `entries` as a literal array or as one handler imported from `#server`, and says with `meta.dynamicParams: false` that no other path exists.

The build reads a literal from the text of the page. It calls a handler in process, with `{ parent }` for a page below one that has `entries`. The handler must be named only by `entries`: it has no address, so `/_hamur/fn/<id>` answers 404, also when a page imports it, and calling it in the browser throws [HAMUR_E3085](/errors/HAMUR_E3085).

The build asks for the list once and writes one page for each set of params. `hamur dev` asks for it only for a page with `dynamicParams: false`, each time the page is asked for. The types are under [`Entries`](/api-reference/app#entries-entries-dynamicparams).

| Case                                                                                | Rule                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| the params of a set                                                                 | a string for `:id`, a string or `undefined` for `:id?`, a string array for `**:path`                                                                                                                                                                                 |
| a child of a page that has `entries`                                                | called once for each parent set, as `entries({ parent })`; returns only its own params. A literal list is taken for every parent set                                                                                                                                 |
| `dynamicParams: true` (the default)                                                 | a path that is not listed renders on request                                                                                                                                                                                                                         |
| `dynamicParams: false`                                                              | a path that is not listed answers 404 `Page Not Found: /posts/c`, also in the browser, and the build does not follow links to it, nor write it for `prerenderRoutes()`, unless a server route answers the path. On the `static` preset the host's `404.html` answers |
| the browser's code                                                                  | has neither the list nor `dynamicParams`, nor the imports only they used, nor the id of the handler                                                                                                                                                                  |
| `prerender: false`, `prerender.ignore`                                              | win over a set                                                                                                                                                                                                                                                       |
| a name in a `searchParam()` of the reads of the page, a page above it or its layout | a query value beside the params, a string or a string array; the page is written once per set of params, and each query's data as `<path>/_search/<name>/_payload.json`                                                                                              |
| a page without params                                                               | may list queries alone                                                                                                                                                                                                                                               |

The browser knows the sets of a page with `dynamicParams: false` from a file below `app.buildAssetsDir`, which anyone can read. The page carries a hash of the public lists so a change of entries gives the files new URLs even when the client code stays the same. Where a [`basicAuth` or `ipRestriction` rule](/route-rules) may cover one of the page's paths, the build writes no such file unless the same rule covers it too. A link to that page then loads a document, so the server applies the rule and answers the 404 of a path that is not listed. A change of the query, the hash or a child page under the params the document was opened with stays in the app, and neither a link's `prefetch`, `router.prefetch` nor the speculation rules fetch the page ahead. The build cannot read any other guard: the sets of a page guarded by middleware or `authorize()` alone are in the public file.

The build logs `Prerender entries of /posts/:id: /posts/hello, /posts/second`, or `Prerender entries of /docs/:component: 70 paths, 490 queries` when the entries list queries. On the `static` preset an entry's query is a warning, `entries of app/pages/docs/[component].tsx lists a query, which the static preset does not read: a page has one file there, that of its path`, and writes no file. A page that no set and no link reaches is reported by `prerender.onUnseenRoutes` ([Route rules](/route-rules)).

| Mistake                                                                                                                                                                                                                                     | Build error                                                                                                                                                                   |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| a missing param                                                                                                                                                                                                                             | `entries of app/pages/blog/[slug].tsx returned an entry without "slug"`                                                                                                       |
| an unknown param                                                                                                                                                                                                                            | `entries of app/pages/blog/[slug].tsx returned "slg", which /blog/:slug does not have`                                                                                        |
| a value of the wrong type                                                                                                                                                                                                                   | `entries of app/pages/blog/[slug].tsx returned "slug": 3; a param is a string`                                                                                                |
| a matcher refuses a value                                                                                                                                                                                                                   | `entries of app/pages/items/[id=integer].tsx returned "id": "x", which the matcher "integer" refuses`                                                                         |
| not an array                                                                                                                                                                                                                                | `entries of app/pages/blog/[slug].tsx must return an array of params (got object)`                                                                                            |
| nothing to list: no param and no query key                                                                                                                                                                                                  | [HAMUR_E1048](/errors/HAMUR_E1048)                                                                                                                                            |
| an `entries` of a page that is neither a literal array nor a handler of `#server`, a handler with a `route` or one that `reads`, an MCP endpoint, a JSON-RPC route or a GraphQL resolver names, or a list that other code of the page reads | [HAMUR_E1506](/errors/HAMUR_E1506)                                                                                                                                            |
| `dynamicParams` or `generateStaticParams` as an export of a page                                                                                                                                                                            | [HAMUR_E1032](/errors/HAMUR_E1032)                                                                                                                                            |
| a name that is neither                                                                                                                                                                                                                      | `entries of app/pages/archive/[year].tsx returned "size", which is neither a param of /archive/:year nor a searchParam of its reads (page)`                                   |
| a query no read takes                                                                                                                                                                                                                       | `entries of app/pages/blog/[slug].tsx lists the query "page", but no read of the page or its layout takes searchParam("page"), so the browser would never look for that file` |
| a query value of the wrong type                                                                                                                                                                                                             | `entries of app/pages/docs/[component].tsx returned "framework": 3; a query value is a string or an array of strings`                                                         |
| a query name over 200 characters                                                                                                                                                                                                            | `entries of app/pages/docs/[component].tsx returned a query of 241 characters for /docs/dialog; a payload file's name is at most 200`                                         |
| a param value `_search`                                                                                                                                                                                                                     | `Prerender path /docs/_search holds the segment _search, which names the folder of a page's query files`                                                                      |
| a query key with the name of a param                                                                                                                                                                                                        | [HAMUR_E1361](/errors/HAMUR_E1361)                                                                                                                                            |
| `dynamicParams` that is not a literal                                                                                                                                                                                                       | [HAMUR_E1026](/errors/HAMUR_E1026)                                                                                                                                            |
| `dynamicParams` without `entries`                                                                                                                                                                                                           | [HAMUR_E1073](/errors/HAMUR_E1073)                                                                                                                                            |

## Prerender a page without params

- `meta.rules` is a route rule for the page's own path. A rule in `hamur.config.ts` on the same pattern wins over it.
- There is no `meta.prerender`: it fails with [HAMUR_E1051](/errors/HAMUR_E1051).
- On a server preset, `prerender.staticPages: true` writes every page whose layouts, parents and page have no `reads`.

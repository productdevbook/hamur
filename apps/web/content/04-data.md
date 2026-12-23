# Data

A page names the data it needs, and Hamur has it ready before the page shows.

Write a function on the server. Create `server/books.ts`:

@include samples/forms/server/books.ts

Export it from `server/index.ts` with `export { listBooks } from "./books.ts"`. Then name it in the page's `reads`:

@include samples/forms/app/pages/books/index.tsx

The server calls `listBooks` and sends the page with the books in it. The browser does not ask for them again. When the visitor comes to the page by a link, the browser calls `listBooks` over HTTP. The page is the same for both.

A function like `listBooks` is called a [handler](/handlers), and each entry of `reads` is a read. `useData(reads)` gives the data by name, with the types of your handlers.

> The samples are React. [UI libraries](/adapters) shows the same calls in Vue, Svelte, Solid, Preact, Angular, Qwik and plain HTML.

## Load one item

A handler can take an input. This one takes a city:

@include samples/forms/server/forecast.ts

The page gives the input as the second argument of `read`. `param("city")` stands for the `[city]` of the file name, so going from `/forecast/rome` to `/forecast/oslo` reads the new city:

@include samples/forms/app/pages/forecast/[city].tsx

`param` takes the name as the file name writes it: `param("id")`, `param("...slug")` for a list, `param("lang?")` for one that may be missing.

## Read the query

`searchParam("q")` stands for `?q=` of the URL:

@include samples/forms/server/search.ts

@include samples/forms/app/pages/books/search.tsx

The read runs again when `q` changes. A key that no read names, such as `?tab=`, loads nothing. Name each key you need; the whole query cannot be an input.

The value is a string, or `undefined` when the URL has none. A page with a [`search` schema](/api-reference/routing-details#search-params) gives the converted value: write its type, as in `searchParam<number>("page")`.

Anything else in an input is a literal: `read(listPosts, { limit: 10, tag: param("tag") })`. The build reads the declaration without running it, so a constant, a spread or a function written in place is an [error](/errors/HAMUR_E1499). A value that is not in the URL, such as who the visitor is, belongs in the handler: it reads the request itself.

## Not found, redirects and errors

The page waits for its reads, so a handler can decide what the visitor gets:

@include samples/forms/server/book.ts

`/books/unknown` is a 404 with your [error page](/errors), and `/books/emma-1815` answers with the redirect and its status. An error that is not yours is a 500. A click on a link does the same without a new document.

A handler can also set cookies and headers: they are on the answer of the page, except the headers that describe the handler's own answer, such as `cache-control`, `etag` and `content-type`. So `cache-control: max-age=60` in a handler says nothing of the page, while `private` or `no-store` there keeps the page out of every cache. Say how long a page may be cached in its [route rule](/route-rules), not in a handler.

## Data the page does not wait for

`{ lazy: true }` sends the page first and the value after it:

@include samples/forms/app/pages/books/[id].tsx

A lazy read is a promise, and `Await` shows it. Its error goes to the `error` of the `Await`, and it cannot change the status of the page. See [streaming](/islands-and-streaming#deferred-values).

## Layouts and slots

A layout has reads of its own. This one is in `app/layouts/admin.tsx`:

@include samples/forms/app/layouts/admin.tsx

So have a `(group)` layout, a page with pages below it, and a page in a [slot](/api-reference/routing-details#slots). They all start together, and the data of a layout stays while the visitor moves between its pages. A layout may take a `param` only when every page that uses it has it.

A component that needs the data of the page or layout above it imports those `reads`:

@include samples/forms/app/pages/dashboard/summary.tsx

### When one read needs another

All reads of a page start at once, so none can use the result of another. Make one handler that calls the other:

@include samples/forms/server/dashboard.ts

`listOrders` calls `getAccount` itself. During one request a `GET` handler runs once per input, so the layout's read of `getAccount` and this call are one run. The browser makes one request instead of two in a row.

A handler that has nothing to read, because a key is missing for example, answers with an empty value.

### A read does not guard a page

Anyone can call a handler by its URL. Check who may see the data in the handler. [Sessions and security](/sessions-and-security) shows how to protect a whole page.

## Reload the data

`useRouter().refresh()` runs every read on the page again. Give it a handler to run only the reads of that one:

@include samples/forms/app/pages/feed.tsx

`refresh([getPost, listPosts])` runs those of several, and `refresh(getPost, { id })` the one with that input. After a [form](/forms-and-login) changed something, the page reloads its data without a call from you.

## The client data cache

By default a click on a link to a page you have seen shows the kept data at once and reads it again in the background; the page then updates with the new data. `staleTime` skips that for a while: the page above sets 30 seconds, so going away and back within that time reads nothing. To wait for the new data before the page shows, set [`app.data.staleReload`](/api-reference/configuration-details#appdatastalereload) to `"blocking"`.

Back and forward are different: they show the page as you left it, with no request, for up to `gcTime` (five minutes) after you left it, unless a form, a server function, `refresh()` or a cookie change made its data old. A page that must read again on back exports `shouldRefresh`.

Set it in a page's `meta`, or for every page with `app.data.staleTime`. See [the cache settings](/api-reference/data-details#the-client-data-cache).

A value is kept by its handler and its input. A layout that reads `param("lang")` keeps its data while the visitor moves between pages of one language.

## Data in a component

A component below the page can ask for data itself, with a handler and its input:

@include samples/forms/app/pages/books/count.tsx

`data` is `undefined` until the answer is there, and `error` is set when the handler throws; the page does not take its status from it. When the page already reads that handler with the same input, the component takes the page's value and sends nothing. Use it for data that depends on what the visitor does on the page, or for a component that many pages show. The input can be a function of the state: `useAsyncData(getForecast, () => ({ city }))` loads again when `city` changes. A [Markdown or MDX page](/markdown#mdx-pages) has no reads, so its data comes from a component this way.

### Call another service with `useFetch`

`useFetch` takes a URL. Use it for an API that is not part of your app:

@include samples/react/authors.tsx

The answer is sent to the browser with the page, so fetch only what the visitor may read. When a call needs a secret key, make it in a handler.

> `useFetch` and `useAsyncData` take options such as `default`, `lazy` and `watch`: see [all options](/api-reference/data-details#options-of-useasyncdata-and-usefetch).

### Load data in the browser only

Some data exists only in the browser. Give the call a name, your own function and `server: false`:

@include samples/react/window-size.tsx

The server skips the call, and the browser makes it after the page loads.

## Data without a server

An app that calls the API of another server, such as a static site, a single-page app or the web view of a native shell, has no handler to name. Its reads take a function of `app/`:

@include samples/react/app-function-read.tsx

The function gets its input and a [`ReadContext`](/api-reference/app#read-param-searchparam-read-reads-readsource-readinput-readcontext-dataof): `signal` ends the request when the visitor leaves, and `runtimeConfig` is what `useRuntimeConfig()` returns. The rest is as with a handler: the page waits, `createError` sets the status, `redirect` redirects, `refresh(fetchStock)` runs it again.

- It runs on the server for a document and at the build, and in the browser after a click. Its code is in the browser's bundle, so it holds no secret.
- It has no request: the visitor's cookies are not sent on.
- On the server a `fetch` needs an absolute URL.
- It can also [`rewrite()`](/api-reference/app#rewrite-isrewrite-hamurrewrite) to another page, which a handler cannot.

With a server of your own, write a handler: it keeps the key of the API and the code out of the browser.

## What goes into the payload

The payload is the data the server sends along with the page. It can hold plain values, and also `Date`, `Map`, `Set`, `URL` and `BigInt`. It cannot hold functions or instances of your own classes, unless you [teach it your class](/api-reference/data-details#your-own-types).

All of a read's value is in the page, so a handler returns only what the page shows. When the browser needs the HTML and not the data, make the page an [island page](/rendering-modes#island-pages): its payload holds only what its islands use.

## Prerender a page

A prerendered page is written once, at build time, and served as a file:

@include samples/rules/app/pages/pricing.tsx

A link to that page reads the data the build wrote and calls no handler. `refresh()` calls it, and so does a URL with a query that a `searchParam()` of the page names, unless `entries` lists that query. See [Navigating to a prerendered page](/route-rules#navigating-to-a-prerendered-page).

When two or more prerendered pages hold the same value of a read byte for byte, and it is 1 KB or more, such as a layout's navigation tree, the build writes it once as a [shared part](/route-rules#navigating-to-a-prerendered-page), and every page gets the same object for it while the browser keeps that part, among the last 32 it read. A `useMemo` on that value then does not run again on the next page. A value under 1 KB, a value of one page, the value of a `lazy` read, a value that holds an object another value of the page also holds, a part the browser has dropped, and every value of a page with a `lazy` read or a deferred value on a direct visit (its document carries all its data) give a new object. Treat shared data as read-only: it is not frozen, and a change you make to it shows on every page that shares it. Copy it before you change it.

### Pages to prerender with `entries` and `dynamicParams`

For a page such as `articles/[id].tsx`, the build has to know the ids. The page lists them in `entries`, here with a handler of `server/`:

@include samples/rules/app/pages/articles/[id].tsx

@include samples/forms/server/post-params.ts

The build calls that handler, and nothing else does. It has no address: a request for it answers 404, its id is not in the browser's code, and a call in the browser throws [HAMUR_E3085](/errors/HAMUR_E3085). It can have no `route`, be in no `reads`, and be handed on by no MCP endpoint, JSON-RPC route or GraphQL resolver ([HAMUR_E1506](/errors/HAMUR_E1506)). When the browser needs the list too, write a second handler over the same function.

The build takes `entries` out of the page, the source map included, so other code of the page and a template cannot read it. Give what the page shows a name of its own. A `.svelte` page exports `entries` from `<script module>`, a `.vue` page from a `<script>` block beside `<script setup>`; the other block is [HAMUR_E1506](/errors/HAMUR_E1506). An `.mdx` page [exports it too](/markdown#mdx-pages) and sets `dynamicParams` in its frontmatter; a `.md` page has no exports, so it lists no paths.

`meta.dynamicParams: false` answers every other id with a 404. Leave it out to render those on request. The browser then knows the listed ids from [a public file](/api-reference/data-details#entries), unless an access rule covers the page.

A short list is a literal in the page. An entry may also carry a query value that a `searchParam()` of the page's reads takes. The page is still written once per set of params, and the build writes the data of each query as its own file, which a link with that query reads:

@include samples/rules/app/pages/archive/[year].tsx

See [the rules for `entries`](/api-reference/data-details#entries).

## Which one to use

| The page needs                                    | Use                                         |
| ------------------------------------------------- | ------------------------------------------- |
| data it shows, or that decides a 404 or redirect  | `reads` with a handler                      |
| data that may come after the page                 | a read with `{ lazy: true }`                |
| data of an API, in an app with no server          | `reads` with a function of `app/`           |
| data for one component, or that follows its state | `useAsyncData(handler, input)`              |
| an answer of another service                      | `useFetch(url)`                             |
| data that only the browser has                    | `useAsyncData(name, fn, { server: false })` |

An app that still has `x.load.ts` files moves them to reads with [`hamur upgrade --fix`](/cli#from-loadts-to-reads).

Edge cases, limits and messages are in [Data details](/api-reference/data-details).

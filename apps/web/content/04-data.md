# Data

A page gets its data from functions you write on the server.

Create `server/books.ts`:

@include samples/forms/server/books.ts

Export it from `server/index.ts` with `export { listBooks } from "./books.ts"`. Then call it in a page:

@include samples/forms/app/pages/books/index.tsx

The books are in the HTML the server sends, and the browser does not load them again. A function like `listBooks` is called a [handler](/handlers).

> The samples are React. [UI libraries](/adapters) shows the same calls in Vue, Svelte, Solid, Preact, Angular and plain HTML.

## Load one item

A handler can take an input. This one takes a city:

@include samples/forms/server/forecast.ts

Pass the input as the second argument. Written as a function, it follows the URL: going from `/forecast/rome` to `/forecast/oslo` loads the new city.

@include samples/forms/app/pages/forecast/[city].tsx

`data` is `undefined` until the answer is there. `error` is set when the handler throws.

## Reload the data

`refresh` calls the handler again:

@include samples/forms/app/pages/books/count.tsx

To reload everything on the page, call `useRouter().refresh()`. `refresh(getPost)` reloads what one handler gave, and `refresh([getPost, listPosts])` what several did. After a [form](/forms-and-login) changed something, the page reloads its data without a call from you.

## Call another service with `useFetch`

`useFetch` takes a URL. Use it for an API that is not part of your app:

@include samples/react/authors.tsx

The answer is sent to the browser with the page, so fetch only what the visitor may read. When a call needs a secret key, make it in a handler.

> `useFetch` and `useAsyncData` take options such as `default`, `lazy` and `watch`: see [all options](/api-reference/data-details#options-of-useasyncdata-and-usefetch).

## Load data in the browser only

Some data exists only in the browser. Give the call a name, your own function and `server: false`:

@include samples/react/window-size.tsx

The server skips the call, and the browser makes it after the page loads.

## Load data before the page renders

Use a `load` when the data decides what the visitor gets: the page, a "not found" or a redirect. It is in a file next to the page. For `books/[id].tsx` that is `books/[id].load.ts`:

@include samples/forms/app/pages/books/[id].load.ts

The page reads the result with `useData()`:

@include samples/forms/app/pages/books/[id].tsx

### `x.load.ts`

A `load` runs on the server for the first page, and in the browser when the visitor clicks a link. So it calls handlers and holds no server code itself. It gets the URL's `params` and `search`, a `fetch` and [more](/api-reference/app#loader-loadercontext).

> Write `satisfies Load`, not `: Load`. Only `satisfies` keeps the type of your data.

A page can also name the handlers it shows in [`reads`](/api-reference/app#reads), with no load file. [`hamur upgrade --fix`](/cli#from-loadts-to-reads) moves the load files of an app there.

### A `load` does not guard anything

A visitor can skip a `load`, because it runs in their browser. Check who may see the data in the handler. [Sessions and security](/sessions-and-security) shows how to protect a whole page.

### Layout loads

A layout can have a `load` too. This one is in `app/layouts/admin.load.ts`:

@include samples/forms/app/layouts/admin.load.ts

The layout reads it with `useData()`, as a page does:

@include samples/forms/app/layouts/admin.tsx

### Search keys

A `load` runs again when the query of the URL changes. Export `searchKeys` to name the keys that matter. With `export const searchKeys = ["page"]`, a change of `?tab=` loads nothing.

`searchKeys` is a promise the runtime keeps: the `load` sees only those keys. So when every `load` file of a page and of each layout declares them (`[]` for none), a prerendered page is read from a file for each query its `entries` lists, and a link with any other value runs `load`. See [Navigating to a prerendered page](/route-rules#navigating-to-a-prerendered-page).

### A chain of loads costs round trips

All `load` files of a page start together. One that awaits `parent()`, the data of the page above it, has to wait for that page's request. When you need both, [return them from one handler](/api-reference/data-details#parent-loads).

## Refreshing by key

Give the data of a `load` a name with `depends`:

@include samples/forms/app/pages/feed.load.ts

`router.refresh("posts:list")` then runs that `load` again and leaves the others alone:

@include samples/forms/app/pages/feed.tsx

## The client data cache

By default a click on a link to a page you have seen shows the kept data at once and loads it again in the background; the page then updates with the new data. `staleTime` skips that load for a while: the page above sets 30 seconds, so going away and back within that time loads nothing. To wait for the new data before the page shows, set [`app.data.staleReload`](/api-reference/configuration-details#appdatastalereload) to `"blocking"`.

Back and forward are different: they show the page as you left it, with no request, for up to `gcTime` (five minutes) after you left it, unless a form, a server function, `refresh()` or a cookie change made its data old. A page that must load again on back exports `shouldRefresh`.

Set it in a page's `meta`, or for every page with `app.data.staleTime`. See [the cache settings](/api-reference/data-details#the-client-data-cache).

A `load` runs again only when a param or query key it read has changed: a layout that reads `params.lang` keeps its data while the visitor moves between pages of one language. Anything that lists `params` or the query, or reads the whole URL, counts as reading all of it.

## What goes into the payload

The payload is the data the server sends along with the page. It can hold plain values, and also `Date`, `Map`, `Set`, `URL` and `BigInt`. It cannot hold functions or instances of your own classes, unless you [teach it your class](/api-reference/data-details#your-own-types).

A `load` can also [keep its data out of the page](/api-reference/data-details#serialization).

## Prerender a page

A prerendered page is written once, at build time, and served as a file:

@include samples/rules/app/pages/pricing.tsx

A link to that page reads the data the build wrote, so its `load` does not run in the browser. `refresh()` runs `load`, and so does a URL with a query, unless the page's loaders declare `searchKeys` and `entries` lists that query. The `reads` of a page name their query keys themselves, in `searchParam()`. See [Navigating to a prerendered page](/route-rules#navigating-to-a-prerendered-page).

When two or more prerendered pages hold the same value of a read byte for byte, and it is 1 KB or more, such as a layout's navigation tree, the build writes it once as a [shared part](/route-rules#navigating-to-a-prerendered-page), and every page gets the same object for it while the browser keeps that part, among the last 32 it read. A `useMemo` on that value then does not run again on the next page. A value under 1 KB, a value of one page, the value of a `lazy` read, a value that holds an object another value of the page also holds, the data of a `load`, a part the browser has dropped, and every value of a page with a `lazy` read or a deferred value on a direct visit (its document carries all its data) give a new object. Treat shared data as read-only: it is not frozen, and a change you make to it shows on every page that shares it. Copy it before you change it.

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

A page with a `load` file may keep the two there instead, as `entries`, a list or a function, and `dynamicParams`. The query keys are then those of the file's `searchKeys`:

@include samples/rules/app/pages/posts/[id].load.ts

@include samples/rules/app/pages/docs/[component].load.ts

## Which one to use

| The page needs                                   | Use                                         |
| ------------------------------------------------ | ------------------------------------------- |
| data it shows                                    | `useAsyncData(handler, input)`              |
| data that decides on a "not found" or a redirect | a `load`                                    |
| an answer of another service                     | `useFetch(url)`                             |
| data that only the browser has                   | `useAsyncData(name, fn, { server: false })` |

Edge cases, limits and messages are in [Data details](/api-reference/data-details).

# SWR

Goal: SWR in a React page, with its first data coming from the page's [`reads`](/api-reference/app#reads) and its cache refreshed after a change. The runnable sample is `examples/data-react/` ([open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/data-react)); `swr` is a devDependency of that example, and Hamur has no module for it.

When Hamur's own data is enough: `useAsyncData(handler, input)` reads, `useAction` or `Form` changes and refreshes the page, and `router.refresh(key)` runs the `useAsyncData` of a key again ([Data](/data)). Reach for SWR when you want its cache by key across components, revalidation on focus and reconnect per key, or its small API on top of an existing fetcher. A handler is the function both call.

1. Give SWR a cache for each request. Its default cache is a module-level `Map`, which every request on the server would share. `SWRConfig` with `provider: () => new Map()` makes a fresh one when it mounts, so put it in the root component (`app/app.tsx`, [Root component](/api-reference/routing-details#root-component)):

@include examples/data-react/app/app.tsx

2. Seed the hook from the page's `reads`. A `read` calls the handler, so the server render and the first browser render have the data, and it is in the page payload ([What goes into the payload](/data#what-goes-into-the-payload)). SWR does not fetch while the server renders, so give `useSWR` the data as `fallbackData`. With `revalidateIfStale: false` it does not fetch again when the page mounts either:

@include examples/data-react/app/pages/swr.tsx

The fetcher is the handler. In the browser a call is a request; the key `"todos"` is only the name of the cache entry.

3. Refresh after a change. The page calls the handler and then `mutate()`, the bound function `useSWR` returns, which revalidates the key. A handler called this way does not go through `useAction`, so Hamur does not read the page again; the SWR cache is the one you refresh. For one key across the app, `useSWRConfig().mutate(key)` does the same.

4. Know which copy wins. `fallbackData` is used while the key has no data in the cache. After the first fetch or a `mutate()`, the cache has the data and a later `read` does not replace it. Navigating away and back keeps the entry, and `revalidateIfStale: false` keeps it without a request until you call `mutate()` or set a `refreshInterval`.

See also: [Data](/data), [Handlers](/handlers), [TanStack Query](/recipes/tanstack-query), [Hydration](/recipes/hydration).

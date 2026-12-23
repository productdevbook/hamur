# TanStack Query

Goal: TanStack Query in a page, with its first data coming from the page's [`reads`](/api-reference/app#reads) and its cache refreshed after a change. The runnable samples are `examples/data-react/`, `examples/data-vue/`, `examples/data-preact/`, `examples/data-solid/` and `examples/data-svelte/`; the library is a devDependency of each example, and Hamur has no module for it.

When Hamur's own data is enough: `useAsyncData(handler, input)` reads, `useAction` or `Form` changes and refreshes the page, `router.refresh(key)` runs the `useAsyncData` of a key again, and `meta.staleTime` keeps a page's data between navigations ([Data](/data)). Reach for TanStack Query when components need what that does not give: a cache shared by key across pages, retries, optimistic updates with rollback, infinite queries, or the devtools. The two work together; a handler is the function both call.

1. Make one `QueryClient` for each request. A module-level client would be shared by every request on the server, so create it where the app renders. In React and Preact that is a `useState` initializer in the root component (`app/app.tsx`, [Root component](/api-reference/routing-details#root-component)); in Solid the root component body; in Svelte `app/app.svelte`:

@include examples/data-react/app/app.tsx

@include examples/data-svelte/app/app.svelte

Vue has no provider component. Install `VueQueryPlugin` in the `app:adapter` hook, which gets Vue's `App` once for each request on the server and once in the browser ([App setup per adapter](/plugins-and-hooks#app-setup-per-adapter)):

@include examples/data-vue/app/plugins/query.ts

2. Seed the query from the page's `reads`. A `read` calls the handler, so the server render and the first browser render have the data, and the data is in the page payload ([What goes into the payload](/data#what-goes-into-the-payload)). The page passes it as `initialData` and sets `staleTime`, or the query refetches as soon as it mounts:

@include examples/data-react/app/pages/tanstack-query.tsx

`queryFn` is the same handler, so a refetch in the browser is a request to it, and on the server it would be a call in the same process. TanStack Query does not fetch while the server renders, so without `initialData` the server HTML would show the pending state.

3. Invalidate after a change. `useMutation` calls the handler, and `onSuccess` invalidates the key, which refetches the live queries that use it. A handler called this way does not go through `useAction`, so Hamur does not read the page again; the library's cache is the one you refresh. To let Hamur do it instead, call the handler with `useAction` and read the data with `useData(reads)`.

4. Know which copy wins. `initialData` is read only when the query is not in the client's cache yet. After a client navigation back to the page, the `read` runs again (or not, under `meta.staleTime`), but the query keeps what it has until it is stale or invalidated. Use the same query key for the same data everywhere, and put the whole key in `queryKey`.

The other libraries differ only in the names and in how data reaches the sample; the `reads` are the same in each.

| Library | Package                  | Reads the page's data with               | Query                                |
| ------- | ------------------------ | ---------------------------------------- | ------------------------------------ |
| React   | `@tanstack/react-query`  | `useData(reads)`, the value              | `useQuery({ ... })`                  |
| Preact  | `@tanstack/preact-query` | `useData(reads)`, the value              | `useQuery({ ... })`                  |
| Vue     | `@tanstack/vue-query`    | `useData(reads)`, a `ComputedRef`        | `useQuery({ ... })`, `data` is a ref |
| Solid   | `@tanstack/solid-query`  | `useData(reads)`, an accessor            | `useQuery(() => ({ ... }))`          |
| Svelte  | `@tanstack/svelte-query` | `useData(reads)`, an object with `value` | `createQuery(() => ({ ... }))`       |

Vue:

@include examples/data-vue/app/pages/tanstack-query.vue

Solid:

@include examples/data-solid/app/pages/tanstack-query.tsx

Svelte:

@include examples/data-svelte/app/pages/tanstack-query.svelte

Preact:

@include examples/data-preact/app/pages/tanstack-query.tsx

The handler the samples call is a plain `defineHandler` in `server/todos.ts` of each example:

@include examples/data-react/server/todos.ts

See also: [Data](/data), [Handlers](/handlers), [Plugins and hooks](/plugins-and-hooks), [SWR](/recipes/swr), [Hydration](/recipes/hydration).

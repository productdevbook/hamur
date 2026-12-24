# data-vue

A Hamur app on Vue with two client data libraries: TanStack Query and pinia. The guides are [TanStack Query](../../apps/web/content/18-recipes/17-tanstack-query.md) and [pinia](../../apps/web/content/18-recipes/19-pinia.md).

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/data-vue).

| URL               | What                                                                                                                                  |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| `/tanstack-query` | `useQuery` seeded from the page's `reads` with `initialData`; `useMutation` invalidates the query                                     |
| `/pinia`          | a store whose `servedAt` the server sets; the state travels in the page payload and is in the store after hydration without a request |

`app/plugins/query.ts` and `app/plugins/pinia.ts` install the libraries in the `app:adapter` hook. `server/todos.ts` holds the todos in memory. Install once at the repository root with `bun install`, then run `bun run dev` here.

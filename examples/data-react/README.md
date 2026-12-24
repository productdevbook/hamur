# data-react

A Hamur app on React with three client data libraries beside Hamur's own data: TanStack Query, SWR and zustand. The guides are [TanStack Query](../../apps/web/content/18-recipes/17-tanstack-query.md), [SWR](../../apps/web/content/18-recipes/18-swr.md) and [zustand](../../apps/web/content/18-recipes/20-zustand.md).

[Open it in the playground](https://play.hamur.dev/github/productdevbook/hamur/tree/main/examples/data-react).

| URL               | What                                                                                              |
| ----------------- | ------------------------------------------------------------------------------------------------- |
| `/tanstack-query` | `useQuery` seeded from the page's `reads` with `initialData`; `useMutation` invalidates the query |
| `/swr`            | `useSWR` seeded from the `reads` with `fallbackData`; `mutate()` after the call                   |
| `/zustand`        | a store made per request in `app/plugins/cart.ts`, carried to the browser with `useHydration`     |

`server/todos.ts` holds the todos in memory. Install once at the repository root with `bun install`, then run `bun run dev` here.

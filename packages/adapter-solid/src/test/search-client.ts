// Run by search.test.ts as `bun --conditions=browser`, so `solid-js` resolves to its client build; prints JSON.
import { createComponent, createEffect, createRoot, createSignal } from "solid-js"
import { mounted } from "./mount.ts"
import { createRouterApi } from "hamur/adapter"
import { AppContext, type AppState } from "../context.ts"
import { useSearch } from "../index.ts"

const wait = () => new Promise((resolve) => setTimeout(resolve, 5))
const calls: unknown[] = []
const navigator = {
  currentRoute: { path: "/posts", search: { page: 2, tab: "a" }, hash: "" },
  replace: async (to: string) => void calls.push(["replace", to]),
  navigate: async (to: string) => void calls.push(["navigate", to]),
}
const router = createRouterApi({ navigator, baseURL: "/" })
const [search, setSearchValue] = createSignal<Record<string, unknown>>({ page: 1 })
const seen: unknown[] = []
let result: ReturnType<typeof useSearch<number>> | undefined
const dispose = createRoot((dispose) => {
  mounted(
    createComponent(AppContext, {
      value: () => ({ router, route: { search: search() } }) as unknown as AppState,
      get children() {
        result = useSearch((value) => (value as unknown as { page: number }).page)
        createEffect(
          () => result!.value(),
          (value) => void seen.push(value),
        )
        return undefined
      },
    }),
  )
  return dispose
})
await wait()
setSearchValue({ page: 1, tab: "a" })
await wait()
setSearchValue({ page: 2, tab: "a" })
await wait()
await result!.set({ page: 1 } as never)
await result!.set(((prev: Record<string, unknown>) => ({ ...prev, page: 3 })) as never, { replace: false })
dispose()
console.log(JSON.stringify({ seen, calls }))

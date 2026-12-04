import { createUseAsyncData, createUseFetch, useAsyncData, useLazyAsyncData, useLazyFetch } from "../index.ts"

export const probe: { client: unknown } = { client: undefined }

export function Created() {
  const useApi = createUseFetch({ baseURL: "/api", headers: { "x-k": "1" } })
  const todos = useApi<{ path: string }>("/todos")
  const other = useApi<{ path: string }>("/other", { baseURL: "/v2", headers: { "x-k": "2" } })
  return <p>{`${todos.data()?.path}|${other.data()?.path}`}</p>
}

export function Own() {
  const useOwn = createUseFetch((options) => ({ ...options, baseURL: "/fn" }), { $fetch: probe.client as never })
  return <p>{String(useOwn<{ path: string }>("/x").data()?.path)}</p>
}

export function Doubled() {
  const useDoubled = createUseAsyncData({ transform: (n: number) => n * 2 })
  const a = useDoubled<number>("a", async () => 21)
  const b = useDoubled<number>("b", async () => 21, { transform: (n: number) => n + 1 })
  return <p>{`${a.data()}|${b.data()}`}</p>
}

export function Lazy() {
  const fetched = useLazyFetch<{ path: string }>("/api/a")
  const computed = useLazyAsyncData<number>("lazy-k", async () => 7)
  return (
    <p>{`${fetched.data()?.path}|${fetched.status()}|${fetched.pending()}|${computed.data()}|${computed.pending()}`}</p>
  )
}

export function Pending() {
  const idle = useAsyncData<number>("idle-k", async () => 1, { immediate: false })
  const failed = useAsyncData<number>("failed-k", async () => {
    throw new Error("no")
  })
  return <p>{`${idle.status()}:${idle.pending()}|${failed.status()}:${failed.pending()}`}</p>
}

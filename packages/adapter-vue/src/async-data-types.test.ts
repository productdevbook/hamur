import { expect, test } from "bun:test"

declare const api: typeof import("./index.ts")

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false
const is =
  <T>() =>
  <U>(value: U, ..._wrong: Equal<T, U> extends true ? [] : [never]) =>
    value

interface Sale {
  id: number
  amount: number
}

test("the data of a keyed useAsyncData has the type of its function with every option", () => {
  const typed = () => {
    const one = async (): Promise<Sale> => ({ id: 1, amount: 2 })
    const list = async () => [] as Sale[]
    const signalled = async ({ signal }: { signal: AbortSignal }) => signal.aborted
    is<Sale | undefined>()(api.useAsyncData("one", one).data.value)
    is<boolean | undefined>()(api.useAsyncData("signal", signalled).data.value)
    is<Sale[] | never[]>()(api.useAsyncData("list", async () => [] as Sale[], { default: () => [] }).data.value)
    is<Sale | null>()(api.useAsyncData("null", one, { default: () => null }).data.value)
    is<number | undefined>()(api.useAsyncData("transform", list, { transform: (sales) => sales.length }).data.value)
    is<number>()(
      api.useAsyncData("both", list, { transform: async (sales) => sales.length, default: () => 0 }).data.value,
    )
    is<Pick<Sale, "id"> | undefined>()(api.useAsyncData("pick", one, { pick: ["id"] }).data.value)
    is<Pick<Sale, "id"> | null>()(api.useAsyncData("pick", one, { pick: ["id"], default: () => null }).data.value)
    is<Sale | undefined>()(
      api.useAsyncData("cached", one, { getCachedData: (key, app) => app.asyncData.get<Sale>(key)?.data }).data.value,
    )
    is<Sale | undefined>()(
      api.useAsyncData("flags", one, {
        server: false,
        lazy: true,
        immediate: false,
        dedupe: "defer",
        watch: [() => 1],
        deep: true,
      }).data.value,
    )
    is<Sale[] | undefined>()(api.useAsyncData<Sale[]>("argument", list).data.value)
    is<Sale[]>()(api.useAsyncData<Sale[]>("argument", list, { default: () => [] }).data.value)
    is<Sale[] | never[]>()(api.useLazyAsyncData("lazy", list, { default: () => [] }).data.value)
    void (async () => {
      is<Sale | undefined>()((await api.useAsyncData("awaited", one)).data.value)
      is<Sale[]>()((await api.useFetch<Sale[]>("/api/sales", { default: () => [] })).data.value)
    })
    // @ts-expect-error the app of getCachedData has no head
    api.useAsyncData("cached", one, { getCachedData: (_, app) => void app.head })
    // @ts-expect-error the cached value is not what the function returns
    api.useAsyncData("cached", one, { getCachedData: () => "text" })
  }
  expect(typeof typed).toBe("function")
})

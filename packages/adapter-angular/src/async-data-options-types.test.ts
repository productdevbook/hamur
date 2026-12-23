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

test("the data of a keyed injectAsyncData has the type of its function with every option", () => {
  const typed = () => {
    const one = async (): Promise<Sale> => ({ id: 1, amount: 2 })
    const list = async () => [] as Sale[]
    const signalled = async ({ signal }: { signal: AbortSignal }) => signal.aborted
    is<Sale | undefined>()(api.injectAsyncData("one", one).value())
    is<boolean | undefined>()(api.injectAsyncData("signal", signalled).value())
    is<Sale[] | never[]>()(api.injectAsyncData("list", async () => [] as Sale[], { default: () => [] }).value())
    is<Sale | null>()(api.injectAsyncData("null", one, { default: () => null }).value())
    is<number | undefined>()(api.injectAsyncData("transform", list, { transform: (sales) => sales.length }).value())
    is<number>()(
      api.injectAsyncData("both", list, { transform: async (sales) => sales.length, default: () => 0 }).value(),
    )
    is<Pick<Sale, "id"> | undefined>()(api.injectAsyncData("pick", one, { pick: ["id"] }).value())
    is<Pick<Sale, "id"> | null>()(api.injectAsyncData("pick", one, { pick: ["id"], default: () => null }).value())
    is<Sale | undefined>()(
      api.injectAsyncData("cached", one, { getCachedData: (key, app) => app.asyncData.get<Sale>(key)?.data }).value(),
    )
    is<Sale | undefined>()(
      api
        .injectAsyncData("flags", one, {
          server: false,
          lazy: true,
          immediate: false,
          dedupe: "defer",
          watch: [() => 1],
        })
        .value(),
    )
    is<Sale[] | undefined>()(api.injectAsyncData<Sale[]>("argument", list).value())
    is<Sale[]>()(api.injectAsyncData<Sale[]>("argument", list, { default: () => [] }).value())
    is<Sale[] | never[]>()(api.injectLazyAsyncData("lazy", list, { default: () => [] }).value())
    // @ts-expect-error the app of getCachedData has no head
    api.injectAsyncData("cached", one, { getCachedData: (_, app) => void app.head })
    // @ts-expect-error the cached value is not what the function returns
    api.injectAsyncData("cached", one, { getCachedData: () => "text" })
  }
  expect(typeof typed).toBe("function")
})

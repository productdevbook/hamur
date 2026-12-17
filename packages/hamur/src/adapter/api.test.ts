import { expect, test } from "bun:test"
import type { PrefetchResult } from "../app/prefetch.ts"
import type {
  AsyncDataHandler,
  ErrorBoundaryFallbackProps,
  FetchRequest,
  GetCachedData,
  GetCachedDataCause,
  NavigateOptions,
  NavigationFailure,
  NavigationState,
  RouteLoaderData,
  RouteValue,
  RouterApi,
  UseDataArgs,
} from "./index.ts"

test("RouterApi methods return what the navigator returns", () => {
  const check = (router: RouterApi) => {
    const p: Promise<NavigationFailure | undefined> = router.navigate("/")
    const q: Promise<PrefetchResult> = router.prefetch("/")
    const r: Promise<NavigationFailure | undefined> = router.replace("/")
    const s: void = router.back()
    const t: void = router.forward()
    return [p, q, r, s, t]
  }
  expect(typeof check).toBe("function")
})

test("GetCachedDataCause is Nuxt 5's four causes and no longer has refresh", () => {
  const causes: GetCachedDataCause[] = ["initial", "refresh:hook", "refresh:manual", "watch"]
  const old = (cause: GetCachedDataCause) => {
    // @ts-expect-error "refresh" was split into "refresh:hook" and "refresh:manual"
    return cause === "refresh"
  }
  expect(causes.map((cause) => old(cause))).toEqual([false, false, false, false])
})

test("the nine adapter API types are exported from hamur/adapter", () => {
  const names = {
    route: null as RouteValue | null,
    router: null as RouterApi | null,
    options: null as NavigateOptions | null,
    navigation: null as NavigationState | null,
    cause: null as GetCachedDataCause | null,
    cached: null as GetCachedData | null,
    handler: null as AsyncDataHandler<number> | null,
    request: null as FetchRequest | null,
    fallback: null as ErrorBoundaryFallbackProps | null,
  }
  expect(Object.keys(names)).toHaveLength(9)
})

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

test("without typegen output RouteValue.name is string and useData<T> gives T", () => {
  const check = (
    route: RouteValue,
    args: UseDataArgs<"anything">,
    data: RouteLoaderData<{ a: 1 }>,
    unnamed: RouteLoaderData<unknown>,
  ) => {
    const same: [
      Equal<typeof route.name, string>,
      Equal<typeof args, []>,
      Equal<typeof data, { a: 1 }>,
      Equal<typeof unnamed, unknown>,
    ] = [true, true, true, true]
    return same
  }
  expect(typeof check).toBe("function")
})

import { expect, test } from "bun:test"
import { navigateTo, type AppHooks, type FetchHook } from "hamur/app"
import { clearError, onAppReady, useRouter, useFetch, useData } from "./index.ts"
import type {
  UseAsyncDataResult,
  ErrorBoundaryFallbackProps,
  GetCachedData,
  NavigationState,
  RouteValue,
  RouterApi,
} from "./index.ts"
import type * as Shared from "hamur/adapter"

test("navigate and replace take external; clearError does not", () => {
  const typed = (router: ReturnType<typeof useRouter>) => {
    router.navigate("https://x.test", { external: true })
    router.replace("https://x.test", { external: true })
    // @ts-expect-error clearError has no external option
    void clearError({ redirect: "https://x.test", external: true })
  }
  expect(typeof typed).toBe("function")
})

type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false

test("the shared adapter types are the hamur/adapter ones", () => {
  const same: [
    Equal<RouterApi, Shared.RouterApi>,
    Equal<RouteValue, Shared.RouteValue>,
    Equal<NavigationState, Shared.NavigationState>,
    Equal<GetCachedData, Shared.GetCachedData>,
    Equal<ErrorBoundaryFallbackProps, Shared.ErrorBoundaryFallbackProps>,
  ] = [true, true, true, true, true]
  expect(same.every(Boolean)).toBe(true)
})

test("router calls are awaitable", () => {
  const typed = () =>
    useRouter()
      .navigate("/x")
      .then(() => {})
  expect(typeof typed).toBe("function")
})

test("navigate, push, replace and LinkSlot.navigate resolve to a NavigationFailure or undefined; navigate takes block", () => {
  type Router = ReturnType<typeof useRouter>
  type Result = Promise<Shared.NavigationFailure | undefined>
  const same: [
    Equal<ReturnType<Router["navigate"]>, Result>,
    Equal<ReturnType<Router["push"]>, Result>,
    Equal<ReturnType<Router["replace"]>, Result>,
    Equal<ReturnType<Shared.LinkSlot["navigate"]>, Result>,
  ] = [true, true, true, true]
  const typed = (router: Router) => router.navigate("/x", { block: false })
  expect([same, typeof typed]).toEqual([[true, true, true, true], "function"])
})

test("an app hook, a fetch hook and onAppReady may return a navigation", () => {
  const typed = (router: ReturnType<typeof useRouter>) => {
    const go = () => router.navigate("/x")
    const hooks: Partial<AppHooks> = { "app:update": go, "app:mounted": () => navigateTo("/x") }
    const onResponseError: FetchHook = () => navigateTo("/x")
    onAppReady(go)
    return [hooks, onResponseError]
  }
  expect(typeof typed).toBe("function")
})

test("ErrorValue and NavigationValue are no longer exported", () => {
  // @ts-expect-error renamed to ErrorPageProps of hamur/app
  type Gone = import("./index.ts").ErrorValue
  // @ts-expect-error renamed to NavigationState
  type AlsoGone = import("./index.ts").NavigationValue
  const none: [Gone?, AlsoGone?] = []
  expect(none).toEqual([])
})

test("the error of an async-data result is a HamurError", () => {
  const read = (result: UseAsyncDataResult<string>) => result.error?.message
  expect(typeof read).toBe("function")
})

type Post = { id: number }

test("data is T | D when default is given", () => {
  const typed = () => {
    const withDefault = useFetch<Post[]>("/api/p", { default: () => [] })
    const withoutDefault = useFetch<Post[]>("/api/p")
    const nullable = useFetch<Post[], Post[], never, null>("/api/p", { default: () => null })
    const same: [
      Equal<typeof withDefault.data, Post[]>,
      Equal<typeof withoutDefault.data, Post[] | undefined>,
      Equal<typeof nullable.data, Post[] | null>,
    ] = [true, true, true]
    return same
  }
  expect(typeof typed).toBe("function")
})

test("useData<T> still gives T and useData() gives unknown", () => {
  const typed = () => {
    const data = useData<{ a: 1 }>()
    const unnamed = useData()
    const same: [Equal<typeof data, { a: 1 }>, Equal<typeof unnamed, unknown>] = [true, true]
    return same
  }
  expect(typeof typed).toBe("function")
})

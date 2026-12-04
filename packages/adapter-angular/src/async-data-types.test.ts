import { expect, test } from "bun:test"
import type { Resource } from "@angular/core"

declare const api: typeof import("./index.ts")

test("AsyncDataResource<T> is assignable to Angular's Resource<T>", () => {
  const typed = () => {
    const plain: Resource<string | undefined> = api.injectAsyncData<string>("key", async () => "x")
    const withDefault: Resource<number> = api.injectAsyncData<number, number, never, number>("key", async () => 1, {
      default: () => 0,
    })
    const fetched: Resource<{ a: number } | undefined> = api.injectFetch<{ a: number }>("/x")
    const entry: Resource<string | undefined> = api.injectNuxtData<string>("key")
    // @ts-expect-error a resource without a default may hold undefined
    const strict: Resource<number> = api.injectAsyncData<number>("key", async () => 1)
    const resource = api.injectAsyncData<string>("key", async () => "x")
    const refreshed: Promise<void> = resource.refresh()
    resource.clear()
    return [plain, withDefault, fetched, entry, strict, refreshed]
  }
  expect(typeof typed).toBe("function")
})

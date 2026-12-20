import { expect, test } from "bun:test"
import { noteDependency } from "./load-note.ts"
import { runLoaders, type BaseLoaderContext, type LoaderContext, type LoaderModule } from "./loader.ts"

const ctx = {
  params: {},
  query: {},
  search: {},
  url: new URL("http://localhost/"),
  route: {},
} as unknown as BaseLoaderContext
const route = (name: string, load: (ctx: LoaderContext) => unknown) => ({
  name,
  loader: async () => ({ load }) as unknown as LoaderModule,
})

test("noteDependency records a key for the load whose synchronous part runs, not after its first await, not under untrack and not outside a load", async () => {
  noteDependency("outside")
  const outcomes = await runLoaders(
    [
      route("a", () => (noteDependency("content:blog"), "a")),
      route("b", async () => {
        noteDependency("content:docs")
        await Promise.resolve()
        noteDependency("late")
        return "b"
      }),
      route("c", ({ untrack }) => untrack(() => (noteDependency("ignored"), "c"))),
    ],
    ctx,
  )
  expect(outcomes.map((outcome) => [outcome.name, outcome.deps ?? []])).toEqual([
    ["a", ["content:blog"]],
    ["b", ["content:docs"]],
    ["c", []],
  ])
})

import { expect, test } from "bun:test"
import { rawRoutes } from "../../../../tests/utils/route.ts"
import type { LazyRoute } from "../app/routes.ts"
import { createAppHandler } from "../runtime/handler.ts"
import { appAnswers, setAppAnswers } from "./app-answers.ts"

const page = (name: string, path: string, aliases?: string[], params?: Record<string, string>): LazyRoute => ({
  name,
  path,
  ...(aliases ? { aliases } : {}),
  ...(params ? { params } : {}),
  children: [],
  component: async () => ({ default: name }),
})

test("appAnswers names the paths a page of its own or a server route answers; a page that takes a parameter answers none", () => {
  createAppHandler({
    routes: [
      page("index", "/"),
      page("about", "/about"),
      page("post", "/blog/:slug"),
      page("any", "/:slug"),
      page("docs", "/docs/:page?"),
      page("all", "/**:rest", ["/updates"]),
      page("news", "/news", ["/archive/**:rest?", "/n/:id"]),
      page("about___fr", "/fr/about", undefined, { locale: "fr" }),
      page("post___fr", "/fr/blog/:slug", undefined, { locale: "fr" }),
    ],
    adapter: { render: async () => ({ body: "" }) },
    rootId: "r",
    runtime: { name: "bun" },
    serverRoutes: rawRoutes([
      { name: "hook", path: "/hook", handler: async () => ({ default: () => 1 }) },
      { name: "inbox", path: "/inbox", method: "POST", handler: async () => ({ default: () => 1 }) },
    ]),
  } as unknown as Parameters<typeof createAppHandler>[0])
  for (const [path, answered] of [
    ["/about", true],
    ["/blog/a", false],
    ["/docs", true],
    ["/docs/a", false],
    ["/hook", true],
    ["/inbox", false],
    ["/feed.xml", false],
    ["/a/b", false],
    ["/updates", true],
    ["/news", true],
    ["/archive", false],
    ["/archive/a", false],
    ["/n/1", false],
    ["/fr/about", true],
    ["/fr/blog/a", false],
  ] as const)
    expect([path, appAnswers(path)]).toEqual([path, answered])
})

test("without a running app it says so", () => {
  setAppAnswers(undefined as never)
  expect(() => appAnswers("/about")).toThrow("appAnswers")
})

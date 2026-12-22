import { expect, test } from "bun:test"
import { declaredInput, declaredReads, startText } from "./reads-model.ts"

test("an input is shown with the calls that make it, a start with its reason", () => {
  expect(declaredInput({ id: { "~p": "id" }, q: [{ "~s": "q" }], size: 2 })).toBe(
    '{"id":param("id"),"q":[searchParam("q")],"size":2}',
  )
  expect(declaredInput(undefined)).toBe("")
  expect(startText({ start: "click" })).toBe("click")
  expect(startText({ start: "page", reason: "getOwn has middleware the browser runs" })).toBe(
    "page: getOwn has middleware the browser runs",
  )
})

test("a read finds its declaration on the page on screen first, on its page for a localized copy", () => {
  const declared = (level: string, name: string, handler: string) => ({
    level,
    name,
    file: "app/x.ts",
    handler,
    start: "click" as const,
  })
  const page = (name: string, reads: ReturnType<typeof declared>[]) => ({
    name,
    path: `/${name}`,
    file: "app/x.ts",
    middleware: [],
    rules: {},
    reads,
  })
  const layout = { level: "layout:default", name: "user", cache: "start" as const }
  const post = { level: "posts___tr", name: "post", cache: "fresh" as const }
  const unknown = { level: "gone", name: "post", cache: "fresh" as const }
  const pages = [
    page("about", [declared("layout:default", "user", "about")]),
    page("posts", [declared("layout:default", "user", "posts"), declared("posts", "post", "getPost")]),
  ]
  expect(
    declaredReads([layout, post, unknown], pages, "posts___tr").map(({ declared: found }) => found?.handler),
  ).toEqual(["posts", "getPost", undefined])
})

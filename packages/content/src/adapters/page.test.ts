import { expect, test } from "bun:test"
import { documentFiles } from "hamur/adapter/documents"
import type { HamurError } from "hamur/app"
import { noProseFiles } from "./test/support.ts"

noProseFiles()
const { checkPageCollection, entryPath, loadPage, pageHead, pageKey, pageSeo, settledPage } = await import("./page.ts")
const { setPageSource, pageSource } = await import("../runtime/page-source.ts")

const ENTRY = {
  title: "Install",
  description: "From the entry.",
  seo: { title: "Install Hamur", ogTitle: "Install on Hamur" },
} as never

test("the async data key is content:<collection>:<path>", () => {
  expect(pageKey("docs", "/docs/intro")).toBe("content:docs:/docs/intro")
})

test("useContentPage on a data collection throws before any query", () => {
  expect(() => checkPageCollection("authors")).toThrow('useContentPage("authors"): a data collection has no paths')
  expect(() => checkPageCollection("docs")).not.toThrow()
  expect(() => checkPageCollection("authors")).toThrow(expect.objectContaining({ code: "HAMUR_E5374" }))
})

test("pageSource throws HAMUR_E5382 until a source is set", async () => {
  // @ts-expect-error a query string gives the module a fresh state, which TypeScript cannot resolve
  const fresh = await import("../runtime/page-source.ts?unset")
  expect(() => fresh.pageSource()).toThrow(expect.objectContaining({ code: "HAMUR_E5382" }))
})

test("loadPage loads the component files the entry's body names before it resolves", async () => {
  const source = pageSource()
  const entry = { path: "/docs/a", body: ["root", {}, ["alert", {}]] }
  const loads: string[] = []
  documentFiles({ alert: async () => (loads.push("alert"), { default: "Alert" }) })
  const query = (found: object | undefined) => () => ({ path: () => ({ first: async () => found }) })
  try {
    setPageSource({ ...source, query: query(entry) as never })
    expect(await loadPage("docs", "/docs/a")).toBe(entry as never)
    expect(loads).toEqual(["alert"])
    setPageSource({ ...source, query: query(undefined) as never })
    expect(await loadPage("docs", "/docs/b")).toBeNull()
  } finally {
    documentFiles({})
    setPageSource(source)
  }
})

test("the head gets seo, with title and description from the entry where seo has none", () => {
  expect(pageSeo(ENTRY)).toEqual({
    title: "Install Hamur",
    description: "From the entry.",
    ogTitle: "Install on Hamur",
  })
  expect(pageSeo(undefined)).toEqual({})
})

test("a settled read without an entry throws the 404, a failed read its error, a pending read nothing", () => {
  expect(settledPage("/docs/intro", { data: ENTRY, error: undefined, status: "success" })).toBe(ENTRY)
  expect(settledPage("/docs/intro", { data: undefined, error: undefined, status: "pending" })).toBeUndefined()
  let thrown: HamurError | undefined
  try {
    settledPage("/docs/nope", { data: null, error: undefined, status: "success" })
  } catch (error) {
    thrown = error as HamurError
  }
  expect(thrown).toMatchObject({ status: 404, message: "Page not found: /docs/nope" })
  const failure = new Error("boom") as HamurError
  expect(() => settledPage("/x", { data: undefined, error: failure, status: "error" })).toThrow("boom")
})

test("with content.raw on the head links the page's Markdown copy under app.baseURL; without it, nothing", () => {
  const source = pageSource()
  try {
    expect(pageHead({ path: "/docs/intro" } as never)).toEqual({})
    setPageSource({ ...source, rawBase: "/base/" })
    expect(pageHead({ path: "/docs/intro" } as never)).toEqual({
      link: [{ rel: "alternate", type: "text/markdown", href: "/base/docs/intro.md" }],
    })
    expect(pageHead({ path: "/" } as never)).toEqual({
      link: [{ rel: "alternate", type: "text/markdown", href: "/base/index.md" }],
    })
    expect(pageHead(undefined)).toEqual({})
  } finally {
    setPageSource(source)
  }
})

test("the route path of a trailing-slash app is read as the entry's path", async () => {
  expect(entryPath("/docs/intro/")).toBe("/docs/intro")
  expect(entryPath("/docs/intro")).toBe("/docs/intro")
  expect(entryPath("/")).toBe("/")

  const asked: string[] = []
  const source = pageSource()
  const query = {
    path(path: string) {
      asked.push(path)
      return { first: async () => undefined }
    },
  }
  try {
    setPageSource({ ...source, query: () => query } as never)
    await loadPage("docs", "/docs/intro/")
    await loadPage("docs", "/docs/intro")
    await loadPage("docs", "/")
    expect(asked).toEqual(["/docs/intro", "/docs/intro", "/"])
  } finally {
    setPageSource(source)
  }
})

test("a page of a closed collection sends a reader who is signed out to the login page, whatever the address", async () => {
  const source = pageSource()
  const failing = (status: number) => () => ({
    path: () => ({ first: () => Promise.reject(Object.assign(new Error("Unauthorized"), { status })) }),
  })
  const caught = (path: string, fullPath?: string) =>
    loadPage("guides", path, fullPath).then(
      (entry) => entry,
      (error) => error,
    )
  try {
    setPageSource({ ...source, closed: ["guides"], login: "/login", query: failing(401) as never })
    expect(await caught("/guides/a", "/guides/a?tab=1")).toMatchObject({
      to: "/login?redirect=%2Fguides%2Fa%3Ftab%3D1",
      status: 302,
    })
    expect(await caught("/guides/none")).toMatchObject({ to: "/login?redirect=%2Fguides%2Fnone", status: 302 })
    expect(await caught("/login/", "/login/?redirect=%2Fguides")).toBeNull()
    setPageSource({ ...source, closed: ["guides"], query: failing(401) as never })
    expect(await caught("/guides/a")).toBeNull()
    setPageSource({ ...source, closed: ["guides"], login: "/login", query: failing(500) as never })
    expect(await caught("/guides/a")).toMatchObject({ status: 500 })
    setPageSource({ ...source, closed: ["other"], login: "/login", query: failing(401) as never })
    expect(await caught("/guides/a")).toMatchObject({ status: 401 })
  } finally {
    setPageSource(source)
  }
})

test("the head of a closed collection's page links no Markdown copy", () => {
  const source = pageSource()
  try {
    setPageSource({ ...source, rawBase: "/", closed: ["guides"] })
    expect(pageHead({ collection: "guides", path: "/guides/a" } as never)).toEqual({})
    expect(pageHead({ collection: "docs", path: "/docs/a" } as never).link).toHaveLength(1)
  } finally {
    setPageSource(source)
  }
})

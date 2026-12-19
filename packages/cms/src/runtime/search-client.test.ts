import { afterEach, expect, test } from "bun:test"
import type { AppContext } from "hamur/app"
import { buildSearchIndex } from "../../../content/src/runtime/search.ts"
import { searchLoaders, setSearchApp, type CmsSearchPayload } from "./search-client.ts"

const INDEX = buildSearchIndex([])
const HASH = "a".repeat(64)
const original = globalThis.fetch
const asked: string[] = []

afterEach(() => {
  globalThis.fetch = original
  asked.length = 0
})

const page = (cms?: CmsSearchPayload) => setSearchApp({ modulePayload: cms ? { cms } : {} } as unknown as AppContext)

const serve = () => {
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    asked.push(String(input instanceof Request ? input.url : input))
    return Response.json({ ...INDEX, terms: ["served"] })
  }) as typeof fetch
}

test("a loader fetches the index whose hash the page's payload names, read at each load", async () => {
  serve()
  const { docs } = searchLoaders(["docs"])
  page({ search: { docs: HASH } })
  expect((await docs!()).default.terms).toEqual(["served"])
  page({ search: { docs: "b".repeat(64) } })
  await docs!()
  expect(asked.map((url) => url.slice(url.indexOf("/_hamur")))).toEqual([
    `/_hamur/cms/search/docs.${HASH}.json`,
    `/_hamur/cms/search/docs.${"b".repeat(64)}.json`,
  ])
})

test("before the first index is stored a search finds nothing and asks nothing", async () => {
  serve()
  page({ search: { docs: null } })
  expect((await searchLoaders(["docs"]).docs!()).default).toEqual(INDEX)
  expect(asked).toEqual([])
})

test("on a page without hashes, a prerendered one, a load rejects with its code", async () => {
  page()
  await expect(searchLoaders(["docs"]).docs!()).rejects.toThrow(
    'HAMUR_E7123 useSearchCollection("docs"): this page names no search index; a prerendered page has none, and neither has a page whose index could not be read (see the server log)',
  )
})

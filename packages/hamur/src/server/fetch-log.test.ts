import { afterEach, expect, test } from "bun:test"
import { createEvent } from "./event.ts"
import { createFetch } from "./fetch.ts"
import { cacheStateOf, hasFetchRecord, noteCacheState, setFetchLog } from "./fetch-log.ts"

afterEach(() => setFetchLog(undefined))

function app() {
  const seen: Request[] = []
  const local = () => async (request: Request) => {
    seen.push(request)
    return new Response("{}", { headers: { "content-type": "application/json" } })
  }
  return { seen, local }
}

test("an in-process call that writes a fetch record marks its request, so no request line is written for it", async () => {
  setFetchLog({ fullUrl: false })
  const { seen, local } = app()
  await createFetch({ local, event: createEvent(new Request("http://localhost/page")) })("/api/a")
  expect(hasFetchRecord(seen[0]!)).toBe(true)
})

test("a call outside any request writes no record and marks nothing, so its request keeps its own line", async () => {
  setFetchLog({ fullUrl: false })
  const { seen, local } = app()
  await createFetch({ local })("/api/a")
  expect(hasFetchRecord(seen[0]!)).toBe(false)
})

test("with fetch logging off nothing is marked or recorded", async () => {
  const { seen, local } = app()
  await createFetch({ local, event: createEvent(new Request("http://localhost/page")) })("/api/a")
  expect(hasFetchRecord(seen[0]!)).toBe(false)
  const request = new Request("http://localhost/x")
  noteCacheState(request, "hit")
  expect(cacheStateOf(request)).toBeUndefined()
  setFetchLog({ fullUrl: false })
  noteCacheState(request, "hit")
  expect(cacheStateOf(request)).toBe("hit")
})

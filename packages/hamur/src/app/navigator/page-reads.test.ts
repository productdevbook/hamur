import { afterEach, beforeEach, expect, test } from "bun:test"
import { dataOfLevel } from "../../adapter/reads.ts"
import type { ClientContext } from "../../adapter/types.ts"
import type { ReadRecord } from "../../shared/page-reads.ts"
import { createError } from "../error.ts"
import { param, read, type Reads } from "../read.ts"
import type { LayoutLoader, LazyRoute } from "../routes.ts"
import type { Navigator } from "./index.ts"
import { bindNavigator, install, makeNavigator, page, pop, quiet, root, uninstall, until } from "./test-helpers.ts"

let navigator: Navigator | undefined
beforeEach(install)
beforeEach(() =>
  bindNavigator((made) => {
    navigator = made
  }),
)
afterEach(() => {
  uninstall(navigator)
  navigator = undefined
})

const handler = (id: string) => Object.assign(async (_input?: unknown) => "", { id })
const post = {
  reads: { post: read(handler("post"), { id: param("id") }) },
  records: { post: { h: "post", i: { id: { "~p": "id" } } } },
}
const side = { reads: { who: read(handler("who")) }, records: { who: { h: "who" } } }
const team = { reads: { team: read(handler("team")) }, records: { team: { h: "team" } } }
const LEVELS: Array<[id: string, reads: Reads]> = [
  ["layout:default", team.reads],
  ["posts-id", post.reads],
  ["posts-id@side", side.reads],
]
const REFUSED = ["HAMUR_E3081", "HAMUR_E3081", "HAMUR_E3081"]
const SERVED = [{ team: "of 1" }, { post: "one" }, { who: "beside 1" }]

/** What `useData(reads)` of the layout, the page and its slot page gives in a paint, or the code it throws. */
const given = (ctx: ClientContext) =>
  LEVELS.map(([id, reads]) => {
    try {
      const values = ctx.payload.reads as Record<string, unknown> | undefined
      return dataOfLevel("useData", reads, { tree: ctx.tree, id, reads: values, route: ctx.route })
    } catch (error) {
      return (error as { code?: string }).code
    }
  })

/** `/posts/1` as the server sent it: the page has a load that reads nothing of the URL, so a navigation keeps its data. */
function served() {
  history.replaceState(null, "", "/posts/1")
  const withReads = (route: LazyRoute, records: Record<string, ReadRecord>): LazyRoute => ({ ...route, reads: records })
  const posts: LazyRoute = {
    ...withReads(page("posts-id", "/posts/:id", true), post.records),
    sharedLoader: async () => ({ load: () => ({ user: "ada" }) }),
    slots: { side: { routes: [withReads(page("posts-id@side", "/posts/:id"), side.records)] } },
  }
  const failing = (name: string): LazyRoute => ({
    ...page(name, `/${name}`, true),
    sharedLoader: async () => ({
      load: () => {
        throw createError({ status: 503 })
      },
    }),
  })
  const layout: LayoutLoader = Object.assign(async () => ({ default: "layout" }), { reads: team.records })
  const paints: ClientContext[] = []
  const made = makeNavigator({
    root,
    routes: [posts, { ...failing("covered"), error: async () => ({ default: "boundary" }) }, failing("down")],
    layouts: { default: layout },
    errorPage: "E",
    baseURL: "/",
    payload: {
      route: "posts-id",
      data: { "posts-id": { user: "ada" } },
      reads: {
        "layout:default": { team: "of 1" },
        "posts-id": { post: "one" },
        "posts-id@side": { who: "beside 1" },
      },
      urlReads: { "posts-id": { params: [], search: [] } },
      serverRendered: true,
    },
    route: {
      name: "posts-id",
      path: "/posts/1",
      fullPath: "/posts/1",
      params: { id: "1" },
      query: {},
      search: {},
      hash: "",
      meta: {},
      matched: [],
    },
    adapter: { update: (ctx) => void paints.push(ctx) },
  })
  navigator = made
  return { navigator: made, paints }
}

test("after a navigation no level has the reads of the former URL, while the page keeps its load data", async () => {
  const { navigator, paints } = served()
  await navigator.navigate("/posts/2")
  expect(paints.at(-1)!.route.params).toEqual({ id: "2" })
  expect(paints.at(-1)!.payload.data).toEqual({ "posts-id": { user: "ada" } })
  expect(given(paints.at(-1)!)).toEqual(REFUSED)
})

test("nor has the first page when the user comes back to it", async () => {
  const { navigator, paints } = served()
  await navigator.navigate("/posts/2")
  const before = paints.length
  pop("/posts/1", { hamurKey: "first", hamurIndex: 0 })
  await until(() => paints.length > before && paints.at(-1)!.route.path === "/posts/1")
  expect(given(paints.at(-1)!)).toEqual(REFUSED)
})

test("a refresh and a shallow navigation, which stay on the page, keep its reads", async () => {
  const { navigator, paints } = served()
  await navigator.refresh()
  expect(given(paints.at(-1)!)).toEqual(SERVED)
  await navigator.navigate("/posts/1?tab=a", { shallow: true })
  expect(paints.at(-1)!.route.query).toEqual({ tab: "a" })
  expect(given(paints.at(-1)!)).toEqual(SERVED)
})

test.each(["/covered", "/down"])("a navigation to %s, whose load fails, leaves no reads in the payload", (to) =>
  quiet(async () => {
    const { navigator, paints } = served()
    await navigator.navigate(to)
    expect(paints.at(-1)!.tree.components.at(-1)!.id).not.toBe("posts-id")
    expect(paints.at(-1)!.payload.reads).toBeUndefined()
  }),
)

import { afterEach, beforeEach, expect, test } from "bun:test"
import { routeStateOf } from "../adapter/route-state.ts"
import { clearError, createError, setErrorStore, showError } from "../app/error.ts"
import { setIslandTarget } from "../app/island-target.ts"
import { stringify } from "../shared/serialize.ts"
import { islandContext, swappedIslandContext } from "./island-app.ts"

const saved = Object.getOwnPropertyDescriptor(globalThis, "location")
let loaded: string[][] = []

beforeEach(() => {
  loaded = []
  Object.defineProperty(globalThis, "location", {
    value: {
      href: "http://localhost/docs/boom",
      assign: (to: string) => void loaded.push(["assign", to]),
      replace: (to: string) => void loaded.push(["replace", to]),
      reload: () => void loaded.push(["reload"]),
    },
    configurable: true,
    writable: true,
  })
})

afterEach(() => {
  setErrorStore(undefined)
  setIslandTarget(undefined)
  if (saved) Object.defineProperty(globalThis, "location", saved)
  else delete (globalThis as { location?: unknown }).location
})

const error = { status: 503, message: "boom", url: "/boom" }
const text = stringify({ route: { name: "error" }, error, islands: true })
const errorPage = () => islandContext(text, { baseURL: "/docs/" })
const tree = { components: [] }

test("the islands of an error page read the payload's error", () => {
  const { app, route } = errorPage()
  expect(app.error?.get()).toEqual(error)
  expect(routeStateOf({ route, app, tree })).toMatchObject({ status: 503, error })
  expect(() => showError(createError({ status: 418, message: "Teapot" }))).toThrow("Teapot")
  expect(app.error?.get()).toEqual(error)
})

test("clearError on an island error page loads the redirect, or the current URL, as a document", async () => {
  errorPage()
  await clearError({ redirect: "/next" })
  await clearError()
  ;(location as { href: string }).href = "http://localhost/docs/boom#top"
  await clearError()
  expect(loaded).toEqual([
    ["assign", "http://localhost/docs/next"],
    ["replace", "http://localhost/docs/boom"],
    ["reload"],
  ])
})

test("a swap away from an island error page takes its error away", async () => {
  const shared = errorPage()
  const swapped = swappedIslandContext(shared, { route: { name: "index" } })
  expect(swapped.app.error).toBeUndefined()
  expect(routeStateOf({ route: swapped.route, app: swapped.app, tree })).toMatchObject({
    status: 200,
    error: undefined,
  })
  await clearError()
  expect(loaded).toEqual([])
})

import { afterEach, expect, spyOn, test } from "bun:test"
import { noteBlocked, setDevWarnings, watchSlow } from "../app/dev-warn.ts"
import { installDevWarnings } from "./dev-warnings.ts"
import type { AdapterClientEntry, ClientContext } from "./types.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

afterEach(() => setDevWarnings(undefined))

const fake = (): AdapterClientEntry => ({ hydrate() {}, mount() {}, update: async () => {} })
const context = (...ids: string[]) =>
  ({
    tree: { components: ids.map((id) => ({ id, component: undefined })) },
    route: { matched: ids.map((name) => ({ name, path: "/" })) },
  }) as unknown as ClientContext

test("after update, a parent route that rendered no Outlet logs one warning per pair", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const adapter = installDevWarnings(fake(), false)
    await adapter.update(context("dwa", "dwa-child"))
    await adapter.mount(context("dwa", "dwa-child"))
    await Bun.sleep(10)
    expect(warn.mock.calls).toEqual([
      ["[hamur] " + diagnostic("HAMUR_W1238", `Route "dwa" rendered no Outlet; "dwa-child" is not shown`)],
    ])
  } finally {
    warn.mockRestore()
  }
})

test("slowMs false sets no timer, a number warns through the console after that time", async () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  ;(globalThis as Record<string, unknown>).location = { pathname: "/here" }
  try {
    installDevWarnings(fake(), false)
    await watchSlow("loader", "a", "/a", () => Bun.sleep(40))
    expect(warn).not.toHaveBeenCalled()
    installDevWarnings(fake(), 10)
    await watchSlow("loader", "a", "/a", () => Bun.sleep(40))
    await watchSlow("async data", "k", undefined, () => Bun.sleep(40))
    expect(warn.mock.calls).toEqual([
      ["[hamur] " + diagnostic("HAMUR_W1239", "loader of a is still running after 0.01 s (/a)")],
      ["[hamur] " + diagnostic("HAMUR_W1239", "async data k is still running after 0.01 s (/here)")],
    ])
  } finally {
    delete (globalThis as Record<string, unknown>).location
    warn.mockRestore()
  }
})

test("a blocked navigation warns in the console and the notice only past 200 ms", () => {
  const warn = spyOn(console, "warn").mockImplementation(() => {})
  try {
    const notices: string[] = []
    installDevWarnings(fake(), false, (text) => void notices.push(text))
    noteBlocked({ path: "/slow", ms: 150, file: "app/pages/slow.load.ts" })
    expect(warn).not.toHaveBeenCalled()
    noteBlocked({ path: "/slow", ms: 300.2, file: "app/pages/slow.load.ts" })
    expect(warn.mock.calls).toEqual([
      ["[hamur] " + diagnostic("HAMUR_W1240", "/slow blocked 300 ms on app/pages/slow.load.ts")],
    ])
    expect(notices).toEqual(["[hamur] /slow blocked 300 ms on app/pages/slow.load.ts"])
  } finally {
    warn.mockRestore()
  }
})

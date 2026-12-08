import { describe, expect, test } from "bun:test"
import { importersOf, lazyRoots, unitKind, unitName, unitsTouched } from "./units.ts"

type Inputs = Bun.BuildMetafile["inputs"]

const ENTRY = "hamur-virtual:#hamur/dev-server-entry"
const input = (imports: Array<[string, Bun.ImportKind?]>, format: "esm" | "cjs" | "json" | "css" = "esm") => ({
  bytes: 1,
  format,
  imports: imports.map(([path, kind = "import-statement"]) => ({ path, kind, original: path })),
})

const graph: Inputs = {
  [ENTRY]: input([["hamur-virtual:#hamur/routes"], ["/app/app.ts"]]),
  "hamur-virtual:#hamur/routes": input([
    ["/app/pages/a.tsx", "dynamic-import"],
    ["/app/pages/b.tsx", "dynamic-import"],
  ]),
  "/app/app.ts": input([["/app/utils/shared.ts"]]),
  "/app/pages/a.tsx": input([["/app/components/leaf.tsx"], ["/app/utils/shared.ts"], ["/app/a.css"]]),
  "/app/pages/b.tsx": input([["/app/utils/shared.ts"], ["/app/data.json"], ["/node_modules/react/index.js"]]),
  "/app/components/leaf.tsx": input([]),
  "/app/utils/shared.ts": input([]),
  "/app/a.css": input([], "css"),
  "/app/data.json": input([], "json"),
  "/node_modules/react/index.js": input([], "cjs"),
  "hamur-query:/app/x.svg?raw": input([]),
}

describe("unit store graph", () => {
  test("a module is its own unit, loaded at run time, or bundled into its importers", () => {
    expect(unitKind("/app/pages/a.tsx", graph["/app/pages/a.tsx"])).toBe("unit")
    expect(unitKind(ENTRY, graph[ENTRY])).toBe("unit")
    expect(unitKind("/node_modules/react/index.js", graph["/node_modules/react/index.js"])).toBe("runtime")
    expect(unitKind("/app/data.json", graph["/app/data.json"])).toBe("runtime")
    expect(unitKind("/app/a.css", graph["/app/a.css"])).toBe("inline")
    expect(unitKind("hamur-query:/app/x.svg?raw", graph["hamur-query:/app/x.svg?raw"])).toBe("inline")
  })

  test("a unit's name stays with its module and the entry is index.mjs", () => {
    expect(unitName(ENTRY, ENTRY)).toBe("index.mjs")
    expect(unitName("/app/pages/a.tsx", ENTRY)).toBe(unitName("/app/pages/a.tsx", ENTRY))
    expect(unitName("/app/pages/a.tsx", ENTRY)).toMatch(/^a-[0-9a-z]+\.mjs$/)
    expect(unitName("/app/pages/a.tsx", ENTRY)).not.toBe(unitName("/other/pages/a.tsx", ENTRY))
  })

  test("an edit rebuilds its own unit, and the units that bundle it, not its importers", () => {
    const importers = importersOf(graph)
    expect([...unitsTouched(graph, importers, ["/app/components/leaf.tsx"])]).toEqual(["/app/components/leaf.tsx"])
    expect([...unitsTouched(graph, importers, ["/app/a.css"])]).toEqual(["/app/pages/a.tsx"])
    expect([...unitsTouched(graph, importers, ["/app/data.json"])]).toEqual([])
  })

  test("the pages that load an edit lazily, or none when the entry imports it", () => {
    const roots = (key: string) => lazyRoots(graph, importersOf(graph), importersOf(graph, false), ENTRY, [key])
    expect(roots("/app/components/leaf.tsx")).toEqual(new Set(["/app/pages/a.tsx"]))
    expect(roots("/app/pages/b.tsx")).toEqual(new Set(["/app/pages/b.tsx"]))
    expect(roots("/app/utils/shared.ts")).toBeUndefined()
  })
})

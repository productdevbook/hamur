import { expect, test } from "bun:test"
import { formatReport, renderClosure, type BuildReport } from "./route-report.ts"

const phases = {} as BuildReport["phases"]

test("a route with render imports ends its line with what a navigation preloads beyond its first load", () => {
  const files = { bytes: 0, files: [] }
  const report: BuildReport = {
    routes: [
      { path: "/", name: "index", mode: "prerendered", serverModule: true, firstLoad: { ...files, gzip: 52_300 } },
      {
        path: "/guide",
        name: "guide",
        mode: "prerendered",
        serverModule: true,
        firstLoad: { ...files, gzip: 900 },
        navigation: { ...files, gzip: 12_400 },
      },
    ],
    server: [],
    phases,
    cache: "off",
  }
  expect(formatReport(report).slice(1, 4)).toEqual([
    "Routes:",
    "  ○ /       52.30 kB",
    "  ○ /guide     900 B  +12.40 kB on navigation",
  ])
})

test("renderClosure walks static and render imports from each named chunk, dependencies first, each chunk once", () => {
  const graph = {
    keys: ["page", "segment", "child", "child-segment", "shared", "layout"],
    imports: [[4], [2], [4], [], [], [4]],
    dynamic: {},
    render: { "0": [1], "2": [3] },
    routes: { guide: 0, "layout:docs": 5 },
  }
  expect(renderClosure(graph, ["guide", "app:root", "layout:docs"]).map((at) => graph.keys[at])).toEqual([
    "shared",
    "child-segment",
    "child",
    "segment",
    "page",
    "layout",
  ])
})

import { expect, test } from "bun:test"
import {
  builtClient,
  clientComponentsOf,
  freshState,
  mappingOf,
  pageFilesOf,
  releaseBuild,
  setClientComponents,
  setMapping,
  setPageFiles,
  setSourceDirs,
  sourceDirsOf,
} from "./build-state.ts"

test("closing one project releases its sources, components and manifest and leaves another project live", () => {
  const buildDir = "/project"
  freshState({ buildDir, target: "client", dev: false })
  const other = freshState({ buildDir: buildDir + "2", target: "client", dev: false })
  try {
    setPageFiles(buildDir, new Set(["page"]))
    setSourceDirs(buildDir, ["layer"])
    setMapping(buildDir, { manifestHash: "one", mapping: {} }, "/")
    setClientComponents(buildDir, () => [{ name: "Map", file: "map" }])
    releaseBuild(buildDir)
    expect(builtClient(buildDir)).toBeUndefined()
    expect(builtClient(buildDir + "2")).toBe(other)
    expect(pageFilesOf({ buildDir })).toBeUndefined()
    expect(clientComponentsOf(buildDir)).toEqual([])
    expect(mappingOf(buildDir)).toBeUndefined()
    expect(sourceDirsOf({ buildDir, rootDir: "/site" })).toEqual(["/site/app"])
  } finally {
    releaseBuild(buildDir + "2")
  }
})

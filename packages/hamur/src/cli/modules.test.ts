import { describe, expect, test } from "bun:test"
import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { FIRST_PARTY_ADAPTERS } from "../adapter/load.ts"
import { FIRST_PARTY_MODULES, moduleRange } from "./modules.ts"

const packages = join(import.meta.dir, "../../..")

describe("first-party module list", () => {
  const isReleasedModule = (dir: string): boolean => {
    try {
      const manifest = JSON.parse(readFileSync(join(packages, dir, "package.json"), "utf8")) as {
        private?: boolean
        peerDependencies?: Record<string, string>
      }
      return manifest.private !== true && "hamur" in (manifest.peerDependencies ?? {})
    } catch {
      return false
    }
  }
  // A package with no hamur peer, such as @hamur/starters, is not a module, and a private one is not released yet: neither joins a module gate.
  const names = readdirSync(packages).filter(
    (dir) => !dir.startsWith("adapter-") && dir !== "hamur" && isReleasedModule(dir),
  )

  test("each module has its range in templateVersions, the exact version of its package.json", async () => {
    for (const item of FIRST_PARTY_MODULES) {
      const { version } = (await Bun.file(join(packages, item.name, "package.json")).json()) as { version: string }
      expect(moduleRange(item.package), item.package).toBe(version)
    }
  })

  test("lists every released module package once", () => {
    expect(FIRST_PARTY_MODULES.map((item) => item.name).sort()).toEqual([...names].sort())
  })

  test("the CMS guide names the libraries hamur module add takes the CMS in", () => {
    const guide = readFileSync(join(packages, "../apps/web/content/12.92-cms.md"), "utf8")
    const libraries = FIRST_PARTY_MODULES.find(({ name }) => name === "cms")!.libraries
    const named = `${libraries.slice(0, -1).join(", ")} or ${libraries.at(-1)}`
    expect(guide).toContain(`takes the module in an app with ${named}`)
  })

  for (const item of FIRST_PARTY_MODULES) {
    test(
      item.package + (item.kind === "module" ? " has a default export" : " has none and says how to use it"),
      async () => {
        const manifest = (await Bun.file(join(packages, item.name, "package.json")).json()) as {
          exports: Record<string, string>
        }
        const entry = manifest.exports["."]
        const source = entry === undefined ? "" : await Bun.file(join(packages, item.name, entry)).text()
        const hasDefault = /^export (?:default\b|\{[^}]*\bdefault\b[^}]*\} from)/m.test(source)
        expect(hasDefault).toBe(item.kind === "module")
        if (item.kind === "package") expect(item.usage).toContain(item.package)
      },
    )
  }

  for (const item of FIRST_PARTY_MODULES) {
    test(item.package + " matches its package and its meta.compatibility", async () => {
      const manifest = (await Bun.file(join(packages, item.name, "package.json")).json()) as { name: string }
      expect(manifest.name).toBe(item.package)
      const source = await Bun.file(join(packages, item.name, "src/module.ts"))
        .text()
        .catch(() => "")
      const declared = /compatibility:\s*\{\s*frameworks:\s*\[([^\]]*)\]/.exec(source)?.[1]
      if (declared !== undefined)
        expect(item.libraries).toEqual(
          declared
            .split(",")
            .map((part) => part.trim().replace(/["']/g, ""))
            .filter(Boolean)
            .sort(),
        )
    })
  }

  for (const item of FIRST_PARTY_MODULES) {
    test(item.package + " is added in every library its package has an entry for", async () => {
      const { exports } = (await Bun.file(join(packages, item.name, "package.json")).json()) as {
        exports: Record<string, string>
      }
      const entries = FIRST_PARTY_ADAPTERS.filter((library) => `./${library}` in exports)
      expect(item.libraries).toEqual(expect.arrayContaining(entries))
    })
  }

  test("a module of every library names every first-party adapter", () => {
    expect(FIRST_PARTY_MODULES.find(({ name }) => name === "seo")!.libraries).toEqual([...FIRST_PARTY_ADAPTERS].sort())
  })

  test.each([
    ["angular", ["alpine", "og-image", "test-utils"]],
    ["qwik", ["alpine", "test-utils"]],
  ])("%s is refused only by a module that has nothing for it", (library, names) => {
    const refused = FIRST_PARTY_MODULES.filter((item) => !item.libraries.includes(library)).map((item) => item.name)
    expect(refused).toEqual(names)
  })
})

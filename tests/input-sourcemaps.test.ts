import { afterEach, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { mkdir, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { basename, dirname, join, resolve } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { mapStack } from "../packages/hamur/src/build/stack.ts"
import { addTransform, defineModule, type TransformOptions } from "../packages/hamur/src/kit/index.ts"
import { createSourceMapper, mergeMappings, type SourceMapV3 } from "../packages/hamur/src/shared/sourcemap.ts"
import { linkPackages } from "./utils/app.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../packages/hamur/src/config/use.ts"))

const roots: string[] = []
afterEach(async () => {
  await Promise.all(roots.splice(0).map((root) => rm(root, { recursive: true, force: true })))
})

/** Puts two lines above the code of the `moved` page and says so in its map. */
const twoLinesAbove: TransformOptions = {
  name: "two-lines-above",
  filter: { id: /[\\/]moved\.\w+$/ },
  transform(code, ctx) {
    const pieces = code.split("\n").map((text, index) => ({
      map: { mappings: ["AAAA", ...Array<string>(text.length).fill("CAAC")].join(",") },
      line: index + 2,
      sourceLine: index,
    }))
    const map: SourceMapV3 = {
      version: 3,
      sources: [basename(ctx.id)],
      sourcesContent: [code],
      names: [],
      mappings: mergeMappings(pieces),
    }
    return { code: `// one\n// two\n${code}`, map }
  },
}

const component = (tag: string, marker: string) => `<${tag}>
const label = "page";

if ("boom" in globalThis) throw new Error("${marker}");
</script>
`
const PAGES = {
  vue: (marker: string) => `<template><p>{{ label }}</p></template>\n\n${component("script setup", marker)}`,
  svelte: (marker: string) => `\n\n${component("script", marker)}<p>{label}</p>\n`,
  tsx: (marker: string) => `const label = "page";

export default function Page() {

  if ("boom" in globalThis)
    throw new Error("${marker}");
  return <p>{label}</p>;
}
`,
}

test.each([
  ["vue", "vue"],
  ["svelte", "svelte"],
  ["react", "tsx"],
] as const)(
  "with %s, an error in a .%s page maps to its line in that file, in the client and the server build",
  async (framework, extension) => {
    const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-input-sourcemaps-")))
    roots.push(root)
    const page = PAGES[extension]
    for (const [file, content] of Object.entries({
      "package.json": JSON.stringify({ name: "input-sourcemaps", type: "module" }),
      "hamur.config.ts": `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "${framework}" }));`,
      [`app/pages/index.${extension}`]: page("index-marker"),
      [`app/pages/moved.${extension}`]: page("moved-marker"),
    })) {
      await mkdir(dirname(join(root, file)), { recursive: true })
      await writeFile(join(root, file), content)
    }
    await linkPackages(root)
    const module = defineModule({ meta: { name: "two-lines-above" }, setup: () => addTransform(twoLinesAbove) })
    await build(
      await createContext({
        rootDir: root,
        overrides: { preset: "bun", build: { sourcemap: "linked" }, use: [module()] },
      }),
    )

    for (const side of ["public", "server"])
      for (const name of ["index", "moved"]) {
        const marker = `${name}-marker`
        const source = `app/pages/${name}.${extension}`
        const line = page(marker).slice(0, page(marker).indexOf(marker)).split("\n").length
        const dir = join(root, ".output", side)
        let found = 0
        for (const entry of await readdir(dir, { recursive: true })) {
          if (!/\.m?js$/.test(entry)) continue
          const file = join(dir, entry)
          const code = await readFile(file, "utf8")
          const at = code.indexOf(marker)
          if (at === -1) continue
          found++
          const before = code.slice(0, at).split("\n")
          const place = [before.length, before.at(-1)!.length + 1] as const
          const map = JSON.parse(await readFile(`${file}.map`, "utf8")) as SourceMapV3
          const position = createSourceMapper(map)(...place)
          expect({ side, name, line: position?.line }).toEqual({ side, name, line })
          expect(resolve(dirname(file), position!.source)).toBe(join(root, source))
          if (extension !== "tsx" && side === "server") expect(position!.content).toBe(page(marker))
          if (extension === "vue") expect(position!.content!.split("\n")[line - 1]).toContain(marker)
          if (side === "server")
            expect(await mapStack(`    at page (${file}:${place.join(":")})`, dir, root)).toStartWith(
              `    at page (${source}:${line}:`,
            )
        }
        expect({ side, name, found: found > 0 }).toEqual({ side, name, found: true })
      }
  },
  120_000,
)

/** Each marker is in code the client build takes out, or in a module only that code imports. */
const serverParts = (library: string) => `import { isomorphic, serverOnly } from "hamur/app";
import { useServerHead } from "@hamur/adapter-${library}";
import { store } from "../lib/store.ts";

const read = serverOnly(() => ["marker-server-only", store]);
const side = isomorphic({ server: () => "marker-isomorphic", client: () => "kept-client" });
globalThis.sides = [read, side];
`
const HEAD = `useServerHead({ title: "marker-head" });\n`
const jsxPage = (library: string) =>
  `${serverParts(library)}\nexport default function Page() {\n  ${HEAD}  return <p>page</p>;\n}\n`

test.each([
  ["react", "tsx", jsxPage("react")],
  ["preact", "tsx", jsxPage("preact")],
  ["solid", "tsx", jsxPage("solid")],
  ["vue", "vue", `<template><p>page</p></template>\n<script setup>\n${serverParts("vue")}${HEAD}</script>\n`],
  ["svelte", "svelte", `<script>\n${serverParts("svelte")}${HEAD}</script>\n<p>page</p>\n`],
] as const)(
  "with %s, no public file holds the server part of a page, also not in an inline map",
  async (framework, extension, page) => {
    // By name, since react-dom lists the SVG attributes marker-start, marker-mid and marker-end.
    const markers = /marker-(?:server-only|isomorphic|head|store)|kept-client/g
    const root = realpathSync(await mkdtemp(join(tmpdir(), "hamur-client-maps-")))
    roots.push(root)
    await mkdir(join(root, "app/pages"), { recursive: true })
    await mkdir(join(root, "app/lib"))
    await writeFile(join(root, "app/lib/store.ts"), `export const store = "marker-store";\n`)
    await writeFile(join(root, "package.json"), JSON.stringify({ name: "client-maps", type: "module" }))
    await writeFile(
      join(root, "hamur.config.ts"),
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "${framework}" }));`,
    )
    await writeFile(join(root, `app/pages/index.${extension}`), page)
    await linkPackages(root)
    await build(
      await createContext({ rootDir: root, overrides: { preset: "bun", build: { sourcemap: { client: "linked" } } } }),
    )
    const dir = join(root, ".output/public")
    const found = new Set<string>()
    let maps = 0
    for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
      if (!entry.isFile()) continue
      if (entry.name.endsWith(".js.map")) maps++
      const text = await readFile(join(entry.parentPath, entry.name), "latin1")
      const decoded = [...text.matchAll(/base64,([A-Za-z0-9+/=]+)/g)].map((match) =>
        Buffer.from(match[1]!, "base64").toString("latin1"),
      )
      for (const part of [text, ...decoded]) for (const [marker] of part.matchAll(markers)) found.add(marker)
    }
    expect(maps).toBeGreaterThan(0)
    expect([...found]).toEqual(["kept-client"])
  },
  120_000,
)

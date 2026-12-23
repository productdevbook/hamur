import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { mkdir, symlink, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { buildFixture, copyFixture, type Fixture } from "./utils/app.ts"
import { removeDirectory } from "./utils/remove.ts"

const SENTINEL = "react.memo_cache_sentinel"
const PROBE = `export default function Probe({ items }: { items: string[] }) {
  return <ul>{items.map((item) => <li key={item}>compiler-probe-{item}</li>)}</ul>;
}
`

const prepare = async (root: string) => {
  await mkdir(join(root, "app/pages"), { recursive: true })
  await writeFile(join(root, "app/pages/compiler-probe.tsx"), PROBE)
}

const sentinels = (dir: string, extension: RegExp) =>
  (readdirSync(dir, { recursive: true }) as string[])
    .filter((file) => extension.test(file))
    .reduce((count, file) => count + readFileSync(join(dir, file), "utf8").split(SENTINEL).length - 1, 0)

let plain: Fixture
let compiled: Fixture

beforeAll(async () => {
  plain = await buildFixture("conformance-react", { prepare })
  compiled = await buildFixture("conformance-react", { prepare, config: { experimental: { reactCompiler: true } } })
}, 180_000)

afterAll(async () => {
  await plain.close()
  await compiled.close()
})

test("the client chunks of a build with experimental.reactCompiler hold the compiler's memo-cache sentinel", () => {
  const client = (app: Fixture) => sentinels(join(app.root, ".output/public"), /\.js$/)
  expect(client(compiled)).toBeGreaterThan(client(plain))
})

test("the server output of a build with experimental.reactCompiler is not memoized", () => {
  const server = (app: Fixture) => sentinels(join(app.root, ".output/server"), /\.mjs$/)
  expect(server(compiled)).toBe(server(plain))
})

test("the compiled app still renders its pages", async () => {
  expect(await compiled.html("/")).toContain("Home")
})

test("the key is a load error outside a react app and for a non-boolean", async () => {
  await expect(buildFixture("conformance-vue", { config: { experimental: { reactCompiler: true } } })).rejects.toThrow(
    `experimental.reactCompiler needs react as the framework or in experimental.islandLibraries (framework is "vue")`,
  )
  await expect(
    buildFixture("conformance-react", { config: { experimental: { reactCompiler: "yes" as never } } }),
  ).rejects.toThrow(`experimental.reactCompiler must be a boolean (got "yes")`)
})

describe("experimental.reactCompiler in a react app that hosts other libraries", () => {
  let root: string
  const output = (name: "plain" | "compiled") => join(root, ".builds", name)

  beforeAll(async () => {
    root = await copyFixture("islands-react-hosts")
    await mkdir(join(root, "node_modules/@acme"), { recursive: true })
    for (const kit of ["solid-kit", "multi-kit"])
      await symlink(join(root, "packages", kit), join(root, "node_modules/@acme", kit))
    // One copy of the fixture, so both builds see the same paths; unminified, so no name depends on React's code.
    for (const name of ["plain", "compiled"] as const) {
      const overrides = {
        experimental: { reactCompiler: name === "compiled" },
        build: { minify: false },
        outputDir: output(name),
      }
      await build(await createContext({ rootDir: root, overrides }))
    }
  }, 240_000)

  afterAll(() => removeDirectory(root))

  /** The client files holding `marker`, less the hashes in chunk names and the directive Bun prints atop an entry's chunk. */
  const chunks = (name: "plain" | "compiled", marker: string) => {
    const dir = join(output(name), "public")
    return (readdirSync(dir, { recursive: true }) as string[])
      .filter((file) => file.endsWith(".js"))
      .map((file) => readFileSync(join(dir, file), "utf8"))
      .filter((code) => code.includes(marker))
      .map((code) =>
        code
          .replace(/^"use no memo";\n/m, "")
          .replace(/-[a-z0-9]{8}\.js/g, ".js")
          .replace(/#hamur-chunk\/[0-9a-f]{12}/g, "#hamur-chunk"),
      )
      .sort()
  }

  test.each([
    "angular-counter",
    "html-counter",
    "preact-counter",
    "preact-pager-tap",
    "solid-counter",
    "layer-badge",
    "kit-counter",
    "multi-solid",
    "svelte-counter",
    "vue-counter",
  ])("the chunk of the foreign island with %s is the same with and without the compiler", (marker) => {
    const compiled = chunks("compiled", marker)
    expect(compiled).not.toEqual([])
    expect(compiled).toEqual(chunks("plain", marker))
  })

  test("the react page is compiled", () => {
    // The sentinel itself, or the name it has when Bun puts it in a chunk of its own.
    const memoized = /memo_cache_sentinel/i
    expect(chunks("compiled", '"react-host"').join("")).toMatch(memoized)
    expect(chunks("plain", '"react-host"').join("")).not.toMatch(memoized)
  })
})

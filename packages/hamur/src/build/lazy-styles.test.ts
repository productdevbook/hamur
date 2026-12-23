import { afterEach, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { HamurConfig } from "../config/types.ts"
import { build } from "./build.ts"
import { createContext } from "./context.ts"
import { markLazyImports } from "./lazy-marks.ts"
import { stylePartsOf } from "./lazy-styles.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

test("stylesheets that stand together in every list and are held together are one part", () => {
  expect(stylePartsOf([["button", "field", "dialog"]], [new Set(["page"])])).toEqual([[["button", "field", "dialog"]]])
  expect(stylePartsOf([["button", "field", "dialog"]], [new Set(["button", "field", "page"])])).toEqual([
    [["button", "field"], ["dialog"]],
  ])
  expect(
    stylePartsOf(
      [
        ["button", "field", "dialog"],
        ["button", "field", "drawer"],
      ],
      [],
    ),
  ).toEqual([
    [["button", "field"], ["dialog"]],
    [["button", "field"], ["drawer"]],
  ])
})

test("two lists with one order each keep it: no part holds stylesheets another list has apart or turned around", () => {
  expect(
    stylePartsOf(
      [
        ["a", "b"],
        ["b", "a"],
      ],
      [],
    ),
  ).toEqual([
    [["a"], ["b"]],
    [["b"], ["a"]],
  ])
})

test("stylesheets a page has another between are parts of their own", () => {
  expect(stylePartsOf([["a", "b"], ["n"]], [], [["a", "n", "b"]])).toEqual([[["a"], ["b"]], [["n"]]])
  expect(stylePartsOf([["a", "b"], ["n"]], [], [["n", "a", "b"]])).toEqual([[["a", "b"]], [["n"]]])
})

test("markLazyImports notes the id of each listed import() as it runs, and leaves the others and what only looks like one", () => {
  const marks = new Map([["./Dialog.tsx", "id1"]])
  const note = '((globalThis.__hamur_lazy??=new Set).add("id1"),import("./Dialog.tsx"))'
  expect(markLazyImports('const load = () => import("./Dialog.tsx")', marks, false)).toBe(`const load = () => ${note}`)
  expect(markLazyImports('import(/* a comment */ "./Dialog.tsx").then(show)', marks, false)).toBe(
    '((globalThis.__hamur_lazy??=new Set).add("id1"),import(/* a comment */ "./Dialog.tsx")).then(show)',
  )
  for (const code of [
    'import("./Other.tsx")',
    "import(`./${name}.tsx`)",
    "const text = 'import(\"./Dialog.tsx\")'",
    '// import("./Dialog.tsx")',
  ])
    expect(markLazyImports(code, marks, false), code).toBeUndefined()
})

const sheet = (name: string) => `.${name}{color:red}`
const opens = (name: string, when: string) =>
  `import { ${name} } from "../parts/open.ts"; export default () => { if (${when}) void ${name}(); return "<h1>page</h1>" }`
const FILES = {
  "app/parts/shown.css": sheet("shown"),
  "app/parts/shown.ts": `import "./shown.css"; export default 1`,
  "app/parts/never.css": sheet("never"),
  "app/parts/never.ts": `import "./never.css"; export default 2`,
  "app/parts/open.ts": `export const shown = () => import("./shown.ts"); export const never = () => import("./never.ts")`,
  "app/pages/index.ts": `export default () => "<h1>home</h1>"`,
  // Reaches the part and never loads it, so its links depend on what another page did.
  "app/pages/reaches.ts": opens("shown", "globalThis.nothing"),
  "app/pages/shows.ts": opens("shown", "true"),
  "app/pages/idle.ts": opens("never", "globalThis.nothing"),
}
const PATHS = ["/", "/reaches", "/shows", "/idle"]

async function documents(prerender: HamurConfig["prerender"], root?: string) {
  if (!root) {
    const app = await createApp(
      FILES,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "static" }));`,
    )
    apps.push(app)
    root = app.root
  }
  const { log, warn } = console
  console.log = console.warn = () => {}
  try {
    await build(await createContext({ rootDir: root, overrides: { prerender: { routes: PATHS, ...prerender } } }))
  } finally {
    Object.assign(console, { log, warn })
  }
  const dir = join(root, ".output/public")
  const names = (await readdir(dir, { recursive: true })).filter((name) => name.endsWith(".html")).toSorted()
  const html = Object.fromEntries(
    await Promise.all(names.map(async (name) => [name, await Bun.file(join(dir, name)).text()] as const)),
  )
  const linked = async (name: string) =>
    (
      await Promise.all(
        [...html[name]!.matchAll(/<link rel="stylesheet" href="([^"]+)"/g)].map(([, url]) =>
          Bun.file(join(dir, url!)).text(),
        ),
      )
    ).join("")
  return { root, html, linked }
}

test("a prerendered page links the CSS of each import() the prerender ran, whatever order the pages were rendered in", async () => {
  const first = await documents({ concurrency: 1 })
  expect(await first.linked("reaches/index.html")).toContain(".shown")
  expect(await first.linked("shows/index.html")).toContain(".shown")
  expect(await first.linked("idle/index.html")).not.toContain(".never")
  expect(await first.linked("index.html")).not.toContain(".shown")
  for (const text of Object.values(first.html)) expect(text).not.toContain("hamur-lazy")
  // buildId and the payloads name the build, so each run is of the same folder.
  for (const prerender of [
    { concurrency: 1, routes: PATHS.toReversed() },
    { concurrency: 8 },
    { workers: 3, concurrency: 1, routes: PATHS.toReversed() },
  ])
    expect((await documents(prerender, first.root)).html).toEqual(first.html)
}, 120_000)

test("pages taken from the prerender cache keep those links", async () => {
  const cached = { cache: true, cacheKey: () => "v1" }
  const first = await documents(cached)
  expect(await first.linked("reaches/index.html")).toContain(".shown")
  expect((await documents(cached, first.root)).html).toEqual(first.html)
}, 120_000)

test("a page keeps in its own stylesheet what its import() loads when that stylesheet cannot be taken apart", async () => {
  const app = await createApp(
    {
      "app/parts/plain.css": sheet("plain"),
      "app/parts/plain.ts": `import "./plain.css"; export default 1`,
      "app/parts/remote.css": `@import "https://styles.example/base.css";\n${sheet("remote")}`,
      "app/parts/remote.ts": `import "./remote.css"; export default 2`,
      "app/pages/remote.ts": `import "../own/a.css"; export default () => { void import("../parts/remote.ts"); return "remote" }`,
      "app/pages/plain.ts": `import "../own/b.css"; export default () => { void import("../parts/plain.ts"); return "plain" }`,
      "app/own/a.css": sheet("own-a"),
      "app/own/b.css": sheet("own-b"),
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await build(hamur)
  const css = async (route: string) =>
    (
      await Promise.all(
        hamur.manifest!.routes[route]!.css.map((url) => Bun.file(join(app.root, ".output/public", url)).text()),
      )
    ).join("")
  expect(await css("remote")).toMatch(/own-a[^]*\.remote|\.remote[^]*own-a/)
  expect(await css("plain")).toContain("own-b")
  expect(await css("plain")).not.toContain(".plain")
  // Its import() then finds the rules in the document and links nothing.
  const { held = [], keys = {} } = hamur.manifest!.lazyStyles!
  expect(keys["route/remote"]).toHaveLength(1)
  expect(held.some(({ by }) => by.includes(hamur.manifest!.routes["remote"]!.css[0]!))).toBe(true)
}, 60_000)

test("a page's own stylesheet ends with the last file it imports, and the rest follows in the order one file has them", async () => {
  const app = await createApp(
    {
      "app/parts/early.css": sheet("early"),
      "app/parts/early.ts": `import "./early.css"; export default 1`,
      "app/parts/inner.css": sheet("inner"),
      "app/parts/inner.ts": `import "./inner.css"; export default 1`,
      "app/parts/last.css": sheet("last"),
      "app/parts/late.css": sheet("late"),
      "app/parts/late.ts": `import "./late.css"; import { step } from "./step.ts"; import "./last.css"; export default step`,
      "app/parts/step.ts": `export const step = () => import("./inner.ts")`,
      "app/parts/open.ts": `export const early = () => import("./early.ts")`,
      "app/own/a.css": sheet("own-a"),
      "app/pages/index.ts": `import { early } from "../parts/open.ts"; import "../own/a.css"; export default () => { void early(); void import("../parts/late.ts"); return "home" }`,
    },
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", preset: "bun" }));`,
  )
  apps.push(app)
  const hamur = await createContext({ rootDir: app.root })
  await build(hamur)
  const read = async (urls: readonly string[]) =>
    (await Promise.all(urls.map((url) => Bun.file(join(app.root, ".output/public", url)).text()))).map((text) =>
      [...text.matchAll(/\.([\w-]+)\s*\{/g)].map(([, name]) => name).join(),
    )
  const { routes, lazyStyles } = hamur.manifest!
  expect(await read(routes["index"]!.css)).toEqual(["early,own-a"])
  expect(await read(lazyStyles!.order["route/index"]!)).toEqual(["late", "inner", "last"])
}, 60_000)

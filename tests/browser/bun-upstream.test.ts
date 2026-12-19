import { afterAll, beforeAll, expect } from "bun:test"
import { bunPage, type BunPage } from "../utils/bun-page.ts"
import { browserDescribe, browserTest, editFileAtomically, SERVER_TIMEOUT, type Page } from "./runner.ts"

/** A module that shows `name` and the version in its text, counts its runs and accepts its own update. */
const shown = (name: string, imports = "") =>
  `${imports}
const page = globalThis as unknown as Record<string, number>
page.${name}Runs = (page.${name}Runs ?? 0) + 1
document.body.dataset.${name} = "v1"
import.meta.hot.accept()
`

/** A module that only counts its runs and accepts nothing. */
const counted = (name: string) =>
  `const page = globalThis as unknown as Record<string, number>
page.${name}Runs = (page.${name}Runs ?? 0) + 1
export const ${name} = 1
`

const runs = (page: Page, name: string) => page.evaluate<number>(`globalThis.${name}Runs`)

/** Updates reach the page in order, so what the first edit ran again has run when the second one shows. */
async function editTwice(page: Page, root: string, file: string, name: string): Promise<void> {
  const version = () => page.evaluate<string | null>(`document.body.dataset.${name} ?? null`)
  await page.waitFor(version, (text) => text === "v1", `${file} to run`)
  await page.waitForHotSocket()
  for (const [from, to] of [
    ["v1", "v2"],
    ["v2", "v3"],
  ] as const) {
    await editFileAtomically(root, file, (text) => text.replace(`"${from}"`, () => `"${to}"`))
    await page.waitFor(version, (text) => text === to, `${to} of ${file}`)
  }
}

browserDescribe("Bun on its own, an onResolve that answers nothing (oven-sh/bun#19951)", () => {
  let server: BunPage
  beforeAll(async () => {
    server = await bunPage(
      { "entry.ts": 'import "./page.ts"\n', "page.ts": shown("page") },
      {
        plugin: `export default {
  name: "answers-nothing",
  setup(build: Bun.PluginBuilder) {
    build.onResolve({ filter: /./ }, () => undefined)
  },
}
`,
      },
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "the page finds its script, and an edit replaces the module without a reload",
    { label: "bun-resolve-nothing", origin: () => server.origin },
    async (page) => {
      await page.gotoScriptFree("/")
      await editTwice(page, server.root, "page.ts", "page")
      expect(await runs(page, "page")).toBe(3)
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})

browserDescribe("Bun on its own, a virtual module of two importers (oven-sh/bun#47398)", () => {
  let server: BunPage
  beforeAll(async () => {
    server = await bunPage(
      {
        "entry.ts": 'import "./first.ts"\nimport "./second.ts"\n',
        "first.ts": shown("first", 'import "virtual:made"'),
        "second.ts": shown("second", 'import "virtual:made"'),
      },
      {
        plugin: `export default {
  name: "virtual",
  setup(build: Bun.PluginBuilder) {
    build.onResolve({ filter: /^virtual:/ }, ({ path }) => ({ path: path.slice("virtual:".length), namespace: "virtual" }))
    build.onLoad({ filter: /./, namespace: "virtual" }, () => ({ contents: ${JSON.stringify(counted("made"))}, loader: "ts" }))
  },
}
`,
      },
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "an edit of one importer runs neither the virtual module nor the other importer again",
    { label: "bun-virtual-importers", origin: () => server.origin },
    async (page) => {
      await page.gotoScriptFree("/")
      await editTwice(page, server.root, "first.ts", "first")
      expect({
        first: await runs(page, "first"),
        second: await runs(page, "second"),
        made: await runs(page, "made"),
      }).toEqual({ first: 3, second: 1, made: 1 })
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})

browserDescribe("Bun on its own, an onResolve of one namespace (oven-sh/bun#50146)", () => {
  let server: BunPage
  beforeAll(async () => {
    server = await bunPage(
      {
        "entry.ts": 'import "./page.ts"\n',
        "page.ts": shown("page", 'import "./library.ts"\nimport "virtual:made"'),
        "library.ts": counted("library"),
        "other.ts": counted("other"),
      },
      {
        plugin: `export default {
  name: "virtual",
  setup(build: Bun.PluginBuilder) {
    build.onResolve({ filter: /^virtual:/ }, ({ path }) => ({ path: path.slice("virtual:".length), namespace: "virtual" }))
    build.onResolve({ filter: /.*/, namespace: "virtual" }, () => ({ path: import.meta.dir + "/other.ts" }))
    build.onLoad({ filter: /./, namespace: "virtual" }, () => ({ contents: 'import "./library.ts"', loader: "ts" }))
  },
}
`,
      },
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "it answers for the imports of the virtual module and for none of a file",
    { label: "bun-resolve-namespace", origin: () => server.origin },
    async (page) => {
      await page.gotoScriptFree("/")
      await editTwice(page, server.root, "page.ts", "page")
      expect({
        page: await runs(page, "page"),
        library: await runs(page, "library"),
        other: await runs(page, "other"),
      }).toEqual({ page: 3, library: 1, other: 1 })
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})

browserDescribe("Bun on its own, a file a plugin puts in an import's place (oven-sh/bun#47398)", () => {
  let server: BunPage
  beforeAll(async () => {
    server = await bunPage(
      {
        "entry.ts": 'import "./page.ts"\nimport "./second.ts"\n',
        "page.ts": shown("page", 'import "./library.ts"'),
        "second.ts": shown("second", 'import "./library.ts"'),
        "shim.ts": `export * from "./library.ts"\n${counted("shim")}`,
        "library.ts": counted("library"),
      },
      {
        plugin: `export default {
  name: "shim",
  setup(build: Bun.PluginBuilder) {
    build.onResolve({ filter: /library\\.ts$/ }, ({ importer }) =>
      importer.endsWith("page.ts") ? { path: import.meta.dir + "/shim.ts" } : undefined,
    )
  },
}
`,
      },
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "an edit of the importer runs neither the file nor what it exports again, and the page has one copy",
    { label: "bun-shim", origin: () => server.origin },
    async (page) => {
      await page.gotoScriptFree("/")
      await editTwice(page, server.root, "page.ts", "page")
      expect({
        page: await runs(page, "page"),
        shim: await runs(page, "shim"),
        library: await runs(page, "library"),
        second: await runs(page, "second"),
      }).toEqual({ page: 3, shim: 1, library: 1, second: 1 })
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})

browserDescribe("Bun on its own, a circle with a top-level await (oven-sh/bun#40248)", () => {
  let server: BunPage
  beforeAll(async () => {
    server = await bunPage({
      "entry.ts": 'import { read } from "./reader.ts"\ndocument.body.dataset.answer = read()\n',
      "reader.ts": 'import { late } from "./late.ts"\nexport const read = () => late\nexport const name = "reader"\n',
      "late.ts":
        'import { name } from "./reader.ts"\nexport const late = await Promise.resolve("late")\nexport const reader = () => name\n',
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "gives each module of the circle the exports of the other",
    { label: "bun-await-circle", origin: () => server.origin },
    async (page) => {
      await page.gotoScriptFree("/")
      await page.waitFor(
        () => page.evaluate<string | null>("document.body.dataset.answer ?? null"),
        (answer) => answer === "late",
        "the answer",
      )
      expect(page.problems()).toEqual([])
    },
  )
})

browserDescribe("Bun on its own, a page of more than 512 modules with CSS (oven-sh/bun#48078)", () => {
  const MODULES = 600
  let server: BunPage
  beforeAll(async () => {
    const modules = Array.from({ length: MODULES }, (_, at) => `./modules/m${at}.ts`)
    server = await bunPage({
      ...Object.fromEntries(modules.map((path) => [path, counted("module")])),
      "entry.ts": ["./style.css", ...modules, "./page.ts"].map((path) => `import "${path}"\n`).join(""),
      "style.css": '@import "./base.css";\nbody { color: red; }\n',
      "base.css": "html { margin: 0; }\n",
      "page.ts": shown("page", 'import "./far.ts"'),
      "far.ts": counted("far"),
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "the first edit of a module runs that module alone",
    { label: "bun-large-graph", origin: () => server.origin },
    async (page) => {
      await page.gotoScriptFree("/")
      await editTwice(page, server.root, "page.ts", "page")
      expect({
        page: await runs(page, "page"),
        far: await runs(page, "far"),
        module: await runs(page, "module"),
      }).toEqual({ page: 3, far: 1, module: MODULES })
      expect(page.documents).toHaveLength(1)
      expect(page.problems()).toEqual([])
    },
  )
})

import { afterAll, beforeAll, expect } from "bun:test"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { createSourceMapper, type SourceMapV3 } from "../../packages/hamur/src/shared/sourcemap.ts"
import { appOf, PARTS, writeManyPages } from "../utils/many-pages.ts"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

type Server = Awaited<ReturnType<typeof previewFixture>>

interface Case {
  files: Record<string, string>
  /** An expression of the page and what it gives. */
  gives?: [expression: string, value: unknown]
  /** Names that `__order` holds in this order. */
  order?: string[]
}

const ran = (name: string) => `(globalThis.__order ??= []).push("${name}");\n`

const plugin = (name: string, before = "") => `import { definePlugin } from "hamur/app";
${before}
${ran(name)}export default definePlugin(() => { globalThis.__order.push("${name} runs"); });
`

const config = (build: string) => `import { defineConfig } from "hamur"
export default defineConfig(() => ({ framework: "react", build: { ${build} } }))
`

const collector = `plugins: [{ name: "collect", setup(build) {
  if (build.config.target !== "browser") return
  const seen = new Set()
  const count = (key) => { globalThis[key] = (globalThis[key] ?? 0) + 1 }
  count("__setups")
  build.onLoad({ filter: /part\\d+\\.js$/ }, async ({ path }) => { seen.add(path); return { contents: await Bun.file(path).text(), loader: "js" } })
  build.onEnd(() => { count("__ends"); Bun.write(process.cwd() + "/collected.json", JSON.stringify([seen.size, globalThis.__setups, globalThis.__ends])) })
} }]`

const virtual = `plugins: [{ name: "virtual", setup(build) {
  build.onResolve({ filter: /^my:/ }, ({ path }) => ({ path: path.slice(3), namespace: "my" }))
  build.onLoad({ filter: /.*/, namespace: "my" }, () => ({ contents: 'globalThis.config = { value: 7 }; export const a = 1;', loader: "js" }))
} }]`

/** What a rebuild of the start from its source gets wrong. */
const CASES: Record<string, Case> = {
  "JSX in a .js file": {
    files: {
      "app/Box.js": `export const Box = () => <b>box</b>;\n${ran("box")}`,
      "app/app.jsx": appOf('import { Box } from "./Box.js";', "globalThis.__given = Box().type;"),
    },
    gives: ["globalThis.__given", "b"],
  },
  "an async macro": {
    files: {
      "app/macro.js": 'export async function now() { await 1; return "macro" }\n',
      "app/uses-macro.js": 'import { now } from "./macro.js" with { type: "macro" };\nexport const value = now();\n',
      "app/app.jsx": appOf('import { value } from "./uses-macro.js";', "globalThis.__given = value;"),
    },
    gives: ["globalThis.__given", "macro"],
  },
  "a top-level await behind a conditional arrow": {
    files: {
      "app/plugins/a.client.js": plugin(
        "plugin a",
        'const page = globalThis.fast ? () => 1 : await import("../pages/p1.jsx"); globalThis.__given = typeof page;',
      ),
      "app/plugins/b.client.js": plugin("plugin b"),
    },
    gives: ["globalThis.__given", "object"],
    order: ["plugin b", "page1", "plugin a", "root"],
  },
  "a root module with CSS that a later one needs": {
    files: {
      "app/theme.css": "h2 { color: red; }\n",
      "app/theme.js": `import "./theme.css";\nglobalThis.theme = { color: "red" };\n${ran("theme")}`,
      "app/uses-theme.js": `${ran("uses theme")}export const color = globalThis.theme.color;\n`,
      "app/app.jsx": appOf(
        'import "./theme.js";\nimport { color } from "./uses-theme.js";',
        "globalThis.__given = color;",
      ),
    },
    gives: ["globalThis.__given", "red"],
    order: ["theme", "uses theme", "root"],
  },
  "a root module of a plugin's namespace that a later one needs": {
    files: {
      "hamur.config.ts": config(virtual),
      "app/reads.js": "export const value = globalThis.config.value;\n",
      "app/app.jsx": appOf('import "my:config";\nimport { value } from "./reads.js";', "globalThis.__given = value;"),
    },
    gives: ["globalThis.__given", 7],
  },
  "a conditional require()": {
    files: {
      "app/legacy.cjs": 'globalThis.__legacy = true;\nthrow new Error("legacy browser only");\n',
      "app/app.jsx": appOf("", 'if (!globalThis.fetch) require("./legacy.cjs");'),
    },
    gives: ["globalThis.__legacy === undefined", true],
  },
  "a .js file imported as text": {
    files: {
      "app/snippet.js": `${ran("snippet")}export const a = 1;\n`,
      "app/app.jsx": appOf(
        'import snippet from "./snippet.js" with { type: "text" };',
        "globalThis.__given = snippet;",
      ),
    },
    gives: ['[globalThis.__given.includes("export const a"), globalThis.__order.includes("snippet")]', [true, false]],
  },
  "a page whose text holds a source map comment": {
    files: {
      "app/pages/p1.jsx": `import { part1 } from "../parts/part1.js";
const text = \`code
//# sourceMappingURL=x.map\`;
export default () => <main><h1>page 1</h1><pre>{text}{part1()}</pre></main>;
`,
    },
    gives: ["document.querySelector('pre').textContent", "code\n//# sourceMappingURL=x.mappart 1"],
  },
  "a plugin that collects what it loads": {
    files: { "hamur.config.ts": config(collector) },
  },
  "bindings that change and an import cycle": {
    files: {
      "node_modules/counting/package.json": '{ "name": "counting", "type": "module", "main": "index.js" }\n',
      "node_modules/counting/index.js": `${ran("counting")}export let count = 0;\nexport const add = () => ++count;\n`,
      "app/cycle/a.js": `import { b } from "./b.js";\n${ran("a")}export const a = () => "a";\nexport const viaB = () => b();\n`,
      "app/cycle/b.js": `import { a } from "./a.js";\n${ran("b")}export const b = () => a() + "b";\n`,
      "app/app.jsx": appOf(
        'import { add } from "counting";\nimport { viaB } from "./cycle/a.js";',
        "globalThis.__add = add; globalThis.__cycle = viaB();",
      ),
      "app/pages/p1.jsx": `import { count } from "counting";
import { part1 } from "../parts/part1.js";
import { b } from "../cycle/b.js";
${ran("page1")}globalThis.__given = () => [globalThis.__add(), count, globalThis.__cycle, b()];
export default () => <main><h1>page 1</h1>{part1()}</main>;
`,
    },
    gives: ["globalThis.__given()", [1, 1, "ab", "ab"]],
  },
}

const order = (page: Page) => page.evaluate<string[]>("globalThis.__order")

browserDescribe("the joined chunks of a start keep what Bun made of the app", () => {
  const servers = new Map<string, Server>()
  beforeAll(async () => {
    for (const [at, [name, { files }]] of Object.entries(CASES).entries())
      servers.set(name, await previewFixture("basic-react", `start-${at}`, (root) => writeManyPages(root, files)))
  }, SERVER_TIMEOUT * 3)
  afterAll(() => Promise.all([...servers.values()].map((server) => server.stop())))

  for (const [at, [name, { gives, order: expected }]] of Object.entries(CASES).entries()) {
    const target = {
      label: `react-start-${at}`,
      origin: () => servers.get(name)!.origin,
      output: () => servers.get(name)?.output() ?? "",
    }
    browserTest(name, target, async (page) => {
      await page.goto("/p1")
      await page.waitForText("page 1")
      await page.settle()
      if (gives) expect(await page.evaluate(gives[0])).toEqual(gives[1])
      const names = await order(page)
      expect(names).toEqual([...new Set(names)])
      for (let part = 0; part < PARTS; part++) expect(names).toContain(`part${part}`)
      if (expected) expect(names.filter((other) => expected.includes(other))).toEqual(expected)
      await page.click("two")
      await page.waitForText("page 2")
      expect(page.documents).toHaveLength(1)
      expect(await order(page)).toEqual([...new Set(await order(page))])
      expect(page.problems()).toEqual([])
      const collected = join(servers.get(name)!.root, "collected.json")
      if (name.includes("collects")) expect(JSON.parse(readFileSync(collected, "utf8"))).toEqual([PARTS, 1, 1])
    })
  }
})

browserDescribe("the joined chunks of an app of many pages", () => {
  let server: Server | undefined
  const part = `export function explode() {
  throw new Error("boom in part 3");
}
globalThis.explode = explode;
${ran("part3")}export const part3 = () => "part 3";
`
  beforeAll(async () => {
    server = await previewFixture("basic-react", "start-many", (root) =>
      writeManyPages(root, {
        "hamur.config.ts": config('sourcemap: { client: "linked" }'),
        "app/parts/part3.js": part,
        "app/plugins/a.client.js": plugin("plugin a", 'import { part9 } from "../parts/part9.js"; part9();'),
        "app/plugins/b.client.js": plugin("plugin b"),
      }),
    )
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())
  const target = { label: "react-start-many", origin: () => server!.origin, output: () => server?.output() ?? "" }
  const publicDir = () => join(server!.root, ".output/public/_hamur")
  const fileWith = (text: string) => {
    const file = readdirSync(publicDir()).find(
      (name) => name.endsWith(".js") && readFileSync(join(publicDir(), name), "utf8").includes(text),
    )
    if (!file) throw new Error(`no script holds ${text}`)
    return file
  }

  browserTest("the plugins' modules run first, then the root's, and the page works", target, async (page) => {
    await page.goto("/p1")
    await page.click("part 1 part 4 part 12 0")
    await page.waitForText("part 1 part 4 part 12 1")
    const names = await order(page)
    expect(names).toEqual([...new Set(names)])
    expect(names.slice(0, 3)).toEqual(["part9", "plugin a", "plugin b"])
    expect(names.indexOf("plugin b runs")).toBeLessThan(names.indexOf("part0"))
    expect(names.filter((name) => /^part(?!9)/.test(name) || name === "root")).toEqual([
      ...Array.from({ length: PARTS }, (_, at) => `part${at}`).filter((name) => name !== "part9"),
      "root",
    ])
    expect(await page.evaluate<string>("getComputedStyle(document.querySelector('h1')).color")).toBe("rgb(4, 5, 6)")
    expect(page.problems()).toEqual([])
  })

  browserTest("the stack of an error in a joined file leads to the app's file and line", target, async (page) => {
    await page.goto("/p1")
    await page.settle()
    const stack = await page.evaluate<string>("(() => { try { explode() } catch (error) { return error.stack } })()")
    const [, file, line, column] = /\/_hamur\/([\w.-]+\.js):(\d+):(\d+)/.exec(stack)!
    const map = JSON.parse(readFileSync(join(publicDir(), `${file}.map`), "utf8")) as SourceMapV3
    const found = createSourceMapper(map)(Number(line), Number(column))!
    expect(found.source).toEndWith("app/parts/part3.js")
    expect(found.line).toBe(2)
    expect(found.content).toBe(part)
  })

  browserTest("a joined file that fails once is asked for again and the page starts", target, async (page) => {
    const failing = await page.failRequests(`/_hamur/${fileWith("part 5")}`, 1)
    await page.goto("/p1")
    await page.waitForText("page 1")
    await page.click("part 1 part 4 part 12 0")
    await page.waitForText("part 1 part 4 part 12 1")
    expect(failing.failed()).toBe(1)
    expect(page.documents.length).toBeLessThanOrEqual(2)
  })
})

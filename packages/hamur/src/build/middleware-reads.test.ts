import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { readFactsOf } from "../scan/page-reads.ts"
import { createMiddlewareReader } from "./middleware-reads.ts"

const HEAD = 'import { addRouteMiddleware, defineRouteMiddleware } from "hamur/app";\n'
const FREE = "defineRouteMiddleware(() => {}, { readsWait: false })"

let root: string
beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-middleware-reads-"))
  const files = {
    "package.json": '{ "imports": { "#guards/*": "./app/guards/*.ts" } }',
    "app/guards/free.ts": `${HEAD}export default ${FREE};\nexport const named = ${FREE};\n`,
    "app/guards/waiting.ts": `${HEAD}export default defineRouteMiddleware(() => {});\n`,
    "app/guards/plain.ts": "export default () => {};\n",
    "app/guards/const.ts": `${HEAD}const guard = ${FREE};\nexport { guard, guard as default };\n`,
    "app/guards/again.ts": 'export { default, named as other } from "./free.ts";\n',
    "app/guards/all.ts": 'export * from "./free.ts";\n',
    "app/guards/circle.ts": 'import own from "./circle.ts";\nexport default own;\n',
    "node_modules/guards/package.json": '{ "name": "guards", "type": "module", "exports": "./index.js" }',
    "node_modules/guards/index.js": `${HEAD}export const auth = () => {};\nexport const free = ${FREE};\n`,
  }
  for (const [name, source] of Object.entries(files)) {
    await mkdir(dirname(join(root, name)), { recursive: true })
    await Bun.write(join(root, name), source)
  }
})
afterAll(() => rm(root, { recursive: true, force: true }))

const readerOf = () => createMiddlewareReader((path) => path.slice(root.length + 1))

/** Whether the reads of a page with `meta` wait for its middleware; `more`: the code before it. */
async function waits(meta: string, more = ""): Promise<boolean> {
  const file = join(root, "app/pages/index.ts")
  const source = `${HEAD}${more}\nexport const meta = { ${meta} };\n`
  await Bun.write(file, source)
  const reader = readerOf()
  const facts = readFactsOf(file, source, "app/pages/index.ts", (code, at) => reader.meta(file, code, at))
  expect(facts.middleware).toBe(true)
  return facts.waits.includes("middleware")
}

/** Rows with the code before `meta`: a test function with more parameters than its row has values gets `done` for the next one. */
const withCode = (rows: Array<[what: string, meta: string, more?: string]>) =>
  rows.map(([what, meta, more = ""]): [what: string, meta: string, more: string] => [what, meta, more])

describe("no read waits for the middleware of a page", () => {
  test.each(
    withCode([
      ["in place", `middleware: ${FREE}`],
      ["in a list", `middleware: [${FREE}, ${FREE}]`],
      ["in a const", "middleware: guard", `const guard = ${FREE};`],
      ["of the name middleware", "middleware", `const middleware = ${FREE};`],
      ["a default import", "middleware: [free]", 'import free from "../guards/free.ts";'],
      ["a named import", "middleware: [own]", 'import { named as own } from "../guards/free.ts";'],
      ["an import without its extension", "middleware: [free]", 'import free from "../guards/free";'],
      ["a const the file exports by name", "middleware: [guard]", 'import { guard } from "../guards/const.ts";'],
      ["a const exported as default", "middleware: [guard]", 'import guard from "../guards/const.ts";'],
      [
        "exported from another file",
        "middleware: [again, other]",
        'import again, { other } from "../guards/again.ts";',
      ],
      ["an alias of package.json", "middleware: [free]", 'import free from "#guards/free";'],
      ["a package's", "middleware: [free]", 'import { free } from "guards";'],
      [
        "a package's, wrapped",
        "middleware: [defineRouteMiddleware(auth, { readsWait: false })]",
        'import { auth } from "guards";',
      ],
      [
        "the function under another name",
        "middleware: define(() => {}, { readsWait: false })",
        'import { defineRouteMiddleware as define } from "hamur/app";',
      ],
      [
        "with a comment and a trailing comma",
        "middleware: [defineRouteMiddleware(() => {}, { readsWait: false /* the handlers check */ },),]",
      ],
    ]),
  )("%s", async (_, meta, more) => {
    expect(await waits(meta, more)).toBe(false)
  })
})

describe("the reads wait for the middleware of a page", () => {
  test.each(
    withCode([
      ["without the option", "middleware: defineRouteMiddleware(() => {})"],
      ["with readsWait: true", "middleware: defineRouteMiddleware(() => {}, { readsWait: true })"],
      ["that is a plain function", "middleware: () => {}"],
      ["that is a method", "middleware() {}"],
      ["beside one that says nothing", `middleware: [${FREE}, () => {}]`],
      [
        "of another defineRouteMiddleware",
        `middleware: define(() => {}, { readsWait: false })`,
        "const define = (fn) => fn;",
      ],
      ["a condition chooses", `middleware: DEV ? ${FREE} : ${FREE}`],
      ["that goes on after the call", `middleware: ${FREE}.bind(null)`],
      ["spread from a list", "middleware: [...guards]", `const guards = [${FREE}];`],
      ["of a list in a const", "middleware: guards", `const guards = [${FREE}];`],
      ["in a let", "middleware: guard", `let guard = ${FREE};`],
      ["a function gives", "middleware: make()", `const make = () => ${FREE};`],
      ["of a namespace", "middleware: guards.named", 'import * as guards from "../guards/free.ts";'],
      ["behind export *", "middleware: named", 'import { named } from "../guards/all.ts";'],
      ["whose file says nothing", "middleware: waiting", 'import waiting from "../guards/waiting.ts";'],
      ["whose file is a plain function", "middleware: plain", 'import plain from "../guards/plain.ts";'],
      ["a package's that says nothing", "middleware: auth", 'import { auth } from "guards";'],
      ["whose file is not there", "middleware: gone", 'import gone from "../guards/gone.ts";'],
      ["whose file imports itself", "middleware: circle", 'import circle from "../guards/circle.ts";'],
      [
        "behind a spread argument",
        "middleware: defineRouteMiddleware(...pair, { readsWait: false })",
        "const pair = [() => {}, {}];",
      ],
    ]),
  )("%s", async (_, meta, more) => {
    expect(await waits(meta, more)).toBe(true)
  })
})

test.each(["{ readsWait: on }", "{ readsWait: 0 }", "{ ...options }", "{ [key]: false }", "options"])(
  "options of %s fail the build",
  async (options) => {
    await expect(waits(`middleware: defineRouteMiddleware(() => {}, ${options})`)).rejects.toThrow(
      "readsWait in app/pages/index.ts must be the literal true or false",
    )
  },
)

test.each([
  ["adds none", "export default () => {};", { adds: false, waits: false }],
  [
    "adds one that says so",
    `export default ({ app }) => { addRouteMiddleware(${FREE}, { app }) };`,
    { adds: true, waits: false },
  ],
  [
    "adds a const of it that says so",
    `const guard = ${FREE};\nexport default ({ app }) => { addRouteMiddleware(guard, { app }) };`,
    { adds: true, waits: false },
  ],
  [
    "adds one that does not",
    "export default ({ app }) => { addRouteMiddleware(() => {}, { app }) };",
    { adds: true, waits: true },
  ],
  [
    "adds one of each",
    `export default ({ app }) => { addRouteMiddleware(${FREE}, { app }); addRouteMiddleware(() => {}, { app }) };`,
    { adds: true, waits: true },
  ],
  [
    "adds a parameter of the name of a const",
    `const guard = ${FREE};\nconst add = (guard, app) => addRouteMiddleware(guard, { app });\nexport default ({ app }) => add(() => {}, app);`,
    { adds: true, waits: true },
  ],
  [
    "hands addRouteMiddleware on",
    "export default ({ app }) => app.use(addRouteMiddleware);",
    { adds: true, waits: true },
  ],
])("a plugin that %s", async (_, code, expected) => {
  const file = join(root, "app/plugins/guard.ts")
  await Bun.write(file, HEAD + code)
  expect(readerOf().plugin(file)).toEqual(expected)
})

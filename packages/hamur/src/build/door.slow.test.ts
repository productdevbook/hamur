import { afterEach, expect, test } from "bun:test"
import { mkdir, symlink, unlink } from "node:fs/promises"
import { basename, join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { build } from "./build.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { chainSignatures, doorFiles, doorModule, doorTable, unexportedRoutes, unreachedWarning } from "./functions.ts"
import { buildServer } from "./server.ts"
import { typegen } from "./typegen.ts"
import { diagnostic } from "../shared/diagnostics/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 30_000
const REPO = join(import.meta.dir, "../../../..")
const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const H = `import { defineHandler } from "hamur/server";\n`
const fn = (name: string, body = `"${name}"`, extra = "") =>
  `export const ${name} = defineHandler({ ${extra}handler: () => ${body} });\n`
const idOf = (text: string) => new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 16)
const LAYERED = `import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base()] }));`
const BASE = {
  "layers/base/hamur.config.ts": "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
}

async function appOf(files: Record<string, string>, config?: string): Promise<FakeApp> {
  const app = await createApp({ "app/pages/index.ts": `export default () => "home";`, ...files }, config)
  apps.push(app)
  await linkPackages(app.root)
  return app
}

async function table(files: Record<string, string>, config?: string) {
  const app = await appOf(files, config)
  return doorTable(await createContext({ rootDir: app.root }))
}

const refusal = (files: Record<string, string>, config?: string) =>
  table(files, config).then(
    () => "",
    (error: Error) => error.message,
  )
const run = async (app: FakeApp, target: "client" | "server") =>
  createContext({ rootDir: app.root })
    .then((hamur): Promise<unknown> => (target === "client" ? buildClient(hamur) : buildServer(hamur)))
    .then(
      () => "",
      (error: Error) => error.message,
    )

test(
  "only module-level definitions supply handler routes and warnings",
  async () => {
    const app = await appOf({
      "server/index.ts": `export { list } from "./items";`,
      "server/items.ts":
        H +
        `function preview() {
      const list = defineHandler({ method: "GET", route: "/preview", handler: () => [] });
      const draft = defineHandler({ method: "GET", route: "/draft", handler: () => [] });
    }` +
        fn("list", "[]", 'method: "GET", route: "/items", '),
    })
    const hamur = await createContext({ rootDir: app.root })
    const { doors } = doorTable(hamur)
    expect([...doors.values()][0]![0]!.handler.route).toBe("/items")
    expect(unexportedRoutes(hamur)).toEqual([])
  },
  LOAD_TIMEOUT,
)

test(
  "two exports of one handler use the same client stub",
  async () => {
    const { doors } = await table({
      "server/index.ts": `export { save, oldSave } from "./items";`,
      "server/items.ts": H + `const save = defineHandler({handler: () => 1}); export { save, save as oldSave };`,
    })
    const [file, entries] = [...doors][0]!
    const client = doorModule(file, entries, "client", "/")
    expect(client).toContain("export { save as save }")
    expect(client).toContain("export { save as oldSave }")
  },
  LOAD_TIMEOUT,
)

test(
  "readDoor resolves an extensionless re-export to a .tsx file or a folder's index.tsx",
  async () => {
    const { doors } = await table({
      "server/index.ts": `export { og } from "./api/og/og";\nexport * from "./cards";\n`,
      "server/api/og/og.tsx": H + fn("og"),
      "server/cards/index.tsx": H + fn("card"),
    })
    const entries = [...doors.values()][0]!
    expect(entries.map(({ name }) => name).sort()).toEqual(["card", "og"])
  },
  LOAD_TIMEOUT,
)

test(
  "readDoor follows named, renamed and star re-exports, nested barrels and import then export, and reads a local definition",
  async () => {
    const { doors } = await table({
      "server/index.ts": `import { imported } from "./c.ts";\nimport type { T } from "./c.ts";\nexport { a, b as c } from "./a.ts";\nexport * from "./billing/index.ts";\nexport { imported };\nexport type { T };\n`,
      "server/a.ts": H + fn("a") + fn("b") + `export const HELPER = 1;\n`,
      "server/billing/index.ts": `export * from "./inner.ts";\n`,
      "server/billing/inner.ts":
        H +
        `const charge = defineHandler({ handler: () => 1 });\nexport { charge };\nexport type Row = { id: number };\n`,
      "server/c.ts": H + fn("imported") + `export type T = string;\n`,
    })
    const entries = [...doors.values()][0]!
    expect(entries.map(({ name, exported }) => [name, exported]).sort()).toEqual([
      ["a", "a"],
      ["c", "b"],
      ["charge", "charge"],
      ["imported", "imported"],
    ])
  },
  LOAD_TIMEOUT,
)

test(
  "an app handler's id is SHA-256 over #server#<name>, a layer's over #server/<name>#<export>; moving the definition keeps it; the label names the file",
  async () => {
    const files = {
      "server/index.ts": `export { getPost } from "./posts/queries.ts";\nexport { getPost as getBase } from "#server/base";\n`,
      "server/posts/queries.ts": H + fn("getPost"),
      "layers/base/server/index.ts": `export { getPost } from "./q.ts";\n`,
      "layers/base/server/q.ts": H + fn("getPost"),
      ...BASE,
    }
    const hamur = await createContext({ rootDir: (await appOf(files, LAYERED)).root })
    const rows = doorFiles(hamur).flatMap((found) => found.exports)
    expect(
      rows.map(({ id, label, name }) => ({ id, label, name })).sort((a, b) => a.label.localeCompare(b.label)),
    ).toEqual([
      { id: idOf("#server/base#getPost"), label: "base/q.ts#getPost", name: "base.getPost" },
      { id: idOf("#server#getPost"), label: "posts/queries.ts#getPost", name: "getPost" },
    ])
    const moved = {
      ...files,
      "server/index.ts": files["server/index.ts"].replace("./posts/queries.ts", "./content/q.ts"),
      "server/content/q.ts": files["server/posts/queries.ts"],
    }
    const after = doorTable(await createContext({ rootDir: (await appOf(moved, LAYERED)).root }))
    expect(after.doors.get(after.roots[0]!.door)![0]!.handler.id).toBe(idOf("#server#getPost"))
  },
  LOAD_TIMEOUT,
)

test(
  "`name` in a layer's config names it; one definition exported twice has one id",
  async () => {
    const { doors, roots } = await table(
      {
        "server/index.ts": `export { x, x as y } from "#server/renamed";\n`,
        "layers/base/hamur.config.ts": `import { defineConfig } from "hamur";\nexport default defineConfig(() => ({ name: "renamed" }));`,
        "layers/base/server/index.ts": `export { x } from "./q.ts";\n`,
        "layers/base/server/q.ts": H + fn("x"),
      },
      LAYERED,
    )
    const [x, y] = doors.get(roots[0]!.door)!
    expect(x!.handler.id).toBe(idOf("#server/renamed#x"))
    expect(y!.handler.id).toBe(x!.handler.id)
  },
  LOAD_TIMEOUT,
)

test(
  "every refusal of a handler door definition fails with its exact message",
  async () => {
    const not = (file: string, name: string) =>
      `${file}: ${diagnostic("HAMUR_E1147", `export "${name}" is not defined with defineHandler: the build reads \`const ${name} = defineHandler({ … })\` at its definition and runs nothing`)}`
    const cases: Array<[Record<string, string>, string]> = [
      [
        {
          "server/index.ts": `export { a } from "./a.ts";\n`,
          "server/a.ts": H + `const wrap = (x) => x;\nexport const a = wrap(defineHandler({ handler: () => 1 }));\n`,
        },
        not("server/a.ts", "a"),
      ],
      [
        {
          "server/index.ts": `export { a } from "./a.ts";\n`,
          "server/a.ts": H + `export const a = Math.random() ? 1 : 2;\n`,
        },
        not("server/a.ts", "a"),
      ],
      [{ "server/index.ts": `export const a = wrap(1);\n` }, not("server/index.ts", "a")],
      [
        { "server/index.ts": `export { VERSION } from "./a.ts";\n`, "server/a.ts": `export const VERSION = 1;\n` },
        not("server/a.ts", "VERSION"),
      ],
      [
        {
          "server/index.ts": `export * from "./a.ts";\n`,
          "server/a.ts": H + fn("a") + `export function helper() {}\n`,
        },
        not("server/a.ts", "helper"),
      ],
      [
        { "server/index.ts": `export * as billing from "./a.ts";\n`, "server/a.ts": H + fn("a") },
        `server/index.ts: ${diagnostic("HAMUR_E1154", `export * as billing: the door holds names, not namespaces; list them`)}`,
      ],
      [
        { "server/index.ts": `export { a } from "some-package";\n` },
        `server/index.ts: ${diagnostic("HAMUR_E1148", `export from "some-package": the door follows relative paths and #server/<name>; a package joins with addServer`)}`,
      ],
      [
        { "server/index.ts": `export { a } from "./nope.ts";\n` },
        `server/index.ts: ${diagnostic("HAMUR_E1149", `export from "./nope.ts": no such file`)}`,
      ],
      [
        { "server/index.ts": H + fn("a") },
        `server/index.ts: ${diagnostic("HAMUR_E1167", `export "a" is defined here; define it in a file and re-export it`)}`,
      ],
      [
        { "server/index.ts": `export { default as x } from "./a.ts";\n`, "server/a.ts": `export default 1;\n` },
        `server/index.ts: ${diagnostic("HAMUR_E1152", `export "x" is a default export; a definition is a named const`)}`,
      ],
      [
        { "server/index.ts": `export { a } from "./a.ts";\nconsole.log("code");\n`, "server/a.ts": H + fn("a") },
        `server/index.ts:2: ${diagnostic("HAMUR_E1157", `this file is split by the build; it holds imports, re-exports and export default defineServer(…); move other code to a file it imports`)}`,
      ],
      [
        { "server/index.ts": `import "./a.ts";\n`, "server/a.ts": H + fn("a") },
        `server/index.ts:1: ${diagnostic("HAMUR_E1157", `this file is split by the build; it holds imports, re-exports and export default defineServer(…); move other code to a file it imports`)}`,
      ],
      [
        {
          "server/index.ts": `export * from "./a.ts";\nexport * from "./b.ts";\n`,
          "server/a.ts": H + fn("same"),
          "server/b.ts": H + fn("same"),
        },
        `server/index.ts: ${diagnostic("HAMUR_E1155", `export "same" comes from both ./a.ts and ./b.ts; JavaScript would drop it. Name one: export { same } from "./a.ts"`)}`,
      ],
      [
        { "server/index.ts": `export { hidden } from "#server/nope";\n` },
        `server/index.ts: ${diagnostic("HAMUR_E1150", `export from "#server/nope": no such layer or module`)}`,
      ],
    ]
    for (const [files, message] of cases) expect(await refusal(files), message).toBe(message)
  },
  LOAD_TIMEOUT,
)

test(
  "a named binding follows all stars through a barrel and honors its explicit exports",
  async () => {
    const files = {
      "server/index.ts": 'export { save } from "./actions";',
      "server/actions.ts": 'export * from "./a"; export * from "./b";',
      "server/a.ts": H + fn("save"),
      "server/b.ts": H + fn("save"),
    }
    expect(await refusal(files)).toBe(
      `server/actions.ts: ${diagnostic("HAMUR_E1155", `export "save" comes from both ./a and ./b; JavaScript would drop it. Name one: export { save } from "./a"`)}`,
    )
    const binding = async (changed: Record<string, string>) => {
      const { doors, roots } = await table({ ...files, ...changed })
      return doors.get(roots[0]!.door)!.map((entry) => basename(entry.file))
    }
    expect(await binding({ "server/b.ts": 'export { save } from "./a";' })).toEqual(["a.ts"])
    expect(await binding({ "server/actions.ts": files["server/actions.ts"] + ' export { save } from "./b";' })).toEqual(
      ["b.ts"],
    )
    expect(await binding({ "server/b.ts": 'export * from "./actions";' })).toEqual(["a.ts"])
  },
  LOAD_TIMEOUT,
)

test(
  "types, one binding reached twice and an explicit export over a star are not refusals",
  async () => {
    const { doors, roots } = await table({
      "server/index.ts": `export type Row = {\n  id: number;\n};\nexport interface Other {\n  id: number;\n}\nexport * from "./a.ts";\nexport * from "./b.ts";\nexport { same } from "./a.ts";\n`,
      "server/a.ts": H + fn("same") + fn("one"),
      "server/b.ts": `export { one } from "./a.ts";\nexport { same } from "./a.ts";\n`,
    })
    expect(
      doors
        .get(roots[0]!.door)!
        .map(({ name }) => name)
        .sort(),
    ).toEqual(["one", "same"])
  },
  LOAD_TIMEOUT,
)

test(
  "another door's names: a name it does not export, two layers of one name, a layer and a module of one name",
  async () => {
    expect(
      await refusal(
        {
          "server/index.ts": `export { hidden } from "#server/base";\n`,
          "layers/base/server/index.ts": `export { a } from "./q.ts";\n`,
          "layers/base/server/q.ts": H + fn("a") + fn("hidden"),
          ...BASE,
        },
        LAYERED,
      ),
    ).toBe(
      `server/index.ts: ${diagnostic("HAMUR_E1151", `export "hidden" from "#server/base": that door does not export it`)}`,
    )
    const two = `import xBase from "./x/base/hamur.config.ts";
import yBase from "./y/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [xBase(), yBase()] }));`
    const doorOf = (dir: string) => ({
      [`${dir}/hamur.config.ts`]: "import { defineConfig } from 'hamur';\nexport default defineConfig(() => ({}));",
      [`${dir}/server/index.ts`]: `export { a } from "./q.ts";\n`,
      [`${dir}/server/q.ts`]: H + fn("a"),
    })
    expect(await refusal({ ...doorOf("x/base"), ...doorOf("y/base") }, two)).toBe(
      diagnostic("HAMUR_E1168", `Two layers are named "base": x/base and y/base; set name in one`),
    )
    const module = `import { addServer, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "base" }, setup() { addServer(import.meta.dir + "/runtime/server.ts"); } });\n`
    const both = `import m from "./modules/m.ts";
import base from "./layers/base/hamur.config.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [base(), m()] }));`
    expect(
      await refusal(
        {
          ...doorOf("layers/base"),
          "modules/m.ts": module,
          "modules/runtime/server.ts": `export { b } from "./q.ts";\n`,
          "modules/runtime/q.ts": H + fn("b"),
        },
        both,
      ),
    ).toBe(diagnostic("HAMUR_E1169", `Layer "base" and module "base" have one door specifier; set name in the layer`))
  },
  LOAD_TIMEOUT,
)

const MODULES = `import m from "./modules/m.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [m()] }));`
const kit = (setup: string, meta = `meta: { name: "m" }, `) =>
  `import { addServer, defineModule } from "hamur/kit";\nexport default defineModule({ ${meta}setup() { ${setup} } });\n`

test(
  "addServer needs meta.name, takes one door per module and a .ts or .js file",
  async () => {
    expect(
      await refusal(
        { "modules/m.ts": kit(`addServer(import.meta.dir + "/server.ts");`, ""), "modules/server.ts": "" },
        MODULES,
      ),
    ).toContain("addServer(file) needs meta.name in defineModule")
    const twice = await refusal(
      {
        "modules/m.ts": kit(`addServer(import.meta.dir + "/a.ts"); addServer(import.meta.dir + "/b.ts");`),
        "modules/a.ts": "",
        "modules/b.ts": "",
      },
      MODULES,
    )
    expect(twice).toContain(`hamur/kit: addServer door of module "m" is already registered by `)
    expect(twice).toContain("modules/a.ts")
    expect(await refusal({ "modules/m.ts": kit(`addServer(import.meta.dir + "/folder");`) }, MODULES)).toContain(
      "must be a .ts, .js or .mjs file",
    )
    const js =
      'import { defineServer } from "hamur/server";\nexport { getA } from "./a.js";\nexport default defineServer({});\n'
    const handler =
      'import { defineHandler } from "hamur/server";\nexport const getA = defineHandler({ route: "/a", method: "GET", handler: () => ({ a: 1 }) });\n'
    expect(
      await refusal(
        {
          "modules/m.ts": kit(`addServer(import.meta.dir + "/server.js");`),
          "modules/server.js": js,
          "modules/a.js": handler,
        },
        MODULES,
      ),
    ).toBe("")
  },
  LOAD_TIMEOUT,
)

test(
  "root defaults to the door's folder, whose client code reads it as #server; the app takes it with #server/<meta.name>",
  async () => {
    const app = await appOf(
      {
        "modules/m.ts": `import { addPage, addServer, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "m" }, setup() { addServer(import.meta.dir + "/runtime/server.ts"); addPage({ name: "mod", path: "/mod", file: import.meta.dir + "/runtime/page.ts" }); } });\n`,
        "modules/runtime/server.ts": `export { own, shared } from "./q.ts";\n`,
        "modules/runtime/q.ts": H + fn("own", `"OWN_MARK"`) + fn("shared", `"SHARED_MARK"`),
        "modules/runtime/page.ts": `import { own } from "#server";\nexport default () => own.url;`,
        "server/index.ts": `export { shared } from "#server/m";\n`,
        "app/pages/index.ts": `import { shared } from "#server";\nexport default () => shared.url;`,
      },
      MODULES,
    )
    const hamur = await createContext({ rootDir: app.root })
    const { roots } = doorTable(hamur)
    expect(roots.at(-1)).toMatchObject({ specifier: "#server/m", root: join(app.root, "modules/runtime") })
    expect(await run(app, "client")).toBe("")
    const client = (
      await Promise.all(
        (await Array.fromAsync(new Bun.Glob("**/*.js").scan({ cwd: join(app.root, ".output/public") }))).map((file) =>
          Bun.file(join(app.root, ".output/public", file)).text(),
        ),
      )
    ).join("\n")
    for (const id of [idOf("#server/m#own"), idOf("#server/m#shared")]) expect(client).toContain(id)
    for (const mark of ["OWN_MARK", "SHARED_MARK"]) expect(client).not.toContain(mark)
  },
  LOAD_TIMEOUT,
)

test(
  "a .js door of a module gives client code the stub of its defineHandler, not its body",
  async () => {
    const app = await appOf(
      {
        "modules/m.ts": `import { addPage, addServer, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "m" }, setup() { addServer(import.meta.dir + "/runtime/server.js"); addPage({ name: "mod", path: "/mod", file: import.meta.dir + "/runtime/page.ts" }); } });\n`,
        "modules/runtime/server.js": `export { own } from "./q.js";\n`,
        "modules/runtime/q.js": H + fn("own", `"OWN_MARK"`),
        "modules/runtime/page.ts": `import { own } from "#server";\nexport default () => own.url;`,
      },
      MODULES,
    )
    expect(await run(app, "client")).toBe("")
    const client = (
      await Promise.all(
        (await Array.fromAsync(new Bun.Glob("**/*.js").scan({ cwd: join(app.root, ".output/public") }))).map((file) =>
          Bun.file(join(app.root, ".output/public", file)).text(),
        ),
      )
    ).join("\n")
    expect(client).toContain(idOf("#server/m#own"))
    expect(client).not.toContain("OWN_MARK")
  },
  LOAD_TIMEOUT,
)

test(
  "a module's door works when the app's root is a symlink: import.meta gives the real path, the build the path it was given",
  async () => {
    const app = await appOf(
      {
        "modules/m.ts": `import { addPage, addServer, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "m" }, setup() { addServer(import.meta.dir + "/runtime/server.ts"); addPage({ name: "mod", path: "/mod", file: import.meta.dir + "/runtime/page.ts" }); } });\n`,
        "modules/runtime/server.ts": `export { own } from "./q.ts";\n`,
        "modules/runtime/q.ts": H + fn("own", `"OWN_MARK"`),
        "modules/runtime/page.ts": `import { own } from "#server";\nexport default () => own.url;`,
      },
      MODULES,
    )
    const link = `${app.root}-link`
    await symlink(app.root, link)
    try {
      const hamur = await createContext({ rootDir: link })
      expect(doorTable(hamur).roots.at(-1)!.door).toBe(join(link, "modules/runtime/server.ts"))
      expect(
        await buildClient(hamur).then(
          () => "",
          (error: Error) => error.message,
        ),
      ).toBe("")
    } finally {
      await unlink(link)
    }
  },
  LOAD_TIMEOUT,
)

test(
  "a path from module options reaches a door through addTemplate, read on the first build, in its own folder, with root elsewhere",
  async () => {
    const module = `import { join } from "node:path";
import { addPage, addServer, addTemplate, defineModule } from "hamur/kit";

export default defineModule({
  meta: { name: "gen" },
  defaults: { path: "/v1/default" },
  setup(options, hamur) {
    addTemplate({ filename: "gen/q.ts", write: true, getContents: () => \`import { defineHandler } from "hamur/server";\\nexport const gen = defineHandler({ method: "GET", route: \${JSON.stringify(options.path)}, handler: () => "GENERATED_MARK" });\\n\` });
    addTemplate({ filename: "gen/server.ts", write: true, getContents: () => \`export { gen } from "./q.ts";\\n\` });
    addServer(join(hamur.options.buildDir, "gen/server.ts"), { root: import.meta.dir + "/runtime" });
    addPage({ name: "gen", path: "/gen", file: import.meta.dir + "/runtime/page.ts" });
  },
});
`
    const app = await appOf(
      {
        "modules/m.ts": module,
        "modules/runtime/page.ts": `import { gen } from "#server";\nexport default () => gen.url;`,
      },
      `import m from "./modules/m.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [m({ path: "/v1/custom" })] }));`,
    )
    const hamur = await createContext({ rootDir: app.root })
    expect(hamur.serverRoutes.map(({ path }) => path)).toContain("/v1/custom")
    expect(doorTable(hamur).files.get(join(app.root, ".hamur/gen/q.ts"))?.exports[0]).toMatchObject({
      id: idOf("#server/gen#gen"),
      route: "/v1/custom",
    })
    await build(hamur)
    const server = await import(join(app.root, ".output/server/index.mjs"))
    expect(await (await server.default.fetch(new Request("http://localhost/v1/custom"))).text()).toContain(
      "GENERATED_MARK",
    )
    const client = (
      await Promise.all(
        (await Array.fromAsync(new Bun.Glob("**/*.js").scan({ cwd: join(app.root, ".output/public") }))).map((file) =>
          Bun.file(join(app.root, ".output/public", file)).text(),
        ),
      )
    ).join("\n")
    expect(client).toContain(idOf("#server/gen#gen"))
    expect(client).not.toContain("GENERATED_MARK")
  },
  LOAD_TIMEOUT,
)

test(
  "chainSignatures changes for a module's definition when its door's handlerMiddleware changes",
  async () => {
    const door = (extra: string) => `${extra}export { a } from "./q.ts";\n`
    const app = await appOf(
      {
        "modules/m.ts": kit(`addServer(import.meta.dir + "/runtime/server.ts");`),
        "modules/runtime/server.ts": door(""),
        "modules/runtime/q.ts": H + fn("a"),
        "modules/runtime/guard.ts": `import { defineMiddleware } from "hamur/app";\nexport const guard = defineMiddleware({});\n`,
      },
      MODULES,
    )
    const hamur = await createContext({ rootDir: app.root })
    const file = join(app.root, "modules/runtime/q.ts")
    const before = (await chainSignatures(hamur)).get(file)
    await app.write(
      "modules/runtime/server.ts",
      door(
        `import { defineServer } from "hamur/server";\nimport { guard } from "./guard.ts";\nexport default defineServer({ handlerMiddleware: [guard] });\n`,
      ),
    )
    const after = (await chainSignatures(hamur)).get(file)
    expect(before).toBeDefined()
    expect(after).not.toBe(before)
    expect(after).toContain("guard.ts")
  },
  LOAD_TIMEOUT,
)

test(
  "a page reads its root's door through #server; a door takes a layer's handler; a layer alone adds no name; a layer's page keeps its own handler",
  async () => {
    const app = await appOf(
      {
        "server/index.ts": `export { same } from "./mine.ts";\nexport { getPost } from "#server/base";\n`,
        "server/mine.ts": H + fn("same", `"APP_SAME_MARK"`) + fn("hidden", `"HIDDEN_MARK"`),
        "layers/base/server/index.ts": `export { same, getPost, onlyLayer } from "./q.ts";\n`,
        "layers/base/server/q.ts": H + fn("same", `"LAYER_SAME_MARK"`) + fn("getPost") + fn("onlyLayer"),
        "layers/base/app/pages/layer.ts": `import { same, onlyLayer } from "#server";\nexport default () => same.url + onlyLayer.url;`,
        "app/pages/index.ts": `import { same, getPost } from "#server";\nexport default () => same.url + getPost.url;`,
        ...BASE,
      },
      LAYERED,
    )
    expect(await run(app, "client")).toBe("")
    const client = (
      await Promise.all(
        (await Array.fromAsync(new Bun.Glob("**/*.js").scan({ cwd: join(app.root, ".output/public") }))).map((file) =>
          Bun.file(join(app.root, ".output/public", file)).text(),
        ),
      )
    ).join("\n")
    for (const id of [
      idOf("#server#same"),
      idOf("#server/base#same"),
      idOf("#server/base#getPost"),
      idOf("#server/base#onlyLayer"),
    ])
      expect(client).toContain(id)
    for (const mark of ["APP_SAME_MARK", "LAYER_SAME_MARK", "HIDDEN_MARK", idOf("#server#hidden")])
      expect(client).not.toContain(mark)
  },
  LOAD_TIMEOUT,
)

test(
  "a door file may carry any name a page can, such as [[...path]].ts and [id].ts",
  async () => {
    const app = await appOf({
      "server/index.ts": `export { loadPath } from "./pages/[[...path]].ts";\nexport { loadOne } from "./pages/[id].ts";\n`,
      "server/pages/[[...path]].ts": H + fn("loadPath", `"PATH_MARK"`, `method: "GET", `),
      "server/pages/[id].ts": H + fn("loadOne", `"ONE_MARK"`, `method: "GET", `),
      "app/pages/index.ts": `import { loadPath, loadOne } from "#server";\nexport default () => loadPath.url + loadOne.url;`,
    })
    expect(await run(app, "client")).toBe("")
    expect(await run(app, "server")).toBe("")
    const client = (
      await Promise.all(
        (await Array.fromAsync(new Bun.Glob("**/*.js").scan({ cwd: join(app.root, ".output/public") }))).map((file) =>
          Bun.file(join(app.root, ".output/public", file)).text(),
        ),
      )
    ).join("\n")
    for (const id of [idOf("#server#loadPath"), idOf("#server#loadOne")]) expect(client).toContain(id)
    expect(client).not.toContain("PATH_MARK")
  },
  LOAD_TIMEOUT,
)

test(
  "#server with no door, an unexported name, a raw handler, and a direct import of server/ each fail with their message",
  async () => {
    const noDoor = await appOf({ "app/pages/index.ts": `import { a } from "#server";\nexport default () => a;` })
    expect(await run(noDoor, "client")).toContain(
      "#server needs server/index.ts: create it and export the handlers the client may call",
    )
    const missing = await appOf({
      "app/pages/index.ts": `import { a, b } from "#server";\nexport default () => a.url + b.url;`,
      "server/index.ts": `export { a } from "./q.ts";\n`,
      "server/q.ts": H + fn("a") + fn("b"),
    })
    expect(await run(missing, "client")).toContain(
      `app/pages/index.ts imports b from "#server", which server/index.ts does not export; add it: export { b } from "./q.ts"`,
    )
    const elsewhere = await appOf(
      {
        "app/pages/index.ts": `import { b } from "#server";\nexport default () => b.url;`,
        "server/index.ts": `export { a } from "./q.ts";\n`,
        "server/q.ts": H + fn("a"),
        "layers/base/server/index.ts": `export { b } from "./q.ts";\n`,
        "layers/base/server/q.ts": H + fn("b"),
        ...BASE,
      },
      LAYERED,
    )
    expect(await run(elsewhere, "client")).toContain(
      `app/pages/index.ts imports b from "#server", which server/index.ts does not export; add it: export { b } from "#server/base"`,
    )
    const raw = await appOf({
      "app/pages/index.ts": `import { stripeHook } from "#server";\nexport default () => stripeHook.url;`,
      "server/index.ts": `export { stripeHook } from "./q.ts";\n`,
      "server/q.ts": H + fn("stripeHook", "1", `raw: true, route: "/hook", `),
    })
    expect(await run(raw, "client")).toContain(
      `app/pages/index.ts imports stripeHook from "#server", but it is raw: it answers a URL, not a call`,
    )
    const server = { "server/index.ts": `export { a } from "./posts/q.ts";\n`, "server/posts/q.ts": H + fn("a") }
    const deep = await appOf({
      "app/pages/index.ts": `import { a } from "#server/posts/q";\nexport default () => a;`,
      ...server,
    })
    expect(await run(deep, "client")).toContain(`; client code reaches a handler through "#server"`)
    const relative = await appOf({
      "app/pages/index.ts": `import { a } from "../../server/posts/q.ts";\nexport default () => a;`,
      ...server,
    })
    const message = await run(relative, "client")
    expect(message).toContain("server/posts/q.ts is server-only (server/)")
    expect(message).toContain(`; client code reaches a handler through "#server"`)
    const specifier = await appOf(
      {
        "app/pages/index.ts": `import { a } from "#server/base";\nexport default () => a;`,
        "layers/base/server/index.ts": `export { a } from "./q.ts";\n`,
        "layers/base/server/q.ts": H + fn("a"),
        ...BASE,
      },
      LAYERED,
    )
    expect(await run(specifier, "client")).toContain(`#server/base is server-only (server/)`)
  },
  LOAD_TIMEOUT,
)

test(
  "an unexported definition with route warns; a stub of a shared file holds only what the door lists",
  async () => {
    const app = await appOf({
      "server/index.ts": `export { a } from "./q.ts";\n`,
      "server/q.ts": H + fn("a") + fn("hidden", `"HIDDEN_MARK"`, `route: "/v1/hidden", `),
      "server/node_modules/pkg/templates/server/example.ts": H + fn("example", "1", `route: "/example", `),
      "server/x.ts": H + `const y = defineHandler({ route: "/v1/x", handler: () => 1 });\nexport { y };\n`,
    })
    const hamur = await createContext({ rootDir: app.root })
    expect(unexportedRoutes(hamur).sort()).toEqual([
      `server/q.ts#hidden has route "/v1/hidden", but server/index.ts does not export it, so the route does not exist`,
      `server/x.ts#y has route "/v1/x", but server/index.ts does not export it, so the route does not exist`,
    ])
  },
  LOAD_TIMEOUT,
)

test("typegen writes one door per root; tsc passes on the app and on the layer, and a name from the other root fails", async () => {
  const app = await appOf(
    {
      "server/index.ts": `export { appOnly } from "./q.ts";\nexport { getPost } from "#server/base";\n`,
      "server/q.ts": H + fn("appOnly", `"a"`),
      "layers/base/server/index.ts": `export { getPost, layerOnly } from "./q.ts";\n`,
      "layers/base/server/q.ts": H + fn("getPost", `"p"`) + fn("layerOnly", `"l"`),
      "layers/base/app/pages/layer.ts": `import { layerOnly } from "#server";\nexport default () => layerOnly.url;`,
      "app/pages/index.ts": `import { appOnly, getPost } from "#server";\nexport default () => appOnly.url + getPost.url;`,
      ...BASE,
    },
    LAYERED,
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun")).catch(() => {})
  await typegen(await createContext({ rootDir: app.root }))
  const paths = (
    JSON.parse(await Bun.file(join(app.root, ".hamur/tsconfig.json")).text()) as {
      compilerOptions: { paths: Record<string, string[]> }
    }
  ).compilerOptions.paths
  expect(paths["#server"]).toEqual(["./types/doors/app.d.ts"])
  expect(paths["#server/base"]).toEqual(["./types/doors/layers-base.d.ts"])
  const tsc = async (project: string) => {
    const child = Bun.spawn([join(REPO, "node_modules/.bin/tsc"), "-p", join(app.root, ".hamur", project)], {
      cwd: app.root,
      stdout: "pipe",
      stderr: "pipe",
    })
    const output = await new Response(child.stdout).text()
    return { code: await child.exited, output }
  }
  expect(await tsc("tsconfig.json")).toEqual({ code: 0, output: "" })
  expect(await tsc("tsconfig.layers-base.json")).toEqual({ code: 0, output: "" })
  await app.write("app/pages/index.ts", `import { layerOnly } from "#server";\nexport default () => layerOnly.url;`)
  await app.write(
    "layers/base/app/pages/layer.ts",
    `import { appOnly } from "#server";\nexport default () => appOnly.url;`,
  )
  expect((await tsc("tsconfig.json")).output).toContain("layerOnly")
  expect((await tsc("tsconfig.layers-base.json")).output).toContain("appOnly")
}, 120_000)

test("#server is the door in the config, the tsconfig paths and the build; #server/<layer> only names a door, and a path below server/ resolves nowhere", async () => {
  const app = await appOf(
    {
      "server/index.ts": `export { appOnly } from "./q.ts";\nexport { getPost } from "#server/base";\n`,
      "server/q.ts": H + fn("appOnly", `"a"`),
      "layers/base/server/index.ts": `export { getPost } from "./q.ts";\n`,
      "layers/base/server/q.ts": H + fn("getPost", `"p"`),
      "app/pages/index.ts": `import { appOnly, getPost } from "#server";\nexport default () => appOnly.url + getPost.url;`,
      ...BASE,
    },
    LAYERED,
  )
  await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
  await symlink(join(REPO, "node_modules/@types/bun"), join(app.root, "node_modules/@types/bun")).catch(() => {})
  await createContext({ rootDir: app.root })
  for (const project of ["tsconfig.json", "tsconfig.app.json", "tsconfig.server.json"]) {
    const paths = (
      JSON.parse(await Bun.file(join(app.root, ".hamur", project)).text()) as {
        compilerOptions: { paths: Record<string, string[]> }
      }
    ).compilerOptions.paths
    expect(Object.entries(paths).filter(([key]) => key.startsWith("#server"))).toEqual([
      ["#server", ["./types/doors/app.d.ts"]],
      ["#server/base", ["./types/doors/layers-base.d.ts"]],
    ])
  }
  const tsc = async () => {
    const child = Bun.spawn(
      [
        join(REPO, "node_modules/.bin/tsc"),
        "-b",
        join(app.root, ".hamur/tsconfig.app.json"),
        join(app.root, ".hamur/tsconfig.server.json"),
      ],
      { cwd: app.root, stdout: "pipe", stderr: "pipe" },
    )
    const output = await new Response(child.stdout).text()
    return { code: await child.exited, output }
  }
  expect(await tsc()).toEqual({ code: 0, output: "" })
  expect(await run(app, "server")).toBe("")
  await app.write("app/pages/index.ts", `import { appOnly } from "#server/q";\nexport default () => appOnly.url;`)
  const deep = await tsc()
  expect(deep.output).toContain(`app/pages/index.ts(1,25): error TS2307: Cannot find module '#server/q'`)
  expect(await run(app, "client")).toContain(`#server/q is server-only (server/)`)
  await app.write("app/pages/index.ts", `export default () => "home";`)
  await app.write("server/q.ts", `${H}import { db } from "#server/utils/db";\n${fn("appOnly", "db")}`)
  await app.write("server/utils/db.ts", `export const db = "db";\n`)
  expect(await run(app, "server")).toContain(
    `server/q.ts: HAMUR_E1377 #server/utils/db is not a door; import it by a relative path`,
  )
}, 120_000)

const FOUR = {
  "server/index.ts": `export { a, b, c, d } from "./q.ts";\n`,
  "server/q.ts": H + ["a", "b", "c", "d"].map((name) => fn(name, `"${name}"`, `method: "GET", `)).join(""),
}

/** Builds the app, serves its output in process and returns which of `names` answer 200. */
async function endpoints(
  files: Record<string, string>,
  names = ["a", "b", "c", "d"],
  config?: string,
  id = (name: string) => idOf(`#server#${name}`),
) {
  const app = await appOf(files, config)
  const hamur = await createContext({ rootDir: app.root })
  await build(hamur)
  const server = await import(join(app.root, ".output/server/index.mjs"))
  const open: string[] = []
  for (const name of names) {
    const response: Response = await server.default.fetch(new Request(`http://localhost/_hamur/fn/${id(name)}`))
    if (response.status === 200) open.push(name)
    else expect(response.status, name).toBe(404)
  }
  return { open, hamur, server }
}

const page = (code: string) => ({ "app/pages/index.ts": code })

test("the endpoints follow the client output", async () => {
  const cases: Array<[string, string, string[]]> = [
    ["two used", `import { a, b } from "#server";\nexport default () => a.url + b.url;`, ["a", "b"]],
    ["imported, unused", `import { a, b } from "#server";\nexport default () => a.url;`, ["a"]],
    ["namespace, member", `import * as s from "#server";\nexport default () => s.a.url;`, ["a"]],
    [
      "namespace, computed",
      `import * as s from "#server";\nconst key = String(Math.random());\nexport default () => (s as any)[key]?.url;`,
      ["a", "b", "c", "d"],
    ],
    ["dynamic, member", `export default () => { void import("#server").then((m) => m.a()); return ""; };`, ["a"]],
    [
      "dynamic, computed",
      `const key = String(Math.random());\nexport default () => { void import("#server").then((m: any) => m[key]?.()); return ""; };`,
      ["a", "b", "c", "d"],
    ],
    [
      "dynamic, escaping",
      `export default () => { void import("#server").then((m) => globalThis.structuredClone(m)); return ""; };`,
      ["a", "b", "c", "d"],
    ],
  ]
  for (const [name, code, expected] of cases)
    expect((await endpoints({ ...FOUR, ...page(code) })).open, name).toEqual(expected)
}, 120_000)

test("only an in-process caller keeps no endpoint and the caller works; a route keeps one; the app's door warns and a layer's does not", async () => {
  const { open, hamur, server } = await endpoints(
    {
      "server/index.ts": `export { a, b, c } from "./q.ts";\nexport { caller } from "./caller.ts";\nexport { shared } from "#server/base";\n`,
      "server/q.ts":
        H +
        fn("a", `"a"`, `method: "GET", `) +
        fn("b", `"b"`, `method: "GET", `) +
        fn("c", `"c"`, `method: "GET", route: "/v1/c", `),
      "server/caller.ts": `${H}import { b } from "#server";\nexport const caller = defineHandler({ route: "/api/caller", method: "GET", raw: true, handler: () => b() });\n`,
      "layers/base/server/index.ts": `export { shared, unused } from "./q.ts";\n`,
      "layers/base/server/q.ts": H + fn("shared", `"s"`, `method: "GET", `) + fn("unused", `"u"`, `method: "GET", `),
      "layers/base/app/pages/layer.ts": `import { shared } from "#server";\nexport default () => shared.url;`,
      ...page(`import { a, shared } from "#server";\nexport default () => a.url + shared.url;`),
      ...BASE,
    },
    ["a", "b", "c"],
    LAYERED,
  )
  expect(open).toEqual(["a", "c"])
  expect(await (await server.default.fetch(new Request("http://localhost/api/caller"))).text()).toBe("b")
  expect(unreachedWarning(hamur)).toBe(
    "server/index.ts exports b, which no client code reaches and which has no route: it has no endpoint",
  )
  const layered = async (name: string) =>
    (await server.default.fetch(new Request(`http://localhost/_hamur/fn/${idOf(`#server/base#${name}`)}`))).status
  expect([await layered("shared"), await layered("unused")]).toEqual([200, 404])
  const none = await endpoints({ ...FOUR, ...page(`export default () => "";`) }, [])
  expect(unreachedWarning(none.hamur)).toBe(
    "server/index.ts exports a, b, c, d, which no client code reaches and which have no route: they have no endpoint",
  )
}, 60_000)

test("a handler a page names in entries has no endpoint, also where a page imports it, and the warning does not name it", async () => {
  const { open, hamur } = await endpoints({
    "server/index.ts": FOUR["server/index.ts"],
    "server/q.ts":
      H +
      ["a", "c", "d"].map((name) => fn(name, `"${name}"`, `method: "GET", `)).join("") +
      fn("b", `[{ id: "1" }]`, `method: "GET", `),
    "app/pages/item/[id].ts": `import { b } from "#server";\nexport const entries = b;\nexport default () => "item";`,
    ...page(`import { a, b } from "#server";\nexport default () => a.url + typeof b;`),
  })
  expect(open).toEqual(["a"])
  expect(unreachedWarning(hamur)).toBe(
    "server/index.ts exports c, d, which no client code reaches and which have no route: they have no endpoint",
  )
}, 60_000)

test("a module's handlers follow the one rule; app.scripts: false keeps every door export open", async () => {
  const module = `import { addPage, addServer, defineModule } from "hamur/kit";\nexport default defineModule({ meta: { name: "m" }, setup() { addServer(import.meta.dir + "/runtime/server.ts"); addPage({ name: "mod", path: "/mod", file: import.meta.dir + "/runtime/page.ts" }); } });\n`
  const { open } = await endpoints(
    {
      "modules/m.ts": module,
      "modules/runtime/server.ts": `export { used, spare } from "./q.ts";\n`,
      "modules/runtime/q.ts": H + fn("used", `"u"`, `method: "GET", `) + fn("spare", `"s"`, `method: "GET", `),
      "modules/runtime/page.ts": `import { used } from "#server";\nexport default () => used.url;`,
    },
    ["used", "spare"],
    `import m from "./modules/m.ts";
import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", use: [m()] }));`,
    (name) => idOf(`#server/m#${name}`),
  )
  expect(open).toEqual(["used"])
  const form = `import { Form } from "@hamur/adapter-html";\nimport { e } from "#server";\nexport default () => Form({ action: e });`
  const withPost = {
    "server/index.ts": `export { a, b, c, d, e } from "./q.ts";\n`,
    "server/q.ts": FOUR["server/q.ts"] + fn("e", `"e"`),
  }
  const scriptless = await endpoints(
    { ...FOUR, ...withPost, ...page(form) },
    undefined,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", app: { scripts: false } }));`,
  )
  expect(scriptless.open).toEqual(["a", "b", "c", "d"])
  expect(unreachedWarning(scriptless.hamur)).toBeUndefined()
  expect(
    await (
      await scriptless.server.default.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
    ).text(),
  ).toContain(`action="/?_fn=${idOf("#server#e")}"`)
}, 60_000)

test("a .vue and a .svelte page follow the rule with no adapter code; a missing name reads the same on both", async () => {
  const vue = `<script setup>\nimport { a, b } from "#server";\nconst x = a.url;\n</script>\n<template><p>{{ x }} {{ b.url }}</p></template>\n`
  expect(
    (
      await endpoints(
        { ...FOUR, "app/pages/index.vue": vue },
        undefined,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "vue" }));`,
      )
    ).open,
  ).toEqual(["a", "b"])
  const svelte = `<script>\nimport { a } from "#server";\n</script>\n<p>{a.url}</p>\n`
  expect(
    (
      await endpoints(
        { ...FOUR, "app/pages/index.svelte": svelte },
        undefined,
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "svelte" }));`,
      )
    ).open,
  ).toEqual(["a"])
  for (const [framework, file, code] of [
    ["vue", "app/pages/index.vue", vue.replace("a, b", "a, b, e").replace("a.url;", "a.url + e.url;")],
    ["svelte", "app/pages/index.svelte", svelte.replace("{ a }", "{ a, e }").replace("{a.url}", "{a.url}{e.url}")],
  ] as const) {
    const app = await appOf(
      { ...FOUR, [file]: code },
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "${framework}" }));`,
    )
    expect(await run(app, "client"), framework).toContain(
      `${file} imports e from "#server", which server/index.ts does not export; add it: export { e } from "./<file>.ts"`,
    )
  }
}, 120_000)

test(
  "readRoot counts the plugins array literal, 0 when absent, unknown when written another way",
  async () => {
    const door = (plugins: string) =>
      `import { defineServer } from "hamur/server";\nimport { a, b } from "./p.ts";\nexport default defineServer({ ${plugins} });\n`
    const count = async (plugins: string) =>
      [
        ...(
          await table({
            "server/index.ts": door(plugins),
            "server/p.ts": `export const a = () => {};\nexport const b = () => {};\n`,
          })
        ).servers.values(),
      ][0]!.plugins
    expect(await count("plugins: [a, b]")).toBe(2)
    expect(await count("plugins: []")).toBe(0)
    expect(await count("middleware: []")).toBe(0)
    expect(await count("plugins: [a, ...[b]]")).toBeUndefined()
    expect(await count("plugins: list")).toBeUndefined()
  },
  LOAD_TIMEOUT,
)

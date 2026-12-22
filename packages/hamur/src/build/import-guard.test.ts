import { afterEach, expect, test } from "bun:test"
import { readdir, utimes } from "node:fs/promises"
import { dirname, join } from "node:path"
import { createApp, linkPackages, type FakeApp } from "../../../../tests/utils/app.ts"
import { buildClient } from "./client.ts"
import { createContext } from "./context.ts"
import { ImportGuardError, serverOnlyGuard } from "./import-guard.ts"
import { carriedHooks } from "./import-hooks.ts"
import { runChain } from "./transform-chain.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../config/use.ts"))

const LOAD_TIMEOUT = 30_000
const apps: FakeApp[] = []
afterEach(async () => {
  await Promise.all(apps.splice(0).map((app) => app.cleanup()))
})

const PAGE = "app/pages/index.ts"

/** Each case: the app's files, and the files the dev client loads in order after the page. */
const cases: Array<[string, Record<string, string>, string[], string, boolean]> = [
  [
    "a .server file",
    {
      [PAGE]: `import { a } from "../utils/a.ts";\nexport default () => String(a);`,
      "app/utils/a.ts": `import { load } from "./secret.server.ts";\nexport const a = load;`,
      "app/utils/secret.server.ts": `export const load = () => 1;`,
    },
    ["app/utils/a.ts"],
    "",
    true,
  ],
  [
    "a file under serverDir",
    {
      [PAGE]: `import { db } from "../../server/utils/db.ts";\nexport default () => String(db);`,
      "server/utils/db.ts": `export const db = 1;`,
    },
    [],
    "",
    true,
  ],
  [
    "a server folder of srcDir",
    {
      [PAGE]: `import { key } from "../utils/server/key.ts";\nexport default () => key;`,
      "app/utils/server/key.ts": `export const key = "k";`,
    },
    [],
    "",
    true,
  ],
  [
    "a denied pattern",
    {
      [PAGE]: `import { x } from "../internal/secrets.ts";\nexport default () => x;`,
      "app/internal/secrets.ts": `export const x = 1;`,
    },
    [],
    `{ client: { deny: [/internal\\/secrets/] } }`,
    true,
  ],
  [
    "a server folder through package.json imports, with a shared import from two folders",
    {
      "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }),
      [PAGE]: `import { a } from "#app/utils/a.ts";\nimport { b } from "#app/parts/b.ts";\nexport default () => a + b;`,
      "app/utils/a.ts": `export const a = "a";`,
      "app/parts/b.ts": `import { a } from "#app/utils/a.ts";\nimport { key } from "#app/utils/server/key.ts";\nexport const b = a + key;`,
      "app/utils/server/key.ts": `export const key = "k";`,
    },
    ["app/utils/a.ts", "app/parts/b.ts"],
    "",
    true,
  ],
  [
    "one #… specifier that two folders' package.json map to different files",
    {
      "package.json": JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }),
      [PAGE]: `import { a } from "../a/part.ts";\nimport { b } from "../b/part.ts";\nexport default () => a + b;`,
      "app/a/part.ts": `import { u } from "#app/util.ts";\nexport const a = u;`,
      "app/b/package.json": JSON.stringify({ imports: { "#app/*": "./server/*" } }),
      "app/b/part.ts": `import { u } from "#app/util.ts";\nexport const b = u;`,
      "app/util.ts": `export const u = "u";`,
      "app/b/server/util.ts": `export const u = "s";`,
    },
    ["app/a/part.ts", "app/b/part.ts"],
    "",
    true,
  ],
  [
    "an allowed import",
    {
      [PAGE]: `import { ok } from "../utils/ok.ts";\nexport default () => ok;`,
      "app/utils/ok.ts": `export const ok = "ok";`,
    },
    ["app/utils/ok.ts"],
    "",
    false,
  ],
]

test.each(cases)(
  "the dev import scan refuses %s as the client build does, with the same text",
  async (_name, files, loads, protection, refused) => {
    const app = await createApp(
      files,
      `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { importProtection: ${protection || "{}"} } }));`,
    )
    apps.push(app)
    const built = await buildClient(await createContext({ rootDir: app.root })).then(
      () => "",
      (error: Error) => error.message,
    )
    const scan = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client").importScan!
    let scanned = ""
    try {
      for (const file of [PAGE, ...loads].map((name) => join(app.root, name))) {
        const source = await Bun.file(file).text()
        await runChain([scan], source, {
          id: file,
          path: file,
          namespace: "file",
          loader: "ts",
          target: "client",
          dev: true,
          rootDir: app.root,
          source,
        })
      }
    } catch (error) {
      scanned = (error as Error).message
    }
    expect(scanned !== "").toBe(refused)
    if (refused) expect(built).toContain(scanned)
    else expect(built).toBe("")
  },
  LOAD_TIMEOUT,
)

test(
  "the dev import scan reads the final code, so an import a transform removed is not refused",
  async () => {
    const app = await createApp({
      [PAGE]: `import { db } from "../../server/utils/db.ts";\nexport default () => String(db);`,
      "server/utils/db.ts": `export const db = 1;`,
    })
    apps.push(app)
    const scan = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client").importScan!
    const file = join(app.root, PAGE)
    const source = await Bun.file(file).text()
    const ctx = {
      id: file,
      path: file,
      namespace: "file",
      loader: "ts" as const,
      target: "client" as const,
      dev: true,
      rootDir: app.root,
      source,
    }
    const strip = { name: "strip", files: /\.ts$/, sees: () => true, transform: () => `export default () => "db";\n` }
    expect(await runChain([strip, scan], source, ctx)).toEqual({ code: `export default () => "db";\n`, loader: "ts" })
    await expect(runChain([scan], source, ctx)).rejects.toThrow(
      "server/utils/db.ts is server-only (server/) and cannot be imported from client code: app/pages/index.ts → server/utils/db.ts",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a plugin that loads a handler file as bytes still gives the client the stub, not the handler",
  async () => {
    const app = await createApp({
      [PAGE]: `import { addTodo } from "#server";\nexport default () => String(addTodo.id);`,
      "server/index.ts": `export { addTodo } from "./todo.ts";`,
      "server/todo.ts": `import { defineHandler } from "hamur/server";\nconst secret = "MODULE_MARK";\nexport const addTodo = defineHandler({ async handler(title: string) { return title + "HANDLER_MARK" + secret; } });`,
    })
    apps.push(app)
    await linkPackages(app.root)
    const bytes: Bun.BunPlugin = {
      name: "bytes",
      setup: (build) =>
        void build.onLoad({ filter: /todo\.ts$/ }, async ({ path }) => ({
          contents: await Bun.file(path).bytes(),
          loader: "ts",
        })),
    }
    const hamur = await createContext({ rootDir: app.root, overrides: { build: { plugins: [bytes] } } })
    await buildClient(hamur)
    const dir = join(app.root, ".output/public")
    const files = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".js"))
    const client = (await Promise.all(files.map((file) => Bun.file(join(dir, file)).text()))).join("\n")
    expect(client).toContain("/_hamur/fn/")
    for (const mark of ["HANDLER_MARK", "MODULE_MARK"]) expect(client, mark).not.toContain(mark)
  },
  LOAD_TIMEOUT,
)

test(
  "in dev the hamur:functions version reads the door table only for a door or a definition, so a broken door fails no other file",
  async () => {
    const app = await createApp({
      "server/index.ts": `export { ok } from "./ok.ts";`,
      "server/ok.ts": `import { defineHandler } from "hamur/server";\nexport const ok = defineHandler({ handler: () => 1 });`,
      "server/utils/plain.ts": `export const plain = 1;`,
    })
    apps.push(app)
    const functions = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client").functions
    await app.write("server/index.ts", `export { missing } from "./missing.ts";`)
    const plain = join(app.root, "server/utils/plain.ts")
    expect(functions.sees(plain, "file", false)).toBe(true)
    expect(typeof functions.version!(plain, `export const plain = 1;`)).toBe("string")
    expect(() =>
      functions.version!(join(app.root, "server/index.ts"), `export { missing } from "./missing.ts";`),
    ).toThrow("no such file")
  },
  LOAD_TIMEOUT,
)

test(
  "in dev a door saved after the door table was read is read again at the next load of a definition or a door",
  async () => {
    const app = await createApp({
      "server/index.ts": `export { ok } from "./ok.ts";`,
      "server/ok.ts": `import { defineHandler } from "hamur/server";\nexport const ok = defineHandler({ handler: () => 1 });`,
    })
    apps.push(app)
    const { functions } = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client")
    const door = join(app.root, "server/index.ts")
    const definition = join(app.root, "server/ok.ts")
    const stub = () =>
      functions.transform!(`export const ok = defineHandler({ handler: () => 1 });`, {
        path: definition,
      } as Parameters<NonNullable<typeof functions.transform>>[1])
    await Bun.sleep(150)
    expect(JSON.stringify(stub())).not.toContain("guard.ts")
    await app.write(
      "server/guard.ts",
      `import { defineMiddleware } from "hamur/app";\nexport const guard = defineMiddleware({ client: ({ next }) => next() });`,
    )
    await app.write(
      "server/index.ts",
      `import { defineServer } from "hamur/server";\nimport { guard } from "./guard.ts";\nexport { ok } from "./ok.ts";\nexport default defineServer({ handlerMiddleware: [guard] });`,
    )
    expect(JSON.stringify(stub())).toContain("guard.ts")
    await app.write("server/index.ts", `export { missing } from "./missing.ts";`)
    expect(() => functions.version!(door, "")).toThrow("no such file")
  },
  LOAD_TIMEOUT,
)

const DEFINITION = `import { defineHandler } from "hamur/server";\nexport const ok = defineHandler({ handler: () => 1 });`
const GUARD = `import { defineMiddleware } from "hamur/app";\nexport const guard = defineMiddleware({ client: ({ next }) => next() });`

test(
  "in dev a file created where a door's specifier now resolves to another file is read at the next load",
  async () => {
    const app = await createApp({
      "server/index.ts": `export { ok } from "./ok";`,
      "server/ok/index.ts": DEFINITION,
    })
    apps.push(app)
    const { functions } = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client")
    const created = join(app.root, "server/ok.ts")
    const load = () =>
      functions.transform!(DEFINITION, { path: created } as Parameters<NonNullable<typeof functions.transform>>[1])
    await Bun.sleep(150)
    expect(load()).toBeUndefined()
    await app.write("server/ok.ts", DEFINITION)
    expect(JSON.stringify(load())).toContain("/_hamur/fn/")
  },
  LOAD_TIMEOUT,
)

test(
  "in dev a file created where a handler middleware's specifier now resolves to another file is read at the next load",
  async () => {
    const door = (guard: string) =>
      `import { defineServer } from "hamur/server";\nimport { guard } from "./${guard}";\nexport { ok } from "./ok.ts";\nexport default defineServer({ handlerMiddleware: [guard] });`
    const app = await createApp({
      "server/index.ts": door("guard"),
      "server/ok.ts": DEFINITION,
      "server/guard/index.ts": GUARD,
    })
    apps.push(app)
    const { functions } = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client")
    const definition = join(app.root, "server/ok.ts")
    const stub = () =>
      JSON.stringify(
        functions.transform!(DEFINITION, { path: definition } as Parameters<
          NonNullable<typeof functions.transform>
        >[1]),
      )
    await Bun.sleep(150)
    expect(stub()).toContain("guard/index.ts")
    await app.write("server/guard.ts", GUARD)
    expect(stub()).toContain("guard.ts")
    expect(stub()).not.toContain("guard/index.ts")
  },
  LOAD_TIMEOUT,
)

test(
  "in dev a door saved within the clock's margin of the table's read, with the size and time it had, is read again",
  async () => {
    const door = (guard: string) =>
      `import { defineServer } from "hamur/server";\nimport { guard } from "./${guard}.ts";\nexport { ok } from "./ok.ts";\nexport default defineServer({ handlerMiddleware: [guard] });`
    const app = await createApp({
      "server/index.ts": door("guardA"),
      "server/ok.ts": DEFINITION,
      "server/guardA.ts": GUARD,
      "server/guardB.ts": GUARD,
    })
    apps.push(app)
    const { functions } = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client")
    const definition = join(app.root, "server/ok.ts")
    const stub = () =>
      JSON.stringify(
        functions.transform!(DEFINITION, { path: definition } as Parameters<
          NonNullable<typeof functions.transform>
        >[1]),
      )
    await Bun.sleep(150)
    const time = new Date(Date.now() - 1)
    await utimes(join(app.root, "server/index.ts"), time, time)
    expect(stub()).toContain("guardA.ts")
    await app.write("server/index.ts", door("guardB"))
    await utimes(join(app.root, "server/index.ts"), time, time)
    expect(stub()).toContain("guardB.ts")
  },
  LOAD_TIMEOUT,
)

test(
  "in dev a definition saved as a plain file is checked as one at its next load, before the runner reports the save",
  async () => {
    const definition = `import { defineHandler } from "hamur/server";\nimport { auth } from "./auth.server.ts";\nexport const y = defineHandler({ middleware: [auth], handler: () => 1 });`
    const plain = `import { auth } from "./auth.server.ts";\nexport const y = () => String(auth);`
    const app = await createApp({
      "server/index.ts": `export { y } from "./todo.ts";`,
      "server/todo.ts": definition,
      "server/auth.server.ts": `import { defineMiddleware } from "hamur/app";\nexport const auth = defineMiddleware({ client: ({ next }) => next() });`,
    })
    apps.push(app)
    await linkPackages(app.root)
    const guard = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client")
    const file = join(app.root, "server/todo.ts")
    const load = (source: string) =>
      runChain([guard.functions, guard.importScan], source, {
        id: file,
        path: file,
        namespace: "file",
        loader: "ts",
        target: "client",
        dev: true,
        rootDir: app.root,
        source,
      })
    await Bun.sleep(150)
    expect(JSON.stringify(await load(definition))).toContain("/_hamur/fn/")
    await app.write("server/index.ts", `export {};`)
    await app.write("server/todo.ts", plain)
    await expect(load(plain)).rejects.toThrow("server/auth.server.ts is server-only")
  },
  LOAD_TIMEOUT,
)

test(
  "in dev a middleware file a saved door now lists may be imported by the next load of any file, once the runner reported the save",
  async () => {
    const auth = `import { defineMiddleware } from "hamur/app";\nexport const auth = defineMiddleware({ client: ({ next }) => next() });`
    const app = await createApp({
      "server/index.ts": `export { y } from "./todo.ts";`,
      "server/todo.ts": `import { defineHandler } from "hamur/server";\nexport const y = defineHandler({ handler: () => 1 });`,
      "server/auth.server.ts": auth,
    })
    apps.push(app)
    await linkPackages(app.root)
    const guard = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client")
    const definition = join(app.root, "server/todo.ts")
    const door = join(app.root, "server/index.ts")
    const page = join(app.root, "app/pages/index.tsx")
    const source = `import { auth } from "../../server/auth.server.ts";\nexport default () => <p>{String(auth)}</p>;`
    await app.write("app/pages/index.tsx", source)
    await Bun.sleep(150)
    expect(
      JSON.stringify(guard.functions.transform!(await Bun.file(definition).text(), { path: definition } as never)),
    ).toContain("/_hamur/fn/")
    await app.write(
      "server/index.ts",
      `import { defineServer } from "hamur/server";\nimport { auth } from "./auth.server.ts";\nexport { y } from "./todo.ts";\nexport default defineServer({ handlerMiddleware: [auth] });`,
    )
    guard.changed(door)
    const load = () =>
      runChain([guard.importScan], source, {
        id: page,
        path: page,
        namespace: "file",
        loader: "tsx",
        target: "client",
        dev: true,
        rootDir: app.root,
        source,
      })
    expect(await load()).toBeUndefined()
  },
  LOAD_TIMEOUT,
)

test.each([
  ["an imports target that names a package", { "#int": "hamur/server/internal" }, "is internal to Hamur"],
  [
    "an imports target without its extension through the symlinked node_modules",
    { "#int": "./node_modules/hamur/src/server/internal" },
    "is internal to Hamur",
  ],
  [
    "a .server file of srcDir through an imports key",
    { "#int": "./app/utils/secret.server.ts" },
    "app/utils/secret.server.ts is server-only (.server file)",
  ],
])(
  "the server guard sees %s, whatever was loaded before, and refuses it",
  async (_name, imports, message) => {
    const app = await createApp({
      "package.json": JSON.stringify({ name: "fixture", type: "module", imports }),
      [PAGE]: `import { load } from "#int";\nexport default () => String(load);`,
      "app/utils/secret.server.ts": `export const load = () => 1;`,
    })
    apps.push(app)
    const guard = serverOnlyGuard(await createContext({ rootDir: app.root }), "server")
    const [hook] = carriedHooks([guard.plugin])
    expect(hook!.name).toBe("hamur:server-only-guard")
    expect((hook!.filter.id as RegExp).test("#int")).toBe(true)
    const importer = join(app.root, PAGE)
    expect(() =>
      hook!.resolve({
        path: "#int",
        importer,
        resolveDir: dirname(importer),
        namespace: "file",
        kind: "import-statement",
      }),
    ).toThrow(message)
  },
  LOAD_TIMEOUT,
)

test(
  "the same #app import can be public in the root and forbidden in a nested package",
  async () => {
    const manifest = (imports: Record<string, unknown>) => JSON.stringify({ name: "fixture", type: "module", imports })
    const app = await createApp({
      "package.json": manifest({ "#app/*": "./app/*" }),
      [PAGE]: 'import "#app/utils/value"; export default () => 1',
      "app/utils/value.ts": "export const value = 1",
      "app/nested/package.json": manifest({ "#app/*": { bun: "./*.server.ts", default: "./*.ts" } }),
      "app/nested/utils/value.server.ts": "export const value = 2",
      "app/nested/page.ts": 'import "#app/utils/value"',
      "app/other/package.json": manifest({ "#app/utils/value": "hamur/server/internal" }),
      "app/other/page.ts": 'import "#app/utils/value"',
    })
    apps.push(app)
    await linkPackages(app.root)
    const guard = serverOnlyGuard(await createContext({ rootDir: app.root }), "server")
    const [hook] = carriedHooks([guard.plugin])
    const path = "#app/utils/value"
    expect((hook!.filter.id as RegExp).test(path)).toBe(true)
    for (const kind of ["import-statement", "dynamic-import", "require-call", "require-resolve"] as const) {
      const resolve = (file: string) => {
        const importer = join(app.root, file)
        return hook!.resolve({ path, importer, resolveDir: dirname(importer), namespace: "file", kind })
      }
      expect(resolve(PAGE)).toBeUndefined()
      expect(() => resolve("app/nested/page.ts")).toThrow("HAMUR_E1371")
      expect(() => resolve("app/other/page.ts")).toThrow("HAMUR_E1369")
    }
  },
  LOAD_TIMEOUT,
)

test(
  "a server component keeps the client rules for imports through a package scope",
  async () => {
    const file = "app/components/Files.server.ts"
    const app = await createApp({
      "package.json": JSON.stringify({
        name: "fixture",
        imports: {
          "#backend": "./server/utils/key.ts",
          "#nested": "./app/utils/server/key.ts",
          "#hidden": "./app/utils/.server/key.ts",
          "#private": "./app/utils/key.server.ts",
        },
      }),
      [PAGE]: "export default () => 1",
      [file]: "export default () => 1",
      "server/utils/key.ts": "export const key = 1",
      "app/utils/server/key.ts": "export const key = 1",
      "app/utils/.server/key.ts": "export const key = 1",
      "app/utils/key.server.ts": "export const key = 1",
    })
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root })
    const importer = join(app.root, file)
    hamur.serverComponents = [{ name: "Files", file: importer }]
    const [hook] = carriedHooks([serverOnlyGuard(hamur, "server").plugin])
    for (const path of [
      "#backend",
      "#nested",
      "#hidden",
      "#private",
      "node:fs",
      "bun:sqlite",
      "hamur/server",
      "hamur/server/api",
    ]) {
      expect((hook!.filter.id as RegExp).test(path), path).toBe(true)
      expect(
        () =>
          hook!.resolve({ path, importer, resolveDir: dirname(importer), namespace: "file", kind: "import-statement" }),
        path,
      ).toThrow("cannot be imported from a server-only component")
    }
  },
  LOAD_TIMEOUT,
)

async function guardRefusal(
  files: Record<string, string>,
  target: "client" | "server",
  path: string,
  from = PAGE,
  config?: string,
): Promise<ImportGuardError> {
  const app = await createApp({ [PAGE]: `export default () => 1;`, ...files }, config)
  apps.push(app)
  await linkPackages(app.root)
  const guard = serverOnlyGuard(await createContext({ rootDir: app.root }), target)
  const [hook] = carriedHooks([guard.plugin])
  const importer = join(app.root, from)
  try {
    hook!.resolve({ path, importer, resolveDir: dirname(importer), namespace: "file", kind: "import-statement" })
  } catch (error) {
    return error as ImportGuardError
  }
  throw new Error(`${path} was not refused`)
}

test.each([
  ["HAMUR_E1369", "server", "hamur/server/internal", "is internal to Hamur", undefined],
  ["HAMUR_E1370", "client", "pg", "is refused by importProtection.client.deny", `{ client: { deny: ["pg"] } }`],
  [
    "HAMUR_E1370",
    "server",
    "hamur/app",
    "hamur/app is refused by importProtection.server.deny",
    `{ server: { deny: ["hamur/app"] } }`,
  ],
  ["HAMUR_E1371", "client", "node:fs", "is server-only (node built-in)", undefined],
  ["HAMUR_E1372", "client", "#hamur/env/private", "is server-only; read a public variable from", undefined],
  ["HAMUR_E1374", "server", "#hamur/service-worker", "can be imported only by the service worker", undefined],
  ["HAMUR_E1376", "server", "#server", "#server needs server/index.ts", undefined],
  ["HAMUR_E1374", "client", "#hamur/service-worker", "can be imported only by the service worker", undefined],
  ["HAMUR_E1376", "client", "#server", "#server needs server/index.ts", undefined],
] as const)(
  "the import guard refuses with %s: %s imports %s",
  async (code, target, path, text, protection) => {
    const error = await guardRefusal(
      {},
      target,
      path,
      PAGE,
      protection &&
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { importProtection: ${protection} } }));`,
    )
    expect(error).toBeInstanceOf(ImportGuardError)
    expect(error.code).toBe(code)
    expect(error.message).toContain(`${code} `)
    expect(error.message).toContain(text)
  },
  LOAD_TIMEOUT,
)

test("the server deny rule names the file behind a mapped specifier", async () => {
  const error = await guardRefusal(
    {
      "package.json": JSON.stringify({
        name: "fixture",
        type: "module",
        imports: { "#local": "./app/utils/local.ts" },
      }),
      "app/utils/local.ts": "export const value = 1",
    },
    "server",
    "#local",
    PAGE,
    `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { importProtection: { server: { deny: ["#local"] } } } }));`,
  )
  expect(error.message).toContain("app/utils/local.ts is refused by importProtection.server.deny")
})

test(
  "a #server/ specifier that names no door is refused with HAMUR_E1377",
  async () => {
    const error = await guardRefusal(
      { "server/q.ts": `export const q = 1;`, "server/utils/db.ts": `export const db = 1;` },
      "server",
      "#server/utils/db",
      "server/q.ts",
    )
    expect(error.code).toBe("HAMUR_E1377")
    expect(error.message).toContain(
      "server/q.ts: HAMUR_E1377 #server/utils/db is not a door; import it by a relative path",
    )
  },
  LOAD_TIMEOUT,
)

test(
  "a file beside one whose name differs in case is refused by its specifier as written, with its position",
  async () => {
    const build = async (specifier: string, deny: string) => {
      const app = await createApp(
        {
          [PAGE]: `import { x } from "${specifier}";\nexport default () => x;`,
          "app/internal/Mapping.tsx": `export const x = "upper";`,
          "app/internal/mapping.ts": `export const x = "lower";`,
          "server/utils/Mapping.tsx": `export const x = "upper";`,
          "server/utils/mapping.ts": `export const x = "lower";`,
        },
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "fake", build: { importProtection: { client: { deny: [${deny}] } } } }));`,
      )
      apps.push(app)
      await app.write(
        "package.json",
        JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } }),
      )
      return buildClient(await createContext({ rootDir: app.root })).then(
        () => "",
        (error: Error) => error.message,
      )
    }
    const denied = await build("#app/internal/mapping", "/^#app\\/internal\\/mapping$/")
    expect(denied).toContain("app/pages/index.ts:1:19")
    expect(denied).toContain("is refused by importProtection.client.deny")
    const server = await build("../../server/utils/mapping", "")
    expect(server).toContain("app/pages/index.ts:1:19")
    expect(server).toContain("server/utils/mapping.ts")
  },
  LOAD_TIMEOUT,
)

test(
  "a refusal names the position of the import and shows its line",
  async () => {
    const app = await createApp({
      [PAGE]: `import { db } from "../../server/utils/db.ts";\nexport default () => String(db);`,
      "server/utils/db.ts": `export const db = 1;`,
    })
    apps.push(app)
    const scan = serverOnlyGuard(await createContext({ rootDir: app.root, dev: true }), "client").importScan!
    const file = join(app.root, PAGE)
    const source = await Bun.file(file).text()
    const failure = await runChain([scan], source, {
      id: file,
      path: file,
      namespace: "file",
      loader: "ts",
      target: "client",
      dev: true,
      rootDir: app.root,
      source,
    }).catch((error: ImportGuardError) => error)
    expect(failure).toBeInstanceOf(ImportGuardError)
    expect((failure as ImportGuardError).code).toBe("HAMUR_E1371")
    expect((failure as ImportGuardError).message).toStartWith("app/pages/index.ts:1:20: HAMUR_E1371 ")
    expect((failure as ImportGuardError).message).toContain('1 | import { db } from "../../server/utils/db.ts";')
  },
  LOAD_TIMEOUT,
)

test.each([
  [false, false, "second"],
  [true, false, "first"],
  [true, true, "second"],
] as const)(
  "a refusal follows repeated scans in encounter order (dev %s, removed %s)",
  async (dev, removed, expected) => {
    const first = 'import "./shared.ts";'
    const second = 'import "./shared.ts"; import("./shared.ts");'
    const shared = 'import "./secret.server.ts";'
    const app = await createApp({
      "app/first.ts": first,
      "app/second.ts": second,
      "app/shared.ts": shared,
      "app/secret.server.ts": "export {};",
    })
    apps.push(app)
    const scan = serverOnlyGuard(await createContext({ rootDir: app.root, dev }), "client").importScan!
    const load = (name: string, source: string) => {
      const file = join(app.root, "app", name)
      return runChain([scan], source, {
        id: file,
        path: file,
        namespace: "file",
        loader: "ts",
        target: "client",
        dev,
        rootDir: app.root,
        source,
      })
    }
    await load("first.ts", first)
    await load("second.ts", second)
    await load("first.ts", removed ? "export {};" : first)
    // The repeated edge moves to the end. The build takes the first importer, dev the latest.
    await expect(load("shared.ts", shared)).rejects.toThrow(`app/${expected}.ts → app/shared.ts`)
  },
  LOAD_TIMEOUT,
)

test(
  "a shared dev scan still checks the client and sees a same-length edit to the final code",
  async () => {
    const safe = 'import "./shared.ts";'
    const denied = 'import "node:crypto";'
    expect(safe.length).toBe(denied.length)
    const app = await createApp({ [PAGE]: safe, "app/pages/shared.ts": "export {};" })
    apps.push(app)
    const hamur = await createContext({ rootDir: app.root, dev: true })
    const file = join(app.root, PAGE)
    const client = serverOnlyGuard(hamur, "client")
    const load = (target: "client" | "server", code: string, loader: Bun.Loader = "ts") => {
      const guard = target === "client" ? client : serverOnlyGuard(hamur, target)
      return runChain([guard.importScan], code, {
        id: file,
        path: file,
        namespace: "file",
        loader,
        target,
        dev: true,
        rootDir: app.root,
        source: safe,
      })
    }
    await load("server", safe)
    await load("client", safe)
    await expect(load("client", denied)).rejects.toThrow("node:crypto")
    await load("server", denied)
    await expect(load("client", denied)).rejects.toThrow("node:crypto")
    await load("client", denied, "text")
    await load("client", safe)
    await load("server", safe)
    await load("client", safe)
  },
  LOAD_TIMEOUT,
)

test(
  "a dev reload drops every spelling of its settled imports and keeps the other importers in order",
  async () => {
    const app = await createApp({ "app/secret.server.ts": "export {};" })
    apps.push(app)
    const context = await createContext({ rootDir: app.root, dev: true })
    const scan = serverOnlyGuard(context, "client").importScan!
    const load = (path: string, source: string) =>
      runChain([scan], source, {
        id: path,
        path,
        namespace: "file",
        loader: "ts",
        target: "client",
        dev: true,
        rootDir: app.root,
        source,
      })
    // Generated modules queue imports for the guard to check when their target loads.
    const first = join(context.options.buildDir, "first.ts")
    const second = join(context.options.buildDir, "second.ts")
    const target = join(app.root, "app/secret.server.ts")
    const check = () => load(target, "export {};")
    const source = 'import "../app/secret.server.ts";\nimport "../app/secret.server";'
    await Bun.write(first, source)
    await Bun.write(second, source)
    await load(first, source)
    await load(second, source)
    await expect(check()).rejects.toThrow("first.ts:1:")
    await load(first, "export {};")
    await expect(check()).rejects.toThrow("second.ts:1:")
    await load(second, "export {};")
    expect(await check()).toBeUndefined()
    await load(first, source)
    await expect(check()).rejects.toThrow("first.ts:1:")
  },
  LOAD_TIMEOUT,
)

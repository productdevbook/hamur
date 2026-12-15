import { expect, test } from "bun:test"
import { mkdtemp, mkdir, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"
import type { HamurContext } from "./context.ts"
import {
  checkImportHook,
  compileImportHooks,
  hookCounts,
  idleHookLine,
  importSpellings,
  importTargets,
  placeImportHooks,
  triePattern,
  withImportHooks,
  type ImportHook,
} from "./import-hooks.ts"

const hook = (
  name: string,
  id: ImportHook["filter"]["id"],
  answer?: string,
  rest: Partial<ImportHook["filter"]> = {},
) =>
  ({
    name,
    filter: { id, ...rest },
    resolve: () => (answer === undefined ? undefined : { path: answer }),
  }) satisfies ImportHook

/** The `onResolve` registrations a list of plugins makes, in order. */
function registrations(plugins: Bun.BunPlugin[]) {
  const out: Array<{ plugin: string; filter: RegExp; callback: Bun.OnResolveCallback }> = []
  for (const plugin of plugins)
    void plugin.setup({
      onResolve: (constraints: Bun.PluginConstraints, callback: Bun.OnResolveCallback) =>
        out.push({ plugin: plugin.name, filter: constraints.filter, callback }),
      onLoad: () => {},
    } as unknown as Bun.PluginBuilder)
  return out
}

const args = (path: string, rest: Partial<Bun.OnResolveArgs> = {}): Bun.OnResolveArgs => ({
  path,
  importer: "/app/a.ts",
  namespace: "file",
  resolveDir: "/app",
  kind: "import-statement",
  ...rest,
})

/** What Bun would do: the first registration whose filter matches, and whose callback answers, wins. */
function resolveThrough(plugins: Bun.BunPlugin[], call: Bun.OnResolveArgs) {
  for (const { filter, callback } of registrations(plugins))
    if (filter.test(call.path)) {
      const answer = callback(call)
      if (answer) return answer
    }
  return undefined
}

test("triePattern matches exactly the strings it was given", () => {
  const strings = ["#app/a", "#app/ab", "#app/b/c", "x.y", "a|b"]
  const pattern = new RegExp(`^${triePattern(strings)}$`)
  for (const text of strings) expect(pattern.test(text), text).toBe(true)
  for (const text of ["#app/", "#app/abc", "#app/b", "xzy", "a", "b"]) expect(pattern.test(text), text).toBe(false)
  expect(new RegExp(`^${triePattern([])}$`).test("")).toBe(false)
})

test("importSpellings writes the exact and the * keys of package.json imports", () => {
  const root = "/r"
  const files = ["app/components/C1.tsx", "app/components/box/index.ts", "server/index.ts", "shared/t.ts"].map((file) =>
    resolve(root, file),
  )
  const spellings = importSpellings(
    root,
    {
      "#app/*": "./app/*",
      "#shared/*": "./shared/*.ts",
      "#server": "./server/index.ts",
      "#door": "./server",
      "#pkg": "some-package",
    },
    files,
  )
  expect(spellings.sort()).toEqual(
    [
      "#app/components/C1.tsx",
      "#app/components/C1",
      "#app/components/box/index.ts",
      "#app/components/box/index",
      "#app/components/box",
      "#shared/t",
      "#server",
      "#door",
    ].sort(),
  )
})

test("importSpellings reads a target that goes through a symlink, with or without its extension, as the real file the scan lists", async () => {
  const dir = await realpath(await mkdtemp(join(tmpdir(), "import-spellings-")))
  try {
    await mkdir(join(dir, "linked-package/src"), { recursive: true })
    await mkdir(join(dir, "node_modules"), { recursive: true })
    await symlink(join(dir, "linked-package"), join(dir, "node_modules/pkg"))
    const file = join(dir, "linked-package/src/internal.ts")
    await writeFile(file, "")
    const spellings = importSpellings(
      dir,
      {
        "#int": "./node_modules/pkg/src/internal.ts",
        "#bare": "./node_modules/pkg/src/internal",
        "#all/*": "./node_modules/pkg/src/*",
      },
      [file],
    )
    expect(spellings.sort()).toEqual(["#all/internal", "#all/internal.ts", "#bare", "#int"])
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("importTargets names a relative import, an index folder, an imports key and a layer's key; a bare specifier is not expanded", async () => {
  const dir = await mkdtemp(join(tmpdir(), "import-targets-"))
  try {
    const layer = join(dir, "layer")
    await mkdir(layer, { recursive: true })
    await writeFile(
      join(dir, "package.json"),
      JSON.stringify({ imports: { "#app/*": "./app/*", "#entry": "./app/entry.ts", "#db": "./app/database.ts" } }),
    )
    await writeFile(join(layer, "package.json"), JSON.stringify({ imports: { "#ui/*": "./ui/*.tsx" } }))
    const hamur = { options: { rootDir: dir, layers: [{ rootDir: layer }] } } as unknown as HamurContext
    const files = [
      join(dir, "app/islands/Counter.tsx"),
      join(dir, "app/box/index.ts"),
      join(dir, "app/entry.ts"),
      join(dir, "app/database.ts"),
      join(layer, "ui/Card.tsx"),
    ]
    const pattern = new RegExp(importTargets(hamur, files, "server"))
    for (const specifier of [
      "./islands/Counter",
      "../app/islands/Counter.tsx",
      "#app/islands/Counter",
      "./box",
      "#app/box",
      "#entry",
      "#db",
      "#ui/Card",
    ])
      expect(pattern.test(specifier), specifier).toBe(true)
    for (const specifier of ["react", "#app/islands/Other", "./Count", "some-package/Counter2", "#dbx"])
      expect(pattern.test(specifier), specifier).toBe(false)
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("the pattern of 4,000 files is smaller than 64 KiB", () => {
  const files = Array.from({ length: 4000 }, (_, i) => resolve(`/r/app/components/d${i % 24}/g${i % 500}/S${i}.tsx`))
  const hamur = { options: { rootDir: "/nonexistent-root", layers: [] } } as unknown as HamurContext
  const spellings = importSpellings("/r", { "#app/*": "./app/*" }, files)
  expect(spellings.length).toBe(8000)
  const pattern = importTargets(hamur, files, "client")
  expect(pattern.length).toBeLessThan(64 * 1024)
  expect(new RegExp(pattern).test("#app/components/d5/g5/S5")).toBe(true)
})

test("compileImportHooks makes one registration for hooks of one flag set and splits a run at an i pattern", () => {
  const plugins = compileImportHooks(
    [hook("a", /^a$/), hook("b", /^b$/), hook("c", /^c$/i), hook("d", /^d$/), hook("e", /^e$/)],
    "client",
  )
  expect(registrations(plugins).map(({ filter }) => String(filter))).toEqual([
    "/(?:^a$)|(?:^b$)/",
    "/^c$/i",
    "/(?:^d$)|(?:^e$)/",
  ])
  expect(plugins.every((plugin) => plugin.name === "hamur-import-hooks")).toBe(true)
})

test("a hook with a back reference or a named group gets a registration of its own", () => {
  const plugins = compileImportHooks(
    [hook("a", /^a$/), hook("b", /^(x)\1$/), hook("c", /^(?<n>c)$/), hook("d", /^d$/)],
    "server",
  )
  expect(registrations(plugins).length).toBe(4)
})

test("hooks of the other side are left out", () => {
  const client = compileImportHooks([{ ...hook("a", /^a$/, "/a"), target: "server" }, hook("b", /^b$/, "/b")], "client")
  expect(resolveThrough(client, args("a"))).toBeUndefined()
  expect(resolveThrough(client, args("b"))).toEqual({ path: "/b" })
})

test("compileImportHooks keeps the order: a later hook never answers before an earlier one that would", () => {
  const hooks = [hook("first", /^#a/, "/first"), hook("second", /^#/, "/second"), hook("third", /^#a\/x$/, "/third")]
  const merged = compileImportHooks(hooks, "client")
  const separate = hooks.flatMap((entry) => compileImportHooks([entry], "client"))
  for (const path of ["#a/x", "#b", "#a", "x"])
    expect(resolveThrough(merged, args(path)), path).toEqual(resolveThrough(separate, args(path)))
  expect(resolveThrough(merged, args("#a/x"))).toEqual({ path: "/first" })
  expect(resolveThrough(merged, args("#b"))).toEqual({ path: "/second" })
})

test("resolve runs only when kind and importer pass, and each hook counts matched, ran and answered", async () => {
  const css: ImportHook = hook("css", /^#/, "/css", {
    kind: ["import-rule"],
    importer: { include: /\.css$/, exclude: /skip/ },
  })
  const later: ImportHook = {
    name: "later",
    filter: { id: /^#/ },
    resolve: async ({ path }) => (path === "#y" ? { path: "/y" } : undefined),
  }
  const [plugin] = compileImportHooks([css, later], "client")
  const [{ callback }] = registrations([plugin!])
  expect(callback(args("#x", { kind: "import-rule", importer: "/app/a.css" }))).toEqual({ path: "/css" })
  expect(await callback(args("#x"))).toBeUndefined()
  expect(await callback(args("#x", { kind: "import-rule", importer: "/app/skip.css" }))).toBeUndefined()
  expect(await callback(args("#y", { kind: "import-rule", importer: "/app/a.ts" }))).toEqual({ path: "/y" })
  expect(hookCounts(css)).toEqual([4, 1, 1])
  expect(hookCounts(later)).toEqual([3, 3, 1])
})

test("placed hooks register once with { files } expanded, through a wrapper's proxy and a builder without config, as hamur dev's client bundler sets them up", () => {
  const carrier = withImportHooks(
    { name: "loads", setup: (build) => void build.onLoad({ filter: /\.css$/ }, () => undefined) },
    [hook("files", { files: ["/app/app/real.css"] }, "/app/app/swapped.css")],
  )
  const wrapped: Bun.BunPlugin = {
    ...carrier,
    setup: (build) =>
      carrier.setup(
        new Proxy(build, {
          get(target, key) {
            const value = Reflect.get(target, key)
            return typeof value === "function" ? value.bind(target) : value
          },
        }),
      ),
  }
  const placed = placeImportHooks([wrapped], "client", () => /^\.\.\/real\.css$/)
  expect(registrations(placed).map(({ filter }) => String(filter))).toEqual(["/^\\.\\.\\/real\\.css$/"])
  expect(resolveThrough(placed, args("../real.css"))).toEqual({ path: "/app/app/swapped.css" })
  expect(placeImportHooks(placed, "client", () => /(?!)/)).toEqual(placed)
  expect(registrations([wrapped]).length).toBe(1)
})

test("the idle hook line comes at 1,000 crossings and under 1 % answered", () => {
  expect(idleHookLine("hamur:x", [999, 999, 0])).toBeUndefined()
  expect(idleHookLine("hamur:x", [1000, 1000, 10])).toBeUndefined()
  expect(idleHookLine("hamur:x", [190201, 190201, 12])).toBe(
    'Import hook "hamur:x": 190,201 crossings, 12 answered; filter.id matches specifiers it does not answer',
  )
})

const KINDS =
  '"import-statement", "require-call", "require-resolve", "dynamic-import", "import-rule", "url-token", "internal", "entry-point-run", "entry-point-build"'

test.each([
  [{ ...hook("Fix", /^a/) }, 'hamur/kit: addImportHook name "Fix" must match /^[a-z0-9@][a-z0-9@/:._-]*$/'],
  [
    hook("x", "src" as never),
    'hamur/kit: addImportHook "x" filter.id must be a RegExp, { files: string[] } or an array of them (got "src")',
  ],
  [hook("x", /a/g), 'hamur/kit: addImportHook "x" filter.id must not have the g or y flag (got /a/g)'],
  [
    hook("x", { files: ["app/a.ts"] }),
    'hamur/kit: addImportHook "x" filter.id.files must hold absolute paths (got "app/a.ts")',
  ],
  [
    hook("x", /^(?!react-refresh\/)/),
    'hamur/kit: addImportHook "x" filter.id matches every specifier (/^(?!react-refresh\\/)/): name the specifiers it may answer; filter.importer and filter.kind are tested only after Bun has called it',
  ],
  [
    hook("x", /^a/, undefined, { kind: ["import" as never] }),
    `hamur/kit: addImportHook "x" filter.kind must list import kinds (${KINDS}) (got "import")`,
  ],
  [
    hook("x", /^a/, undefined, { importer: /x/ as never }),
    'hamur/kit: addImportHook "x" filter.importer must be { include?: RegExp; exclude?: RegExp } (got /x/)',
  ],
  [
    { name: "x", filter: { id: /^a/ }, resolve: undefined } as never,
    'hamur/kit: addImportHook "x" resolve must be a function (got undefined)',
  ],
])("checkImportHook: %#", (entry, message) => {
  expect(() => checkImportHook(entry as ImportHook)).toThrow(message)
})

test("the catch-all probe refuses /.*/, /^/ and /^(?!x)/ and accepts the guard's pattern", () => {
  for (const pattern of [/.*/, /^/, /^(?!x)/])
    expect(() => checkImportHook(hook("x", pattern)), String(pattern)).toThrow("matches every specifier")
  expect(() =>
    checkImportHook(
      hook("hamur:server-only-guard", /^(?:#server(?:\/|$)|#hamur\/|node:|bun:|.*\.server(?:\.[^./\\]+)?$)/i),
    ),
  ).not.toThrow()
})

import { expect, test } from "bun:test"
import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { rewriteCallSites, rewritePackageMiddleware, withCallSites } from "./call-sites.ts"
import { mask } from "./source-scan.ts"
import { diagnostic } from "../shared/diagnostic-link.ts"

const THROW_BROWSER = `(() => { throw new Error("HAMUR_E3055 serverOnly() function called in the browser"); })`
const THROW_SERVER = `(() => { throw new Error("HAMUR_E3055 clientOnly() function called on the server"); })`

test("mask blanks comments, strings, templates and regular expressions but keeps code and offsets", () => {
  const source = 'const a = serverOnly(/* ) */ ")"); // )\nconst b = `x${f(`)`)}y)`; const c = /\\)[)]/.test(d);'
  const masked = mask(source, { jsx: false })
  expect(masked.length).toBe(source.length)
  expect(masked).toContain("serverOnly(")
  expect(masked).toContain("f(")
  expect(masked.match(/\)/g)!.length).toBe(masked.match(/\(/g)!.length)
})

test("mask keeps line breaks and gives one space per UTF-16 unit it blanks, up to an unclosed string at the end", () => {
  const source = 'f("ab", \'c\') /* x\ny */ g(`t${h}u`) // z\r\nk = /r[/]e/.x; m = "😀"; n = "open'
  expect(mask(source, { jsx: false })).toBe(
    'f("  ", \' \')     \n     g(` ${h} `)     \r\nk = /     /.x; m = "  "; n = "    ',
  )
})

test("serverOnly in the client build becomes a throwing function and its imports are dropped", () => {
  const source = [
    `import { serverOnly } from "hamur/app";`,
    `import { db } from "./db.ts";`,
    `import { keep } from "./keep.ts";`,
    `export const q = serverOnly(async () => db.query(keep));`,
    ``,
  ].join("\n")
  const out = rewriteCallSites(source, "client", false)!
  expect(out).toBe([``, ``, ``, `export const q = ${THROW_BROWSER};`, ``].join("\n"))
})

test("a name used elsewhere keeps its import, and an import clause loses only the dropped names", () => {
  const source = [
    `import { serverOnly, useRoute } from "hamur/app";`,
    `import { db, shared } from "./db.ts";`,
    `export const a = serverOnly(() => db.query());`,
    `export const b = shared;`,
    `export const c = useRoute;`,
  ].join("\n")
  const out = rewriteCallSites(source, "client", false)!
  expect(out).toContain(`import { useRoute } from "hamur/app";`)
  expect(out).toContain(`import { shared } from "./db.ts";`)
  expect(out).not.toContain("db.query")
  const both = [
    `import { serverOnly } from "hamur/app";`,
    `import { db } from "./db.ts";`,
    `export const a = serverOnly(() => db.query());`,
    `export const b = db.size;`,
  ].join("\n")
  expect(rewriteCallSites(both, "client", false)).toContain(`import { db } from "./db.ts";`)
})

test("side-effect imports and type imports stay", () => {
  const source = [
    `import "./polyfill.ts";`,
    `import type { Row } from "./db.ts";`,
    `import { serverOnly } from "hamur/app";`,
    `import { db } from "./db.ts";`,
    `export const a = serverOnly((): Row => db.query());`,
  ].join("\n")
  const out = rewriteCallSites(source, "client", false)!
  expect(out).toContain(`import "./polyfill.ts";`)
  expect(out).toContain(`import type { Row } from "./db.ts";`)
  expect(out).not.toContain(`import { db }`)
})

test("the build's own side is left alone", () => {
  const source = [
    `import { serverOnly, clientOnly } from "hamur/app";`,
    `export const a = serverOnly(() => 1);`,
    `export const b = clientOnly(() => 2);`,
  ].join("\n")
  const client = rewriteCallSites(source, "client", false)!
  expect(client).toContain(`export const a = ${THROW_BROWSER};`)
  expect(client).toContain(`export const b = clientOnly(() => 2);`)
  const server = rewriteCallSites(source, "server", false)!
  expect(server).toContain(`export const a = serverOnly(() => 1);`)
  expect(server).toContain(`export const b = ${THROW_SERVER};`)
})

test("renamed imports, TypeScript type arguments and nested calls", () => {
  const source = [
    `import { serverOnly as so } from "hamur/app";`,
    `import { db } from "./db.ts";`,
    `export const a = so<string>(() => so(() => db.query()));`,
  ].join("\n")
  expect(rewriteCallSites(source, "client", false)).toBe([``, ``, `export const a = ${THROW_BROWSER};`].join("\n"))
})

test("a function of the same name that does not come from hamur/app, and a method call, are left alone", () => {
  expect(
    rewriteCallSites(`import { serverOnly } from "./mine.ts";\nexport const a = serverOnly(() => 1);`, "client", false),
  ).toBeUndefined()
  expect(
    rewriteCallSites(
      `import { serverOnly } from "hamur/app";\nexport const a = other.serverOnly(() => 1);`,
      "client",
      false,
    ),
  ).toBeUndefined()
  expect(rewriteCallSites(`export const a = serverOnly(() => 1);`, "client", false)).toBeUndefined()
})

test("strings, comments and templates inside the call do not end it", () => {
  const source = `import { serverOnly } from "hamur/app";\nimport { db } from "./db.ts";\nexport const a = serverOnly(() => db.q(")", /* ) */ \`\${f(")")})\`, /\\)/));\nexport const b = 1;`
  expect(rewriteCallSites(source, "client", false)).toBe(`\n\nexport const a = ${THROW_BROWSER};\nexport const b = 1;`)
})

test("comments in an import leave the isomorphic binding and edit offsets intact", () => {
  const source = `import { /* platform */ isomorphic as side } from "hamur/app";\nexport const url = side({ server: "home", client: window.location.href });`
  expect(rewriteCallSites(source, "server", false)).toBe(`\nexport const url = ("home");`)
})

test("isomorphic keeps the value of the build's side, for every member shape", () => {
  const head = `import { isomorphic } from "hamur/app";\nimport { a } from "./a.ts";\nimport { b } from "./b.ts";\n`
  const value = rewriteCallSites(
    `${head}export const f = isomorphic({ server: () => a(), client: () => b() });`,
    "client",
    false,
  )!
  expect(value).toBe(`\n\nimport { b } from "./b.ts";\nexport const f = (() => b());`)
  const shorthand = rewriteCallSites(
    `${head}const client = () => b();\nexport const f = isomorphic({ server: a, client });`,
    "client",
    false,
  )!
  expect(shorthand).toContain(`export const f = (client);`)
  expect(shorthand).not.toContain(`import { a }`)
  const method = rewriteCallSites(
    `${head}export const f = isomorphic({ async server(x) { return a(x); }, client(x) { return b(x); } });`,
    "server",
    false,
  )!
  expect(method).toContain(`export const f = (async function (x) { return a(x); });`)
  expect(method).not.toContain(`import { b }`)
  expect(rewriteCallSites(`${head}export const f = isomorphic(impl);`, "client", false)).toBeUndefined()
})

test("isomorphic takes the last of equal keys and is left as written when the side is not certain", () => {
  const head = `import { isomorphic } from "hamur/app";\nimport { a } from "./a.ts";\nimport { b } from "./b.ts";\n`
  const rewrite = (written: string, target: "client" | "server") =>
    rewriteCallSites(`${head}export const f = isomorphic({ ${written} });`, target, false)
  for (const written of [
    "server: a, client: b, ...rest",
    "server: a, client: b, [key]: a",
    "server: a, client: b, other: 1, get client() { return a }",
  ])
    expect(rewrite(written, "client")).toBeUndefined()
  for (const written of [
    "client: b, server: () => new Map<string, number>()",
    "client: b, server: () => new Map<string, Array<number>>()",
  ])
    expect(rewrite(written, "server")).toBeUndefined()
  expect(rewrite("server: () => new Map<string, number>(), client: b", "client")).toContain("export const f = (b);")
  expect(rewrite("client: b, server: () => new Map<string, number>()", "client")).toContain("export const f = (b);")
  const twice = rewrite("client: b, server: b, client: a", "client")!
  expect(twice).toContain("export const f = (a);")
  expect(twice).not.toContain("import { b }")
})

test("every server member of defineMiddleware leaves the client build", () => {
  const source = `import { defineMiddleware } from "hamur/app";\nimport { secret } from "./secret.ts";\nexport const a = defineMiddleware({ server: () => secret(), server: () => secret(), client: () => 1 });`
  const out = rewriteCallSites(source, "client", false)!
  expect(out).toContain("defineMiddleware({ client: () => 1 })")
  expect(out).not.toContain("secret")
})

test("a call inside another call is rewritten, whichever part of it stays", () => {
  const head = `import { clientOnly, defineMiddleware, isomorphic, serverOnly } from "hamur/app";\nimport { secret } from "./secret.ts";\n`
  const inner = `isomorphic({ server: () => secret(), client: () => "kept" })`
  for (const [outer, rest] of [
    [`clientOnly(() => ${inner})`, `clientOnly(() => (() => "kept"))`],
    [`isomorphic({ server: secret, client: () => ${inner} })`, `(() => (() => "kept"))`],
    [`isomorphic({ server: secret, client: serverOnly(() => secret()) })`, `(${THROW_BROWSER})`],
    [
      `defineMiddleware({ server: () => secret(), client: () => ${inner}, })`,
      `defineMiddleware({ client: () => (() => "kept"), })`,
    ],
  ] as const) {
    const out = rewriteCallSites(`${head}export const a = ${outer};`, "client", false)!
    expect(out).toContain(`export const a = ${rest};`)
    expect(out).not.toContain("secret")
  }
})

test("the rewritten module is valid", () => {
  const source = `import { serverOnly, isomorphic } from "hamur/app";\nimport { db } from "./db.ts";\nexport const a = serverOnly(() => db.query());\nexport const f = isomorphic({ server: () => 1, client: () => 2 });`
  const out = rewriteCallSites(source, "client", false)!
  expect(() => new Bun.Transpiler({ loader: "ts" }).transformSync(out)).not.toThrow()
})

async function run(side: "server" | "client", body: string): Promise<unknown> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-sides-"))
  try {
    const entry = join(dir, "entry.ts")
    await writeFile(
      entry,
      `import { serverOnly, clientOnly, isomorphic } from ${JSON.stringify(join(import.meta.dir, "../app/sides.ts"))};\nexport default () => { ${body} };`,
    )
    const result = await Bun.build({
      entrypoints: [entry],
      outdir: join(dir, "out"),
      define: { "import.meta.server": String(side === "server") },
    })
    expect(result.success).toBe(true)
    return (await import(join(dir, "out/entry.js"))).default()
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}

test("a namespace import of hamur/app is rewritten like a named one", () => {
  const source = [
    `import * as app from "hamur/app";`,
    `import { db } from "./db.ts";`,
    `export const a = app . serverOnly(() => db.query());`,
    `export const b = app.clientOnly(() => 1);`,
  ].join("\n")
  const out = rewriteCallSites(source, "client", false)!
  expect(out).toContain(`export const a = ${THROW_BROWSER};`)
  expect(out).toContain(`export const b = app.clientOnly(() => 1);`)
  expect(out).toContain(`import * as app from "hamur/app";`)
  expect(out).not.toContain("db.query")
  expect(out).not.toContain(`import { db }`)
  expect(
    rewriteCallSites(`import * as app from "hamur/app";\nexport const a = app.serverOnly(() => 1);`, "client", false),
  ).not.toContain("import * as app")
})

test("exporting a helper of hamur/app again is an error that names the file", () => {
  for (const source of [
    `export { serverOnly } from "hamur/app";`,
    `export { isomorphic as iso, redirect } from 'hamur/app';`,
    `export * from "hamur/app";`,
    `export * as app from "hamur/app";`,
    `import { clientOnly } from "hamur/app";\nexport { clientOnly };`,
    `import * as app from "hamur/app";\nexport { app };`,
  ]) {
    expect(() => rewriteCallSites(source, "client", false, "app/utils/sides.ts"), source).toThrow(
      /^HAMUR_E1418 app\/utils\/sides\.ts exports .* of "hamur\/app" again/,
    )
  }
  expect(rewriteCallSites(`export { redirect } from "hamur/app";`, "client", false, "x.ts")).toBeUndefined()
  expect(rewriteCallSites(`export { serverOnly } from "./mine.ts";`, "client", false, "x.ts")).toBeUndefined()
})

test("a slash after a postfix ++ or -- is a division, not a regular expression", () => {
  for (const operator of ["++", "--"]) {
    const source = `import { serverOnly } from "hamur/app";\nimport { s } from "./s.ts";\nlet i = 0; const m = i${operator} / 2; const f = serverOnly(() => s());\nexport { m, f };`
    const out = rewriteCallSites(source, "client", false)!
    expect(out).toContain(`const f = ${THROW_BROWSER};`)
    expect(out).not.toContain("import { s }")
  }
})

test("the runtime helpers behave per side when the build did not rewrite the call", async () => {
  expect(await run("server", `return serverOnly(() => 1)();`)).toBe(1)
  expect(await run("client", `try { serverOnly(() => 1)(); } catch (e) { return (e as Error).message; }`)).toBe(
    diagnostic("HAMUR_E3055", "serverOnly() function called in the browser"),
  )
  expect(await run("client", `return clientOnly(() => 2)();`)).toBe(2)
  expect(await run("server", `try { clientOnly(() => 2)(); } catch (e) { return (e as Error).message; }`)).toBe(
    diagnostic("HAMUR_E3055", "clientOnly() function called on the server"),
  )
  expect(await run("server", `return isomorphic({ server: "s", client: "c" });`)).toBe("s")
  expect(await run("client", `return isomorphic({ server: "s", client: "c" });`)).toBe("c")
})

test("a request step passed as a function leaves the client build whole", () => {
  const source = `import { defineMiddleware } from "hamur/app";\nimport { read } from "./secret.ts";\nexport const step = defineMiddleware(async ({ event }) => read(event));\n`
  const out = rewriteCallSites(source, "client", false)!
  expect(out).toContain("defineMiddleware({})")
  expect(out).not.toContain("secret")
})

test("the client build holds none of a useServerSeoMeta call's strings; the server build keeps the call", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-server-head-"))
  try {
    const entry = join(dir, "page.ts")
    await writeFile(
      entry,
      `import { useServerSeoMeta, useHead } from "@hamur/adapter-react";\nexport default () => { useServerSeoMeta({ ogTitle: "only-on-the-server" }); useHead({ title: "everywhere" }); };\n`,
    )
    const built = async (target: "client" | "server") => {
      const scope = { target, rootDirs: [dir], ...(target === "client" ? { serverHead: "@hamur/adapter-react" } : {}) }
      const result = await Bun.build({
        entrypoints: [entry],
        outdir: join(dir, target),
        external: ["@hamur/adapter-react"],
        plugins: withCallSites([], scope),
      })
      expect(result.success).toBe(true)
      return await result.outputs[0]!.text()
    }
    const client = await built("client")
    expect(client).not.toContain("only-on-the-server")
    expect(client).toContain("everywhere")
    expect(await built("server")).toContain("only-on-the-server")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("a layer installed under node_modules is rewritten as a local layer is, and a package below it is not", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-installed-layer-"))
  try {
    const layer = join(dir, "node_modules/@acme/base")
    await mkdir(join(layer, "node_modules/dep"), { recursive: true })
    await writeFile(join(layer, "package.json"), '{ "name": "@acme/base" }\n')
    await writeFile(join(layer, "node_modules/dep/package.json"), '{ "name": "dep", "main": "index.ts" }\n')
    await writeFile(
      join(layer, "node_modules/dep/index.ts"),
      `import { useServerSeoMeta } from "@hamur/adapter-react";\nexport const seo = () => useServerSeoMeta({ ogTitle: "kept-in-the-package" });\n`,
    )
    const entry = join(layer, "page.ts")
    await writeFile(
      entry,
      `import { useServerSeoMeta } from "@hamur/adapter-react";\nimport { seo } from "dep";\nexport default () => { useServerSeoMeta({ ogTitle: "only-on-the-server" }); seo(); };\n`,
    )
    const result = await Bun.build({
      entrypoints: [entry],
      outdir: join(dir, "client"),
      external: ["@hamur/adapter-react"],
      plugins: withCallSites([], { target: "client", rootDirs: [dir, layer], serverHead: "@hamur/adapter-react" }),
    })
    expect(result.success).toBe(true)
    const client = await result.outputs[0]!.text()
    expect(client).not.toContain("only-on-the-server")
    expect(client).toContain("kept-in-the-package")
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
})

test("defineMiddleware kept without a call, with a server part the build cannot split, or in a package module with other code, fails with a code", () => {
  const app = `import { defineMiddleware } from "hamur/app";\n`
  expect(() => rewriteCallSites(`${app}export const step = defineMiddleware;`, "client", false, "app/m.ts")).toThrow(
    "app/m.ts:2: HAMUR_E1417 defineMiddleware in client code is used without being called; move server code into server/utils",
  )
  expect(() =>
    rewriteCallSites(`${app}export const step = defineMiddleware(options);`, "client", false, "app/m.ts"),
  ).toThrow("app/m.ts:2: HAMUR_E1419 defineMiddleware in client code: its argument must be one inline object literal")
  expect(() =>
    rewritePackageMiddleware(
      `${app}const x = 1;\nexport const step = defineMiddleware({ client: () => x });`,
      "pkg/m.ts",
      false,
    ),
  ).toThrow("pkg/m.ts:2: HAMUR_E1420 a package module that client code imports")
})

test("call sites ask for the displayed path only when reporting a diagnostic", () => {
  let reads = 0
  const file = () => {
    reads++
    return "app/sides.ts"
  }
  rewriteCallSites(
    'import { serverOnly } from "hamur/app"; export const a = serverOnly(() => 1)',
    "client",
    false,
    file,
  )
  expect(reads).toBe(0)
  expect(() => rewriteCallSites('export { serverOnly } from "hamur/app"', "client", false, file)).toThrow(
    "app/sides.ts",
  )
  expect(reads).toBe(1)
})

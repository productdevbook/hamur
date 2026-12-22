import { afterAll, beforeAll, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import type { ShellTable } from "../../../packages/hamur/src/shared/shells.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import {
  addCheckedHandler,
  expectStreamedShell,
  NETLIFY_LISTENER,
  nodeShellReads,
  readShell,
  refusedCheck,
  storedShells,
} from "../../utils/shells.ts"

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(7)).toString("base64url")

let fixture: Fixture
let shells: ShellTable

beforeAll(async () => {
  fixture = await buildFixture("shells-react", { serve: "bun" })
  shells = await storedShells(fixture.root)
}, 120_000)
afterAll(() => fixture?.close())

async function read(path: string, cookie: string) {
  const response = await fixture.fetch(path, { headers: { accept: "text/html", cookie } })
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const first = await reader.read()
  let rest = ""
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
    rest += decoder.decode(chunk.value, { stream: true })
  const head = new TextDecoder().decode(first.value)
  return { response, whole: head + rest }
}

test("the build stores the shells of meta.rules and routeRules pages in the server bundle, not in .output/public", () => {
  expect(Object.keys(shells).sort()).toEqual(["/offer", "/product", "/visit"])
  expect(existsSync(join(fixture.root, ".output/public/product/index.html"))).toBe(false)
  expect(existsSync(join(fixture.root, ".output/public/offer/index.html"))).toBe(false)
  const product = shells["/product"]!
  expect(product.holes.map((hole) => hole.kind)).toEqual(["deferred", "server-island"])
  expect(product.holes[0]).toMatchObject({ kind: "deferred", id: 0, key: "greeting" })
  expect(product.html).toContain("<h1>Lamp</h1>")
  expect(product.html).toContain('<p id="greeting-fallback">Loading the greeting</p>')
  expect(product.html).toContain('<p id="user-fallback">Loading the user</p>')
  expect(product.html).toContain('"greeting":["$Q",0]')
  expect(product.html).not.toContain("Hello")
  expect(product.html).not.toContain("Signed in")
  expect(product.end).toBe("</body></html>")
  expect(shells["/offer"]!.holes).toEqual([{ kind: "server-island", uid: "s0", name: "User" }])
})

test("hamur.json does not list a shell as a prerendered page", async () => {
  const info = JSON.parse(await readFile(join(fixture.root, ".output/hamur.json"), "utf8")) as { prerendered: string[] }
  expect(info.prerendered).not.toContain("/product")
  expect(info.prerendered).not.toContain("/offer")
})

test("a request with a query string is rendered for itself, not answered with the shell", async () => {
  const { whole } = await read("/product?ref=mail", "user=Ada")
  expect(whole).toContain("Hello Ada")
  expect(whole.startsWith(shells["/product"]!.html)).toBe(false)
})

test("a shell route starts with the stored shell; the user's holes fill from the same response", async () => {
  for (const user of ["Ada", "Grace"]) {
    const { response, whole } = await read("/product", `user=${user}`)
    const rest = whole.slice(shells["/product"]!.html.length)
    expect(response.status).toBe(200)
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect(whole.startsWith(shells["/product"]!.html)).toBe(true)
    expect(rest).toContain("(self.__hamur_resolve||=[]).push([0,0,")
    expect(rest).toContain(`Hello ${user}`)
    expect(rest).toMatch(
      new RegExp(`<template data-hamur-island="s0" name="User">[\\s\\S]*Signed in as ${user}[\\s\\S]*?</template>`),
    )
    expect(rest).not.toContain(user === "Ada" ? "Grace" : "Ada")
    expect(rest.endsWith("</body></html>")).toBe(true)
  }
})

test("a routeRules shell with only a server island hole fills it for the request", async () => {
  const { whole } = await read("/offer", "user=Ada")
  expect(whole.startsWith(shells["/offer"]!.html)).toBe(true)
  expect(whole.slice(shells["/offer"]!.html.length)).toMatch(
    /<template data-hamur-island="s0" name="User">[\s\S]*Signed in as Ada[\s\S]*?<\/template><\/body><\/html>$/,
  )
})

test("two visitors get the holding read of the build and each their own lazy one", async () => {
  const shell = shells["/visit"]!
  expect(shell.holes).toEqual([{ kind: "deferred", id: 0, route: "visit", key: "visitor", read: true }])
  expect(shell.html).toContain("<h1>Notice for everyone</h1>")
  expect(shell.html).toContain('<p id="visitor-fallback">Loading the visitor</p>')
  expect(shell.html).not.toContain("Visitor ")
  const [ada, grace] = await Promise.all([read("/visit", "user=Ada"), read("/visit", "user=Grace")])
  for (const [{ response, whole }, own, other] of [
    [ada, "Visitor Ada", "Visitor Grace"],
    [grace, "Visitor Grace", "Visitor Ada"],
  ] as const) {
    expect(response.headers.get("cache-control")).toBe("private, no-store")
    expect(whole.startsWith(shell.html)).toBe(true)
    expect(whole.slice(shell.html.length)).toContain(own)
    expect(whole).not.toContain(other)
    expect(whole.match(/Notice for \w+/g)).toEqual(shell.html.match(/Notice for \w+/g))
  }
})

test("bun streams the stored shell first and the holes after", async () => {
  await fixture.fetch("/product?warm=1", { headers: { accept: "text/html" } }).then((response) => response.text())
  for (const user of ["Ada", "Grace"])
    expectStreamedShell(shells, await readShell(fixture.fetch, "/product", user), user)
})

test("node streams the stored shell first and the holes after", async () => {
  const app = await buildFixture("shells-react", { preset: "node", serve: "node" })
  try {
    const stored = await storedShells(app.root)
    await app.fetch("/product?warm=1", { headers: { accept: "text/html" } }).then((response) => response.text())
    for (const user of ["Ada", "Grace"]) expectStreamedShell(stored, await readShell(app.fetch, "/product", user), user)
  } finally {
    await app.close()
  }
}, 120_000)

test("the vercel function reads the shell from its bundle and streams the holes; config.json keeps it out of the CDN", async () => {
  const app = await buildFixture("shells-react", { preset: "vercel" })
  try {
    const out = join(app.root, ".vercel/output")
    expect(await Bun.file(join(out, "static/product/index.html")).exists()).toBe(false)
    const { routes } = (await Bun.file(join(out, "config.json")).json()) as { routes: Array<Record<string, unknown>> }
    const shellRoute = (src: string) => ({
      src,
      caseSensitive: true,
      headers: {
        "cache-control": "private, no-store",
        "cdn-cache-control": "no-store",
        "vercel-cdn-cache-control": "no-store",
      },
      continue: true,
    })
    expect(routes).toContainEqual(shellRoute("^/product/?$"))
    expect(routes).toContainEqual(shellRoute("^/offer/?$"))
    expect((await Bun.file(join(out, "functions/__hamur.func/.vc-config.json")).json()).supportsResponseStreaming).toBe(
      true,
    )
    const stored = await storedShells(app.root)
    const reads = await nodeShellReads(join(out, "functions/__hamur.func/index.mjs"), "mod.default")
    expectStreamedShell(stored, reads[0]!, "Ada")
    expectStreamedShell(stored, reads[1]!, "Grace")
  } finally {
    await app.close()
  }
}, 120_000)

test("the netlify function reads the shell from its bundle and streams the holes; _headers keeps it out of the CDN", async () => {
  const app = await buildFixture("shells-react", { preset: "netlify" })
  try {
    expect(await Bun.file(join(app.root, "dist/product/index.html")).exists()).toBe(false)
    const headers = await readFile(join(app.root, "dist/_headers"), "utf8")
    for (const path of ["/product", "/offer"])
      expect(headers).toContain(
        `${path}\n  cache-control: private, no-store\n  cdn-cache-control: no-store\n  netlify-cdn-cache-control: no-store\n`,
      )
    const stored = await storedShells(app.root)
    const reads = await nodeShellReads(join(app.root, ".netlify/v1/functions/server/server.mjs"), NETLIFY_LISTENER)
    expectStreamedShell(stored, reads[0]!, "Ada")
    expectStreamedShell(stored, reads[1]!, "Grace")
  } finally {
    await app.close()
  }
}, 120_000)

test("a shell whose stored part has the answer of a handler with authorize fails the build; one with it in a hole does not", async () => {
  const shell = (from: string, value: string) =>
    `${from}\nexport const meta = { rules: { prerender: "shell" } }\n${value}\nexport default () => <p>Page</p>\n`
  const prepare = async (root: string) => {
    await addCheckedHandler(root)
    const page = (name: string, text: string) => Bun.write(join(root, "app/pages", name), text)
    const load = (value: string) =>
      `import { getSummary } from "#server"\n\nexport const load = async () => ({ document: ${value} })\n`
    const read = 'import { read } from "@hamur/adapter-react"\nimport { getSummary } from "#server"'
    const config = join(root, "hamur.config.ts")
    const written = await readFile(config, "utf8")
    await Promise.all([
      page("holding.tsx", shell(read, "export const reads = { document: read(getSummary) }")),
      page("lazy.tsx", shell(read, "export const reads = { document: read(getSummary, undefined, { lazy: true }) }")),
      page("awaited.tsx", shell("", "")),
      page("awaited.load.ts", load("await getSummary()")),
      page("deferred.tsx", shell("", "")),
      page("deferred.load.ts", load("getSummary()")),
      Bun.write(config, written.replace("islands: true,", "islands: true,\n  app: { streamTimeout: 1000 },")),
    ])
  }
  const error = await buildFixture("shells-react", { prepare }).then(
    () => undefined,
    (thrown: Error) => thrown,
  )
  expect(error?.message).toMatch(refusedCheck("/holding"))
  expect(error?.message).toMatch(refusedCheck("/awaited"))
  expect(error?.message).not.toContain("/lazy")
  expect(error?.message).not.toContain("/deferred")
}, 120_000)

test("a server island on a static shell fails the build as on any static page", async () => {
  const error = await buildFixture("shells-react", { preset: "static" }).then(
    () => undefined,
    (thrown: Error) => thrown,
  )
  expect(error?.message).toContain("Server islands need a server preset (page /offer uses User)")
  expect(error?.message).toContain("Server islands need a server preset (page /product uses User)")
}, 120_000)

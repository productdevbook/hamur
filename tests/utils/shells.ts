import { expect } from "bun:test"
import { readdir, readFile } from "node:fs/promises"
import { join } from "node:path"
import { pathToFileURL } from "node:url"
import type { ShellTable } from "../../packages/hamur/src/shared/shells.ts"

/** The shells table a build wrote into `.output/server` in place of the `#hamur/shells` placeholder. */
export async function storedShells(root: string): Promise<ShellTable> {
  const dir = join(root, ".output/server")
  for (const entry of await readdir(dir, { recursive: true })) {
    if (!entry.endsWith(".mjs")) continue
    const literal = /"\{\\"\/(?:offer|product|visit)\\":(?:[^"\\]|\\.)*"/.exec(await readFile(join(dir, entry), "utf8"))
    if (literal) return JSON.parse(JSON.parse(literal[0]) as string) as ShellTable
  }
  throw new Error("The server bundle holds no shells table")
}

/** What a shell route answered: its status and headers, the text of the first body chunk the client read, and the whole body. */
export interface ShellRead {
  status: number
  headers: Record<string, string>
  first: string
  whole: string
}

/** Reads `path` with the cookie `user=<user>` through `fetcher`, keeping the first body chunk apart; `nodeShellScript` reads the same way. */
export async function readShell(
  fetcher: (path: string, init: RequestInit) => Promise<Response>,
  path: string,
  user: string,
): Promise<ShellRead> {
  const response = await fetcher(path, { headers: { accept: "text/html", cookie: `user=${user}` } })
  const reader = response.body!.getReader()
  const decoder = new TextDecoder()
  const first = decoder.decode((await reader.read()).value, { stream: true })
  let whole = first
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read())
    whole += decoder.decode(chunk.value, { stream: true })
  return { status: response.status, headers: Object.fromEntries(response.headers), first, whole }
}

/**
 * A Node script that serves `listener` (an expression of `mod`, the imported `file`) on a free port, reads `/product?warm=1` once so
 * the first measured read loads nothing, then prints the `ShellRead` of `/product` for Ada and for Grace as JSON.
 */
export function nodeShellScript(file: string, listener: string): string {
  return `import { createServer } from "node:http";
const mod = await import(${JSON.stringify(pathToFileURL(file).href)});
const listener = ${listener};
const read = async (fetcher, path, user) => {
  const response = await fetcher(path, { headers: { accept: "text/html", cookie: "user=" + user } });
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  const first = decoder.decode((await reader.read()).value, { stream: true });
  let whole = first;
  for (let chunk = await reader.read(); !chunk.done; chunk = await reader.read()) whole += decoder.decode(chunk.value, { stream: true });
  return { status: response.status, headers: Object.fromEntries(response.headers), first, whole };
};
const server = createServer(listener).listen(0, "127.0.0.1", async () => {
  const base = "http://127.0.0.1:" + server.address().port;
  const fetcher = (path, init) => fetch(base + path, init);
  await (await fetcher("/product?warm=1", { headers: { accept: "text/html" } })).text();
  const reads = [];
  for (const user of ["Ada", "Grace"]) reads.push(await read(fetcher, "/product", user));
  console.log(JSON.stringify(reads));
  server.close();
});`
}

/** Runs `nodeShellScript` with `node` and returns its two reads. */
export async function nodeShellReads(file: string, listener: string): Promise<ShellRead[]> {
  const child = Bun.spawn(["node", "--input-type=module", "-e", nodeShellScript(file, listener)], {
    stdout: "pipe",
    stderr: "pipe",
  })
  const [stdout, stderr] = [await new Response(child.stdout).text(), await new Response(child.stderr).text()]
  if ((await child.exited) !== 0) throw new Error(`node exited with ${child.exitCode}:\n${stderr}`)
  return JSON.parse(stdout) as ShellRead[]
}

/** A `node:http` listener over a Netlify Functions v2 handler `mod.default(request, context)`, writing each body chunk as it comes. */
export const NETLIFY_LISTENER = `async (req, res) => {
  const response = await mod.default(new Request("http://" + req.headers.host + req.url, { headers: req.headers }), {});
  res.writeHead(response.status, Object.fromEntries(response.headers));
  for await (const chunk of response.body ?? []) res.write(chunk);
  res.end();
}`

/** The shell bytes come as the first chunk the client reads, with no hole in it; the visitor's holes follow in the same answer, which no cache may keep. */
export function expectStreamedShell(shells: ShellTable, read: ShellRead, user: string, islands = true): void {
  const shell = shells["/product"]!
  expect(read.status).toBe(200)
  expect(read.headers["cache-control"]).toBe("private, no-store")
  for (const name of ["cdn-cache-control", "vercel-cdn-cache-control", "netlify-cdn-cache-control"])
    expect(read.headers[name]).toBeUndefined()
  expect(read.first.length).toBeGreaterThan(0)
  // The server island renders at once, so its template may share the first read with the shell; the deferred hole waits 300 ms.
  expect(shell.html.startsWith(read.first) || read.first.startsWith(shell.html)).toBe(true)
  expect(read.first).not.toContain("Hello")
  expect(read.whole.startsWith(shell.html)).toBe(true)
  const rest = read.whole.slice(shell.html.length)
  expect(rest).toContain(`Hello ${user}`)
  if (islands)
    expect(rest).toMatch(new RegExp(`<template data-hamur-island="s0" name="User">[\\s\\S]*Signed in as ${user}`))
  expect(rest.endsWith("</body></html>")).toBe(true)
}

/**
 * Adds to the fixture at `root` two handlers of `#server` with no `authorize` of their own: `getSummary` calls `showDocument`, which
 * has one and is not in `#server`, and `getFetched` asks the route `/api/document`, which has one, through `/api/outer`.
 */
export async function addCheckedHandler(root: string): Promise<void> {
  const server = join(root, "server")
  const index = join(server, "index.ts")
  const door = await readFile(index, "utf8")
  await Promise.all([
    Bun.write(
      join(server, "policies/schema.cedarschema"),
      "entity User;\nentity Document;\naction view appliesTo { principal: [User], resource: [Document] };\n",
    ),
    Bun.write(join(server, "policies/documents.cedar"), "permit (principal, action, resource);\n"),
    Bun.write(
      join(server, "policies/entities.ts"),
      `import { defineEntities } from "hamur/server"

export default defineEntities({
  principal: () => ({ type: "User", id: "ada" }),
  sources: { Document: async (ids) => ids.map((id) => ({ id, attrs: {} })) },
})
`,
    ),
    Bun.write(
      join(server, "documents.ts"),
      `import { $fetch, defineHandler } from "hamur/server"

export const showDocument = defineHandler({
  method: "GET",
  authorize: { action: "view", resource: () => ({ type: "Document", id: "1" }) },
  handler: () => "A guarded document",
})

export const getSummary = defineHandler({ method: "GET", handler: () => showDocument().catch(() => "No document") })

export const apiDocument = defineHandler({
  route: "/api/document",
  method: "GET",
  authorize: { action: "view", resource: () => ({ type: "Document", id: "1" }) },
  handler: () => ({ text: "A guarded document" }),
})

export const apiOuter = defineHandler({
  route: "/api/outer",
  method: "GET",
  handler: async () => ({ outer: await $fetch<{ text: string }>("/api/document") }),
})

export const getFetched = defineHandler({
  method: "GET",
  handler: async () => (await $fetch<{ outer: { text: string } }>("/api/outer")).outer.text,
})
`,
    ),
    Bun.write(index, `${door}export { apiDocument, apiOuter, getFetched, getSummary } from "./documents.ts"\n`),
  ])
}

/** What the build says of the page at `path`, whose stored part has the answer of a handler with `authorize`. */
export const refusedCheck = (path: string): RegExp =>
  new RegExp(`${path} cannot be prerendered: it calls .+, which has authorize, and a stored answer is not checked`)

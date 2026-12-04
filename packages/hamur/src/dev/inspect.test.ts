import { expect, test } from "bun:test"
import { createInspectStore, inspectKey, type InspectEntry, type InspectStore } from "../build/transform-chain.ts"
import { diffLines, inspectName, inspectResponse, INSPECT_OFF } from "./inspect.ts"

const root = "/app"
const entry = (
  id: string,
  target: "client" | "server",
  input: string,
  steps: Array<[string, string]>,
): InspectEntry => ({
  id,
  target,
  loader: "ts",
  input,
  steps: steps.map(([name, code]) => ({ name, loader: "ts", code, ms: 1.25 })),
})

function recorded(): InspectStore {
  const store = createInspectStore()
  for (const item of [
    entry("/app/app/pages/a.vue", "client", "const a = 1;\nconst b = 2;", [
      ["prefix", 'import { x } from "y";\nconst a = 1;\nconst b = 2;'],
      ["upper", 'import { x } from "y";\nconst a = 1;\nconst b = 3;'],
    ]),
    entry("/app/app/pages/a.vue", "server", "server text", []),
    entry("/app/app/pages/<b>.ts", "client", "<script>alert(1)</script>", [
      ['evil"name', "<img src=x onerror=alert(1)>"],
    ]),
    entry("/elsewhere/c.ts", "client", "c", []),
  ])
    store.set(inspectKey(item.target, item.id), item)
  return store
}

const get = (store: InspectStore | undefined, query: string) =>
  inspectResponse(store, new Request(`http://localhost/_hamur/inspect${query}`), root)

test("the diff marks added, removed and unchanged lines and handles empty sides", () => {
  expect(diffLines("a\nb\nc", "a\nx\nc")).toEqual([
    { kind: "same", text: "a" },
    { kind: "del", text: "b" },
    { kind: "add", text: "x" },
    { kind: "same", text: "c" },
  ])
  expect(diffLines("a", "a\nb")).toEqual([
    { kind: "same", text: "a" },
    { kind: "add", text: "b" },
  ])
  expect(diffLines("a\nb", "b\nc")).toEqual([
    { kind: "del", text: "a" },
    { kind: "same", text: "b" },
    { kind: "add", text: "c" },
  ])
  expect(diffLines("same", "same")).toEqual([{ kind: "same", text: "same" }])
  expect(diffLines("", "x").filter((line) => line.kind !== "same")).toEqual([
    { kind: "del", text: "" },
    { kind: "add", text: "x" },
  ])
})

test("a middle too large for the walk is a plain replacement between the common head and tail", () => {
  const before = ["head", ...Array.from({ length: 2500 }, (_, index) => `old ${index}`), "tail"].join("\n")
  const after = ["head", ...Array.from({ length: 2500 }, (_, index) => `new ${index}`), "tail"].join("\n")
  const lines = diffLines(before, after)
  expect(lines[0]).toEqual({ kind: "same", text: "head" })
  expect(lines.at(-1)).toEqual({ kind: "same", text: "tail" })
  expect(lines.filter((line) => line.kind === "del")).toHaveLength(2500)
  expect(lines.filter((line) => line.kind === "add")).toHaveLength(2500)
})

test("a module is named by its path below the root, else by its id", () => {
  expect(inspectName("/app/app/pages/a.vue", root)).toBe("app/pages/a.vue")
  expect(inspectName("/elsewhere/c.ts", root)).toBe("/elsewhere/c.ts")
  expect(inspectName("hamur-virtual:#hamur/x", root)).toBe("hamur-virtual:#hamur/x")
})

test("without a store the route answers 404 with the instruction", async () => {
  const response = get(undefined, "")
  expect(response.status).toBe(404)
  expect(await response.text()).toBe(INSPECT_OFF)
  expect(get(undefined, "?file=app/pages/a.vue").status).toBe(404)
})

test("the list holds the modules of one target, filtered by the query, as HTML with no script", async () => {
  const response = get(recorded(), "")
  expect(response.status).toBe(200)
  expect(response.headers.get("content-type")).toBe("text/html; charset=utf-8")
  expect(response.headers.get("content-security-policy")).toContain("default-src 'none'")
  const html = await response.text()
  expect(html).toContain("app/pages/a.vue")
  expect(html).toContain("/elsewhere/c.ts")
  expect(html).not.toContain("<script")
  const server = await get(recorded(), "?target=server").text()
  expect(server).toContain("app/pages/a.vue")
  expect(server).not.toContain("/elsewhere/c.ts")
  const filtered = await get(recorded(), "?q=ELSE").text()
  expect(filtered).toContain("/elsewhere/c.ts")
  expect(filtered).not.toContain(">app/pages/a.vue<")
})

test("a file shows each step in order with its loader and time and a diff against the step before", async () => {
  const response = get(recorded(), "?file=app/pages/a.vue&target=client")
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html.indexOf("prefix")).toBeLessThan(html.indexOf("upper"))
  expect(html).toContain("1.3 ms")
  expect(html).toContain('<span class="add">+ import { x } from &quot;y&quot;;</span>')
  expect(html).toContain('<span class="del">- const b = 2;</span>')
  expect(html).toContain('<span class="add">+ const b = 3;</span>')
  expect(html).toContain('id="step-1"')
})

test("every recorded text, name and query value is escaped", async () => {
  const html = await get(recorded(), '?file=app/pages/<b>.ts&target=client&q="><svg onload=alert(1)>').text()
  expect(html).not.toContain("<img")
  expect(html).not.toContain("<svg")
  expect(html).not.toContain("<b>.ts")
  expect(html).toContain("&lt;img src=x onerror=alert(1)&gt;")
  expect(html).toContain("evil&quot;name")
  expect(html).toContain("&lt;b&gt;.ts")
})

test("an unrecorded file is 404 whether or not it is on disk, a bad target is 400, and the file is only a key", async () => {
  const store = recorded()
  for (const file of ["app/pages/missing.vue", "/etc/passwd", "../../etc/passwd", "app/pages/a.vue\0"]) {
    const response = get(store, `?file=${encodeURIComponent(file)}`)
    expect(response.status).toBe(404)
    expect(response.headers.get("content-type")).toBe("text/plain; charset=utf-8")
  }
  expect(get(store, "?file=app/pages/a.vue&target=server").status).toBe(200)
  expect(get(store, "?file=elsewhere/c.ts&target=server").status).toBe(404)
  const bad = get(store, "?target=worker")
  expect(bad.status).toBe(400)
  expect(await bad.text()).toBe('target must be "client" or "server" (got "worker")')
})

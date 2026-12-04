import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { parseEditions, watch } from "./check-graphql-spec.ts"

let root = ""

function writeSpec(spec: string, http: string) {
  writeFileSync(
    join(root, "packages/hamur/src/server/graphql/spec.ts"),
    `export const GRAPHQL_SPEC_EDITION = "${spec}";\n\nexport const GRAPHQL_OVER_HTTP_EDITION = "${http}";\n`,
  )
}

beforeAll(() => {
  root = mkdtempSync(join(tmpdir(), "hamur-graphql-spec-"))
  mkdirSync(join(root, "packages/hamur/src/server/graphql"), { recursive: true })
})

afterAll(() => rmSync(root, { recursive: true, force: true }))

const index = (...editions: string[]) =>
  '<a href="./draft">draft</a>' + editions.map((name) => '<a href="./' + name + '">' + name + "</a>").join("")

interface Fake {
  fetch: typeof fetch
  posted: { title: string; labels: string[] }[]
}

function fake(spec: string[], http: string[], open: string[] = []): Fake {
  const posted: Fake["posted"] = []
  const handler = async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input)
    if (url === "https://spec.graphql.org/") return new Response(index(...spec))
    if (url === "https://http-spec.graphql.org/") return new Response(index(...http))
    if (url.includes("/issues?")) return Response.json(open.map((title) => ({ title })))
    if (url.endsWith("/issues") && init?.method === "POST") {
      posted.push(JSON.parse(String(init.body)))
      return Response.json({})
    }
    return new Response("unexpected " + url, { status: 500 })
  }
  return { fetch: handler as typeof fetch, posted }
}

const options = (f: Fake, extra: object = {}) => ({
  root,
  repo: "o/r",
  token: "t",
  fetch: f.fetch,
  log: () => {},
  ...extra,
})

test("the newest edition is the latest year and month", () => {
  expect(parseEditions(index("June2018", "September2026", "October2021", "September2025"))[0]).toBe("September2026")
})

test("an index without edition links fails with a clear message", () => {
  expect(() => parseEditions("<html></html>")).toThrow(/markup changed/)
})

test("a new spec edition opens one issue and nothing else", async () => {
  writeSpec("September2025", "September2026")
  const f = fake(["September2026", "September2025"], ["September2026"])
  const opened = await watch(options(f))
  expect(f.posted.map((issue) => issue.title)).toEqual(["GraphQL spec September2026 published"])
  expect(f.posted.every((issue) => issue.labels.join() === "type: feature")).toBe(true)
  expect(opened).toHaveLength(1)
})

test("a new GraphQL over HTTP edition opens one issue and nothing else", async () => {
  writeSpec("September2026", "September2026")
  const f = fake(["September2026"], ["October2027", "September2026"])
  await watch(options(f))
  expect(f.posted.map((issue) => issue.title)).toEqual(["GraphQL over HTTP October2027 published"])
})

test("both editions new open two issues", async () => {
  writeSpec("September2025", "September2025")
  const f = fake(["September2026", "September2025"], ["September2026", "September2025"])
  await watch(options(f))
  expect(f.posted.map((issue) => issue.title)).toEqual([
    "GraphQL spec September2026 published",
    "GraphQL over HTTP September2026 published",
  ])
})

test("matching editions open nothing", async () => {
  writeSpec("September2026", "September2026")
  const f = fake(["September2026", "September2025"], ["September2026"])
  expect(await watch(options(f))).toEqual([])
  expect(f.posted).toEqual([])
})

test("an open issue with the same title is skipped", async () => {
  writeSpec("September2025", "September2026")
  const f = fake(["September2026", "September2025"], ["September2026"], ["GraphQL spec September2026 published"])
  expect(await watch(options(f))).toEqual([])
  expect(f.posted).toEqual([])
})

test("--dry-run prints the issue and opens nothing", async () => {
  writeSpec("September2026", "September2025")
  const f = fake(["September2026"], ["September2026"])
  const lines: string[] = []
  await watch(options(f, { dryRun: true, token: undefined, log: (line: string) => lines.push(line) }))
  expect(lines.join("\n")).toContain("GraphQL over HTTP September2026 published")
  expect(lines.join("\n")).toContain("GRAPHQL_OVER_HTTP_EDITION")
  expect(f.posted).toEqual([])
})

test("a failed request throws with the URL", async () => {
  writeSpec("September2026", "September2026")
  const failing = (async () => new Response("", { status: 503 })) as unknown as typeof fetch
  await expect(watch({ root, repo: "o/r", fetch: failing, log: () => {} })).rejects.toThrow(
    "https://spec.graphql.org/ answered 503",
  )
})

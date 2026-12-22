import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture, type FixtureOptions } from "../../../tests/utils/app.ts"
import content from "./index.ts"

const basicAuth = { username: "admin", password: "a-literal-password" }
const authorization = `Basic ${btoa("admin:a-literal-password")}`
const SECRET = "The first post."

const open = (routeRules: Record<string, unknown>, options: FixtureOptions & { content?: object } = {}) =>
  buildFixture("content-basic", {
    ...options,
    config: {
      site: { url: "https://example.com" },
      use: [
        content({
          search: { collections: ["blog", "docs"] },
          api: { rest: true, graphql: true },
          raw: true,
          llms: { title: "T", sections: [{ title: "Blog", collection: "blog" }] },
          ...options.content,
        }),
      ],
      routeRules,
    } as never,
  })

async function publicText(fixture: Fixture): Promise<string> {
  const dir = join(fixture.root, ".output/public")
  const files = (await readdir(dir, { recursive: true })).filter((name) => /\.(?:js|json|md|txt)$/.test(name))
  return (await Promise.all(files.map((name) => Bun.file(join(dir, name)).text()))).join("\n")
}

const ask = (fixture: Fixture, query: object, headers: Record<string, string> = {}) =>
  fixture.fetch("/_hamur/content/query", {
    method: "POST",
    headers: { "content-type": "application/json", ...headers },
    body: JSON.stringify({ collection: "blog", query }),
  })

describe("a document has the access of its page", () => {
  let fixture: Fixture
  beforeAll(async () => {
    fixture = await open({
      "/blog/hello": { basicAuth },
      "/blog/hello.md": { basicAuth },
      "/blog/world": { ipRestriction: { deny: ["192.0.2.0/24"] } },
    })
  }, 60_000)
  afterAll(() => fixture.close())

  test("the query endpoint", async () => {
    for (const query of [
      {},
      { where: [{ join: "AND", field: "title", operator: "LIKE", value: "Hel%" }] },
      { select: ["title"] },
    ]) {
      const answer = await ask(fixture, query)
      expect([answer.status, answer.headers.get("cache-control")]).toEqual([200, "private, no-store"])
      expect(await answer.text()).toBe("[]")
    }
    expect(await (await ask(fixture, { count: true })).json()).toBe(0)
    const answer = await ask(fixture, {}, { authorization })
    expect([answer.status, answer.headers.get("cache-control")]).toEqual([200, "private, no-store"])
    expect((await answer.json()).map(({ path }: { path: string }) => path)).toEqual(["/blog/hello"])
  })

  test("a query for one page is refused as the page is", async () => {
    const query = (path: string) => ({ where: [{ join: "AND", field: "path", operator: "=", value: path }], limit: 1 })
    const refused = await ask(fixture, query("/blog/hello"))
    expect([refused.status, refused.headers.get("www-authenticate")?.startsWith("Basic")]).toEqual([401, true])
    expect((await ask(fixture, query("/blog/world"))).status).toBe(403)
    expect(await (await ask(fixture, query("/blog/hello"), { authorization })).json()).toHaveLength(1)
  })

  test("REST and GraphQL", async () => {
    expect(await (await fixture.fetch("/api/_content/blog")).json()).toEqual([])
    const rest = await fixture.fetch("/api/_content/blog", { headers: { authorization } })
    expect([(await rest.json()).length, rest.headers.get("cache-control")]).toEqual([1, "private, no-store"])
    const one = (path: string, headers: Record<string, string> = {}) =>
      fixture.fetch(`/api/_content/blog?where[path]=${path}`, { headers })
    expect([(await one("/blog/hello")).status, (await one("/blog/world")).status]).toEqual([401, 403])
    expect(await (await one("/blog/hello", { authorization })).json()).toHaveLength(1)
    const graphql = async (headers: Record<string, string>) => {
      const answer = await fixture.fetch("/api/graphql", {
        method: "POST",
        headers: { "content-type": "application/json", ...headers },
        body: JSON.stringify({ query: '{ blog { path } blogItem(path: "/blog/hello") { title } }' }),
      })
      return (await answer.json()).data
    }
    expect(await graphql({})).toEqual({ blog: [], blogItem: null })
    expect(await graphql({ authorization })).toEqual({ blog: [{ path: "/blog/hello" }], blogItem: { title: "Hello" } })
  })

  test("files written at build leave it out, and its Markdown copy asks for the password", async () => {
    const text = (await publicText(fixture)).replaceAll(
      await Bun.file(join(fixture.root, "content/blog/1.hello.md")).text(),
      "",
    )
    for (const secret of [SECRET, "The second post.", "/blog/hello", "/blog/world"]) expect(text).not.toContain(secret)
    expect((await fixture.fetch("/blog/hello.md")).status).toBe(401)
    expect(await (await fixture.fetch("/blog/hello.md", { headers: { authorization } })).text()).toContain(SECRET)
  })

  test("a collection without a rule, a data collection and the server's own queries are as before", async () => {
    const answer = await fixture.fetch("/api/_content/docs")
    expect([(await answer.json()).length > 0, answer.headers.get("cache-control")]).toEqual([true, null])
    expect((await (await fixture.fetch("/api/_content/tables")).json()).length).toBeGreaterThan(0)
    expect(await fixture.json<unknown[]>("/api/query/blog")).toHaveLength(2)
  })
})

test("a collection with a protected page has no chunk in the browser; the endpoint answers", async () => {
  const fixture = await open({ "/blog/hello": { basicAuth } }, { content: { clientQuery: "local" } })
  try {
    expect(await publicText(fixture)).not.toContain(SECRET)
    expect(await (await ask(fixture, { count: true })).json()).toBe(1)
  } finally {
    await fixture.close()
  }
}, 60_000)

test("under one rule for the whole site the files hold every document, except where the platform serves them itself", async () => {
  for (const [preset, held] of [
    ["node", true],
    ["vercel", false],
    ["aws-amplify", false],
  ] as const) {
    const fixture = await open({ "/**": { basicAuth } }, { preset, buildRefused: preset === "aws-amplify" })
    try {
      expect([preset, (await publicText(fixture)).includes(SECRET)]).toEqual([preset, held])
    } finally {
      await fixture.close()
    }
  }
}, 60_000)

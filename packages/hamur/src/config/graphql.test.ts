import { afterEach, expect, test } from "bun:test"
import { mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { resolveGraphQL } from "./graphql.ts"
import { loadConfig } from "./load.ts"

const build = { dev: false, maxBodySize: 1048576 }
const dirs: string[] = []

afterEach(async () => {
  await Promise.all(dirs.splice(0).map((d) => rm(d, { recursive: true, force: true })))
})

async function root(): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-graphql-config-"))
  dirs.push(dir)
  await writeFile(join(dir, "package.json"), JSON.stringify({ dependencies: { "@hamur/adapter-react": "1" } }))
  return dir
}

test("server.graphql is false by default and when absent", async () => {
  expect((await loadConfig({ rootDir: await root() })).server.graphql).toBe(false)
  expect(resolveGraphQL(false, build)).toBe(false)
  expect(resolveGraphQL(undefined, build)).toBe(false)
})

test("true fills every default; dev flips introspection, suggestions and maskErrors", async () => {
  expect(resolveGraphQL(true, build)).toEqual({
    path: "/api/graphql",
    documents: "any",
    introspection: false,
    suggestions: false,
    maskErrors: true,
    limits: { depth: 12, cost: 2000, aliases: 30, tokens: 5000, documentBytes: 65536, listSize: 10 },
    cost: {},
    cache: { documents: 1000 },
    heartbeat: 15000,
  })
  const dev = resolveGraphQL(
    { limits: { depth: false, cost: 50 }, cost: { "Query.search": 5, Post: 0 }, documents: "trusted" },
    { ...build, dev: true },
  )
  expect(dev).toMatchObject({
    introspection: true,
    suggestions: true,
    maskErrors: false,
    documents: "trusted",
    limits: { depth: false, cost: 50, aliases: 30 },
    cost: { "Query.search": 5, Post: 0 },
  })
  expect(resolveGraphQL({ introspection: true, maskErrors: false }, build)).toMatchObject({
    introspection: true,
    maskErrors: false,
  })
})

test("loadConfig resolves server.graphql with the dev flag and the openapi path", async () => {
  const dir = await root()
  const config = await loadConfig({ rootDir: dir, dev: true, overrides: { server: { graphql: true } } })
  expect(config.server.graphql).toMatchObject({ path: "/api/graphql", introspection: true })
  await expect(
    loadConfig({ rootDir: dir, overrides: { server: { openapi: { path: "/api/graphql" }, graphql: true } } }),
  ).rejects.toThrow("server.graphql.path and server.openapi.path")
  await expect(
    loadConfig({
      rootDir: dir,
      overrides: { server: { maxBodySize: 1000, graphql: { limits: { documentBytes: 2000 } } } },
    }),
  ).rejects.toThrow("above server.maxBodySize (1000)")
})

test("a bad value fails naming the key", () => {
  const load =
    (value: unknown, options = build) =>
    () =>
      resolveGraphQL(value, options)
  for (const path of ["graphql", "/api?x=1", "/api#top"]) {
    expect(load({ path })).toThrow('server.graphql.path must start with "/"')
  }
  expect(load({ path: "/docs.json" }, { ...build, openapiPath: "/docs.json" } as typeof build)).toThrow(
    "server.graphql.path and server.openapi.path",
  )
  for (const value of [0, -1, 1.5, "3", true])
    expect(load({ limits: { depth: value } })).toThrow(
      "server.graphql.limits.depth must be a positive integer or false",
    )
  expect(load({ limits: { listSize: false } })).toThrow("server.graphql.limits.listSize must be a positive integer")
  expect(load({ limits: { documentBytes: 2000 } }, { ...build, maxBodySize: 1000 })).toThrow(
    "above server.maxBodySize (1000)",
  )
  for (const key of ["", "a.b.c", "Query.", ".id", "1Type", "Query.search!"]) {
    expect(load({ cost: { [key]: 1 } })).toThrow("is not a schema coordinate")
  }
  expect(load({ cost: { "Query.search": -1 } })).toThrow("must be a number of 0 or more")
  expect(load({ documents: "some" })).toThrow('server.graphql.documents must be "any" or "trusted"')
  expect(load({ cache: { documents: -1 } })).toThrow("server.graphql.cache.documents")
  for (const heartbeat of [-5, 1.5, "15000", true, 2147483648, Infinity, NaN])
    expect(load({ heartbeat })).toThrow("server.graphql.heartbeat must be false or an integer from 0 to 2147483647")
  expect(resolveGraphQL({ heartbeat: false }, build)).toMatchObject({ heartbeat: false })
  expect(resolveGraphQL({ heartbeat: 0 }, build)).toMatchObject({ heartbeat: 0 })
  expect(resolveGraphQL({ heartbeat: 2147483647 }, build)).toMatchObject({ heartbeat: 2147483647 })
  expect(resolveGraphQL({ heartbeat: 20 }, build)).toMatchObject({ heartbeat: 20 })
  expect(load("yes")).toThrow("server.graphql must be true, false or an object")
})

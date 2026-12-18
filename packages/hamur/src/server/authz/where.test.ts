import { Database } from "bun:sqlite"
import { afterEach, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { parsePolicies } from "../../authz/parse.ts"
import { parseSchema } from "../../authz/schema.ts"
import { resolveSchema } from "../../authz/validate.ts"
import type { EntityRef } from "../../shared/authz.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { defineCachedFunction } from "../cache.ts"
import { sharedRequestContext, useEvent, type RequestStore } from "../context.ts"
import { createEvent } from "../event.ts"
import { sqlFragment, type SqlFragment } from "../sql-fragment.ts"
import { memoryDriver } from "../storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../storage/index.ts"
import { authorizedWhere } from "./authorized-where.ts"
import { defineEntities, setAuthz, type EntitySource } from "./define.ts"
import { createTableSource, type TableOptions } from "./table.ts"

const { schema } = resolveSchema([
  parseSchema(
    `entity User { name: String };
entity Workspace;
entity Folder in [Workspace];
entity Document in [Folder] {
  owner: User, title: String, size: Long, public: Bool, note?: String, at?: datetime, meta?: { a: Long },
  labels: Set<String>, editors: Set<User>
} tags String;
action view appliesTo { principal: [User], resource: [Document], context: { ip?: ipaddr } };`,
    "schema.cedarschema",
  ),
])

const join = (table: string) => ({ join: { table, key: "document_id", value: "value" } })
const OPTIONS: TableOptions = {
  table: "documents",
  attributes: {
    owner: { column: "owner_id", entity: "User" },
    title: "title",
    size: "size",
    public: { column: "is_public", boolean: true },
    note: "note",
    at: "at",
    meta: "meta",
    labels: join("labels"),
    editors: join("editors"),
  },
  parents: { folder_id: "Folder" },
}
const table = (options: Partial<TableOptions> = {}): EntitySource =>
  createTableSource({ ...OPTIONS, ...options }, () => {
    throw new Error("the condition is made without a query")
  })

const ADA: EntityRef = { type: "User", id: "ada" }

async function where(
  text: string,
  {
    principal = ADA,
    Document = table(),
    ...options
  }: { principal?: EntityRef | null; Document?: EntitySource; alias?: string; context?: Record<string, unknown> } = {},
): Promise<SqlFragment> {
  const policies = parsePolicies(text, "docs.cedar").map((policy, at) => ({
    id: `p${at}`,
    source: `docs.cedar:${policy.loc.line}`,
    policy,
  }))
  const set = {
    entityTypes: schema.entityTypes,
    actions: { view: { type: "Action", id: "view", groups: [] } },
    contexts: { view: schema.actions.get('Action::"view"')!.appliesTo!.context },
    policies,
    index: { "view|User|Document": policies.map((_, at) => at) },
  }
  setAuthz({
    engine: () => import("./check.ts"),
    entities: async () => ({
      default: defineEntities({
        principal: () => principal,
        sources: {
          User: (ids) => ids.filter((id) => id !== "gone").map((id) => ({ id, attrs: { name: id } })),
          Folder: () => [],
          Document,
        },
      }),
    }),
    policies: async () => ({ default: set }),
    where: () => import("./where.ts"),
  })
  return authorizedWhere(createEvent(new Request("http://localhost/")), "view", "Document", options)
}

const failure = (run: Promise<unknown>) =>
  run.then(
    () => "",
    (error: Error) => (error instanceof DiagnosticError ? error.text : error.message),
  )

const when = (condition: string) => `permit (principal, action, resource) when { ${condition} };`
const ANY = "permit (principal, action, resource);"

afterEach(() => setAuthz(undefined))

test("no permit that can match, a null principal and one that does not exist are (1 = 0); a permit with no condition is (1 = 1)", async () => {
  const text = async (run: Promise<SqlFragment>) => (await run)[sqlFragment]("sqlite", 1)
  const none = { text: "(1 = 0)", values: [] }
  expect(await text(where(""))).toEqual(none)
  expect(await text(where(when(`principal == User::"eve"`)))).toEqual(none)
  expect(await text(where(ANY, { principal: null }))).toEqual(none)
  expect(await text(where(ANY, { principal: { type: "User", id: "gone" } }))).toEqual(none)
  expect(await text(where(ANY, { principal: { type: "Folder", id: "f" } }))).toEqual(none)
  expect(await text(where(`${ANY} forbid (principal, action, resource);`))).toEqual(none)
  expect(await text(where(ANY))).toEqual({ text: "(1 = 1)", values: [] })
  expect(await text(where(`${ANY} forbid (principal == User::"eve", action, resource);`))).toEqual({
    text: "(1 = 1)",
    values: [],
  })
})

test("each policy is a COALESCE, its values bound from the fragment's place", async () => {
  const fragment = await where(
    `${when("resource.owner == principal")} ${when("resource.public")}
     forbid (principal, action, resource) when { resource has note && resource.size > 10 };`,
    { alias: "d" },
  )
  const open = `(CASE CAST("d"."is_public" AS TEXT) COLLATE "C" WHEN 'true' THEN TRUE WHEN 'false' THEN FALSE WHEN '1' THEN TRUE WHEN '0' THEN FALSE END)`
  const size = `CAST("d"."size" AS TEXT) COLLATE "C"`
  const number = `CAST(CASE WHEN ${size} ~ '^(0|-?[1-9][0-9]{0,18})$' THEN ${size} END AS NUMERIC)`
  const long = `(CASE WHEN ${number} BETWEEN -9223372036854775808 AND 9223372036854775807 THEN ${number} END)`
  expect(fragment[sqlFragment]("postgres", 3)).toEqual({
    text:
      `((COALESCE((CAST("d"."owner_id" AS TEXT) COLLATE "C" = CAST($3 AS TEXT)), FALSE) OR COALESCE(${open}, FALSE))` +
      ` AND NOT (COALESCE((("d"."note" IS NOT NULL) AND (${long} > CAST($4 AS BIGINT))), FALSE))` +
      ` AND "d"."owner_id" IS NOT NULL AND ${open} IS NOT NULL AND ${long} IS NOT NULL)`,
    values: ["ada", 10n],
  })
  expect(fragment[sqlFragment]("mysql", 3).text).toContain(
    "(CAST(CONVERT(`d`.`owner_id` USING utf8mb4) AS BINARY) = CAST(CONVERT(? USING utf8mb4) AS BINARY))",
  )
  expect(fragment[sqlFragment]("sqlite", 3).text).toContain(`(CAST("d"."owner_id" AS TEXT) COLLATE BINARY = ?)`)
})

test("a function source and a policy outside the translation table are refused", async () => {
  expect(await failure(where(ANY, { Document: () => [] }))).toBe(
    'authorizedWhere("view", "Document") needs a tableEntities source for Document; a function source cannot become SQL',
  )
  const cases: Array<[string, string]> = [
    [`resource.labels.containsAll(["a"])`, "resource.labels.containsAll(…)"],
    [String.raw`resource.title like "x\0secret"`, `resource.title like "…"`],
    ["resource.size + 1 > 5", "resource.size + 1"],
    ["-resource.size < 5", "-resource.size"],
    [`resource.at < datetime("2026-01-01")`, "resource.at < datetime(…)"],
    ["resource.meta.a == 1", "resource.meta.a"],
    [`resource.hasTag("a")`, "resource.hasTag(…)"],
    [`resource.getTag("a") == "b"`, "resource.getTag(…)"],
    [`resource.owner.name == "x"`, "resource.owner.name"],
    [`resource.owner.name like "x*"`, "resource.owner.name"],
    ["resource.title == resource.note", "resource.title == resource.note"],
    [`["a"].containsAll([resource.title])`, "[…].containsAll(…)"],
    [`["a"].contains(resource.owner.name)`, "resource.owner.name"],
    ["principal in resource.owner", "principal in resource.owner"],
    [`(if resource.public then "a" else "b") == "a"`, `(…) == "a"`],
  ]
  const refused = (use: string) =>
    `authorizedWhere("view", "Document"): Cedar policy "p1" (docs.cedar:2) uses ${use}, which has no SQL form; list with canEach instead`
  for (const [condition, use] of cases) expect(await failure(where(`${ANY}\n${when(condition)}`))).toBe(refused(use))
})

test("an ancestor that only a closure table reaches is refused without one, as a forbid that misses it would let the row through", async () => {
  const text = `${ANY}\nforbid (principal, action, resource in Workspace::"w");`
  expect(await failure(where(text))).toBe(
    'authorizedWhere("view", "Document"): Cedar policy "p1" (docs.cedar:2) uses resource in Workspace::"w", which has no SQL form; list with canEach instead',
  )
  const ancestors = { table: "above", id: "document_id", type: "type", ancestor: "ancestor" }
  expect((await where(text, { Document: table({ ancestors }) }))[sqlFragment]("sqlite", 1).values).toEqual([
    "Workspace",
    "w",
  ])
  expect((await where(when(`resource in Folder::"f"`)))[sqlFragment]("sqlite", 1).values).toEqual(["f"])
})

test("a list of any length is one value on SQLite, and nests nothing", async () => {
  const many = (item: (at: number) => string) => `[${Array.from({ length: 1500 }, (_, at) => item(at)).join(", ")}]`
  for (const [list, value] of [
    [many((at) => `"t${at}"`), "resource.title"],
    [many((at) => `"t${at}"`), "resource.note"],
    [many(String), "resource.size"],
    [many((at) => `User::"u${at}"`), "resource.owner"],
    [many((at) => `Document::"d${at}"`), "resource"],
  ]) {
    const { text, values } = (await where(when(`${list}.contains(${value})`)))[sqlFragment]("sqlite", 1)
    expect([value, values.length]).toEqual([value, 1])
    expect(text.length).toBeLessThan(1000)
  }
})

test("a value that is not there makes a list of one, of many or of no fitting member err, negated too", async () => {
  const database = new Database(":memory:")
  database.run(
    "create table documents (id text, folder_id text, owner_id text, title text, size text, is_public int, note text)",
  )
  for (const [id, size, note] of [
    ["a", "1", "x"],
    ["b", "9007199254740993", "z"],
    ["c", "3", null],
  ])
    database.run("insert into documents values (?, 'f', 'ada', 't', ?, 1, ?)", [id!, size!, note!])
  const ids = async (condition: string) => {
    const { text, values } = (await where(when(condition)))[sqlFragment]("sqlite", 1)
    return database
      .query<{ id: string }, never[]>(`select id from documents where ${text} order by id`)
      .all(...(values as never[]))
      .map(({ id }) => id)
  }
  expect(await ids(`["x", "y"].contains(resource.note)`)).toEqual(["a"])
  expect(await ids(`!["x", "y"].contains(resource.note)`)).toEqual(["b"])
  expect(await ids(`!["x"].contains(resource.note)`)).toEqual(["b"])
  expect(await ids(`![1, true].contains(resource.note)`)).toEqual(["a", "b"])
  expect(await ids(`[1, 9007199254740993].contains(resource.size)`)).toEqual(["a", "b"])
  expect(await ids(`!([1, 9007199254740992].contains(resource.size))`)).toEqual(["b", "c"])
  expect(await ids(`[Document::"a", Document::"c", User::"b"].contains(resource)`)).toEqual(["a", "c"])
  expect(await ids(`[User::"b"].contains(resource)`)).toEqual([])
})

test("no cache stores an answer made with the condition, also when it selects nothing or fails", async () => {
  const context = sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!
  const base = "authorized-where-test"
  mountStorage(base, memoryDriver())
  const request = () => createEvent(new Request("http://localhost/"))
  const runTwice = async (key: string, check: () => unknown) => {
    let runs = 0
    const list = defineCachedFunction(
      async () => {
        await check()
        return ++runs
      },
      { maxAge: 60, base, getKey: () => key },
    )
    const call = () => context.run({ event: request() }, () => list())
    return [await call(), await call()]
  }
  try {
    expect(await runTwice("plain", () => {})).toEqual([1, 1])
    const cases = { rows: {}, nothing: { principal: null }, fails: { Document: () => [] } }
    for (const [name, options] of Object.entries(cases)) {
      expect(await failure(where(ANY, options))).toBe(
        name === "fails"
          ? 'authorizedWhere("view", "Document") needs a tableEntities source for Document; a function source cannot become SQL'
          : "",
      )
      const outside = request()
      for (const event of [useEvent, () => outside])
        expect(
          await runTwice(`${name} ${event.name}`, () => failure(authorizedWhere(event(), "view", "Document"))),
        ).toEqual([1, 2])
    }
  } finally {
    await unmountStorage(base)
  }
})

test("a branch the principal never takes is not translated", async () => {
  const text = when(`principal.name == "eve" && resource.labels.containsAll(["a"])`)
  expect((await where(text))[sqlFragment]("sqlite", 1).text).toBe("(1 = 0)")
})

test("a context, an alias, an identifier or a mapping that is wrong is refused", async () => {
  expect(await failure(where(ANY, { context: { ip: "10.0.0.1" } }))).toBe(
    'authorizedWhere got context = {"ip":"10.0.0.1"}; the schema declares { ip?: ipaddr } for action "view"',
  )
  expect(await failure(where(ANY, { alias: "d; --" }))).toBe(
    'authorizedWhere("view", "Document"): alias "d; --" is not an identifier',
  )
  expect(() => table({ table: 'a" b' })).toThrow(
    new DiagnosticError("HAMUR_E2308", 'tableEntities table "a\\" b" is not an identifier'),
  )
  const { title: _, ...attributes } = OPTIONS.attributes
  expect(await failure(where(when(`resource.title == "a"`), { Document: table({ attributes }) }))).toBe(
    'the tableEntities source for Document does not read attribute "title" as the schema declares it, String',
  )
})

test("a table source or a name that cannot become SQL has its code", async () => {
  const codeOf = (run: Promise<unknown>) =>
    run.then(
      () => "",
      (error: { code?: string }) => error.code ?? "",
    )
  expect(await codeOf(where(ANY, { Document: () => [] }))).toBe("HAMUR_E2310")
  expect(await codeOf(where(ANY, { alias: "d; --" }))).toBe("HAMUR_E2308")
  const { title: _, ...attributes } = OPTIONS.attributes
  expect(await codeOf(where(when(`resource.title == "a"`), { Document: table({ attributes }) }))).toBe("HAMUR_E2309")
  expect(await codeOf(where(`${ANY}\nforbid (principal, action, resource in Workspace::"w");`))).toBe("HAMUR_E1264")
})

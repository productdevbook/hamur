import { afterAll, afterEach, beforeAll, describe, expect, test } from "bun:test"
import { createSqlFragment, createTableSource } from "hamur/server/internal"
import type { PolicyEntry } from "../../../hamur/src/authz/evaluate.ts"
import { parseIp } from "../../../hamur/src/authz/extensions.ts"
import { parsePolicies } from "../../../hamur/src/authz/parse.ts"
import { parseSchema } from "../../../hamur/src/authz/schema.ts"
import { resolveSchema } from "../../../hamur/src/authz/validate.ts"
import { canEach } from "../../../hamur/src/server/authz/authorize.ts"
import { authorizedWhere as whereOf } from "../../../hamur/src/server/authz/authorized-where.ts"
import {
  defineEntities,
  getPrincipal,
  setAuthz,
  type EntitySource,
  type LinkSource,
  type TemplateLink,
} from "../../../hamur/src/server/authz/define.ts"
import { requestEntities } from "../../../hamur/src/server/authz/entities.ts"
import { createEvent, type HamurEvent } from "../../../hamur/src/server/event.ts"
import openBunSql from "../connectors/bun-sql.ts"
import openBunSqlite from "../connectors/bun-sqlite.ts"
import type { Connector } from "../runtime/connector.ts"
import { createDatabase } from "../runtime/database.ts"
import type { Database, Dialect, SqlFragment, SqlValue } from "../types.ts"

const TIMEOUT = 60_000
const ROWS = 2000

/** Typed with the `SqlFragment` of `@hamur/db`: in a copy of the repo the relative import has a symbol of its own. */
const authorizedWhere = whereOf as unknown as (
  event: HamurEvent,
  action: string,
  resourceType: string,
  options?: { context?: Record<string, unknown>; alias?: string },
) => Promise<SqlFragment>

const { schema, errors } = resolveSchema([
  parseSchema(
    `entity Role;
entity Workspace;
entity User in [Role] { level: Long, nick?: String };
entity Folder in [Folder, Workspace];
entity Document in [Folder] {
  owner: User, title: String, note?: String, size: Long, rank?: Long, public: Bool, locked?: Bool,
  editors: Set<User>, groups: Set<Role>, labels: Set<String>
};
action edit;
action view in [edit] appliesTo { principal: [User], resource: [Document], context: { ip: ipaddr } };`,
    "schema.cedarschema",
  ),
])
const context = schema.actions.get('Action::"view"')!.appliesTo!.context

const OWNERS = ["ada", "Ada", "ADA", "ada ", "eve", "ädä", "7"]
const TITLES = [
  ...["Report", "report", "REPORT", "report ", "100%", "100 percent", "a_b", "axb", "x*y", "xzy", "[z]", "z"],
  ...["wow!", "wow!%", "é", "É", "e", "", "back\\slash", "a?b", "two words", "Ünïcode 😀", "]["],
]
const LABELS = ["red", "Red", "RED", "blue"]
const FOLDERS: Record<string, string[]> = { f1: [], f2: ["f1"], f3: ["f2", "f1"], F1: [] }
const WORKSPACE: Record<string, string> = { f1: "w1", f2: "w1", f3: "w1", F1: "w2" }

/** Each is one policy set; a set that reads an optional attribute without `has` errs on the rows that lack it. */
const SETS = [
  `permit (principal, action == Action::"view", resource) when { resource.owner == principal };
   permit (principal, action, resource) when { resource.public };
   forbid (principal, action, resource) when { resource has locked && resource.locked } unless { principal in Role::"admin" };`,
  `permit (principal, action in Action::"edit", resource) when { resource.title == "Report" || resource.title == "é" };`,
  `permit (principal, action, resource) when { resource.title != "report" };
   forbid (principal, action, resource) when { resource.owner != User::"ada" && resource.size > 50 };`,
  `permit (principal, action, resource) when { resource.title like "100%" || resource.title like "a_b" };
   permit (principal, action, resource) when { resource.title like "x\\**" || resource.title like "*[z]" };
   permit (principal, action, resource) when { resource.title like "*!*" || resource.title like "r*t" };
   permit (principal, action, resource) when { resource.title like "back\\\\*" || resource.title like "a?b" || resource.title like "][" };`,
  `permit (principal, action, resource);
   forbid (principal, action, resource) when { resource.title like "*o*" };
   forbid (principal, action, resource) when { !(resource.title like "*") };`,
  `permit (principal, action, resource);
   forbid (principal, action, resource) when { resource.note == "x" || resource.public };`,
  `permit (principal, action, resource);
   forbid (principal, action, resource) when { !(resource.note == "x" && resource.size < 0) };`,
  `permit (principal, action, resource) when { resource.rank > 3 || resource.public };
   permit (principal, action, resource) unless { resource.locked && resource.public };`,
  `permit (principal, action, resource) when { if resource.locked then resource.public else resource.size > 60 };
   permit (principal, action, resource) when { !(if resource.public then resource.locked else resource.rank <= 2) };`,
  `permit (principal, action, resource) when { principal in resource.editors };
   permit (principal, action, resource) when { principal in resource.groups };
   forbid (principal, action, resource) when { resource.labels.contains("red") };`,
  `permit (principal, action, resource) when { resource.editors.contains(principal) || resource.labels.isEmpty() };
   permit (principal, action, resource) when { resource.labels.containsAny(["RED", "blue"]) && !resource.labels.contains("Red") };
   forbid (principal, action, resource) when { resource.editors.containsAny([User::"eve", User::"ädä"]) };`,
  `permit (principal, action, resource in Folder::"f1");
   forbid (principal, action, resource in Folder::"f3");
   permit (principal, action, resource is Document in Workspace::"w2") unless { resource in Folder::"f1" };`,
  `permit (principal, action, resource) when { resource.size >= principal.level && 90 >= resource.size };
   forbid (principal, action, resource) when { resource.public && principal.nick == "x" };`,
  `permit (principal, action, resource) when { principal has nick && resource.title == principal.nick };
   permit (principal, action, resource) when { context.ip.isInRange(ip("10.0.0.0/8")) && resource.size == 5 };
   permit (principal, action, resource) when { context.ip.isInRange(ip("11.0.0.0/8"), ip("10.1.0.0/16")) && resource.size == 6 };
   permit (principal, action, resource) when { context.ip.isInRange(ip("11.0.0.0/8"), ip("12.0.0.0/8")) };`,
  `permit (principal, action, resource == Document::"d7");
   permit (principal, action, resource) when { resource == Document::"d8" || resource == Document::"D9" };
   permit (principal == User::"eve", action, resource is Document);
   forbid (principal, action, resource == Document::"d10");`,
  `permit (principal, action, resource) when { ["Report", "é", "[z]"].contains(resource.title) || [5, 7].contains(resource.size) };
   permit (principal, action, resource) when { [User::"eve", principal].contains(resource.owner) && !([1, 2].contains(resource.rank)) };
   permit (principal, action, resource) when { [Document::"d7", Document::"d8"].contains(resource) };
   forbid (principal, action, resource) when { !(["x", "y"].contains(resource.note)) && [true].contains(resource.locked) };`,
  `permit (principal, action, resource);`,
  `forbid (principal, action, resource);`,
  `permit (principal, action, resource);
   forbid (principal, action, resource) when { principal.nick == "x" };`,
]

/** Every slot form, under both effects, beside a policy that needs no link. */
const TEMPLATES = `permit (principal, action, resource) when { resource.owner == principal };
   permit (principal == ?principal, action, resource == ?resource);
   permit (principal in ?principal, action == Action::"view", resource in ?resource) when { resource.size > 50 };
   permit (principal == ?principal, action in Action::"edit", resource) when { resource.labels.contains("red") };
   forbid (principal, action, resource == ?resource) when { resource.public };
   forbid (principal is User in ?principal, action, resource is Document in ?resource) when { resource.note == "x" };`
const entity = (type: string) => (id: string) => ({ type, id })
const user = entity("User")
const role = entity("Role")
const folder = entity("Folder")
const doc = entity("Document")
const LINKS: TemplateLink[] = [
  ...Array.from({ length: 400 }, (_, at) => ({
    template: "p1",
    principal: user(["ada", "Ada", "eve", "7"][at % 4]!),
    resource: doc(`d${at * 3}`),
  })),
  { template: "p1", principal: user("eve"), resource: doc("D4") },
  { template: "p1", principal: user("eve"), resource: folder("f1") },
  { template: "p2", principal: role("staff"), resource: folder("f1") },
  { template: "p2", principal: role("admin"), resource: entity("Workspace")("w2") },
  { template: "p2", principal: user("7"), resource: doc("d8") },
  { template: "p3", principal: user("Ada") },
  ...Array.from({ length: 40 }, (_, at) => ({ template: "p4", resource: doc(`d${at * 7}`) })),
  { template: "p5", principal: role("staff"), resource: folder("f3") },
]
/** As an app writes it: the links of one resource for a check, all of them for a list. */
const links: LinkSource = async ({ resource }) =>
  LINKS.filter((link) => !resource || link.resource?.type !== "Document" || link.resource.id === resource.id)

const request = (principal: string) =>
  createEvent(new Request(`http://localhost/?user=${encodeURIComponent(principal)}`))

const policiesOf = (text: string) =>
  parsePolicies(text, "test.cedar").map((policy, at) => ({ id: `p${at}`, source: `test.cedar:${at}`, policy }))

function app(text: string, Document: EntitySource, linked?: LinkSource) {
  const policies = policiesOf(text)
  const set = {
    entityTypes: schema.entityTypes,
    actions: { view: { type: "Action", id: "view", groups: [{ type: "Action", id: "edit" }] } },
    contexts: { view: context },
    policies,
    index: { "view|User|Document": policies.flatMap(({ policy }, at) => (policy.template ? [] : [at])) },
  }
  setAuthz({
    engine: () => import("../../../hamur/src/server/authz/check.ts"),
    entities: async () => ({
      default: defineEntities({
        principal: (event) => ({ type: "User", id: event.url.searchParams.get("user")! }),
        sources: {
          User: (ids) =>
            ids.map((id) => ({
              id,
              attrs: { level: 20, ...(id === "Ada" ? { nick: "report" } : {}) },
              parents: [
                { type: "Role", id: id === "eve" ? "admin" : "staff" },
                ...(id === "7" ? [{ type: "Role", id: "Staff" }] : []),
              ],
            })),
          Folder: (ids) =>
            ids.map((id) => ({
              id,
              attrs: {},
              parents: [
                ...(FOLDERS[id] ?? []).slice(0, 1).map((parent) => ({ type: "Folder", id: parent })),
                { type: "Workspace", id: WORKSPACE[id]! },
              ],
            })),
          Document,
        },
        links: linked,
      }),
    }),
    policies: async () => ({ default: set }),
    where: () => import("../../../hamur/src/server/authz/where.ts"),
  })
  return policies
}

/** The decisions of `canEach`: the engine on each entity the source loads. */
async function allowed(event: HamurEvent, ids: string[], policies: PolicyEntry[]): Promise<string[]> {
  const principal = (await getPrincipal(event))!
  const entities = await requestEntities(event)
  const facts = new Map([["ip", parseIp("10.1.2.3")]])
  const results = await Promise.all(
    ids.map((id) =>
      entities.evaluate(
        { principal, action: { type: "Action", id: "view" }, resource: { type: "Document", id }, context: facts },
        policies,
      ),
    ),
  )
  return ids.filter((_, at) => results[at]!.decision === "allow")
}

/** A repeatable sequence of numbers below `limit`. */
function random(seed: number) {
  let state = seed
  return (limit: number) => {
    state = (Math.imul(state, 1103515245) + 12345) >>> 0
    return (state >>> 8) % limit
  }
}

async function insert(db: Database, table: string, rows: SqlValue[][]): Promise<void> {
  for (let at = 0; at < rows.length; at += 50) {
    const part = rows.slice(at, at + 50)
    await db.run`${createSqlFragment((dialect, first) => {
      const values: SqlValue[] = []
      const bind = (value: SqlValue) => {
        values.push(value)
        return dialect === "postgres" ? `$${first + values.length - 1}` : "?"
      }
      return {
        text: `insert into ${table} values ${part.map((row) => `(${row.map(bind).join(", ")})`).join(", ")}`,
        values: values as never,
      }
    })}`
  }
}

afterEach(() => setAuthz(undefined))

function suite(label: string, dialect: Dialect, open: () => Connector | Promise<Connector>, skip?: string) {
  describe.skipIf(skip !== undefined)(`tableEntities on ${label}${skip ? ` (skipped: ${skip})` : ""}`, () => {
    const flag = dialect === "postgres" ? "boolean" : "integer"
    const TABLES = ["hamur_te_docs", "hamur_te_editors", "hamur_te_groups", "hamur_te_labels", "hamur_te_above"]
    let db: Database
    let Document: EntitySource
    let ids: string[]
    let statements = 0

    beforeAll(async () => {
      db = createDatabase("default", dialect, open)
      for (const table of [...TABLES, "hamur_te_keys", "hamur_te_forms"]) await db.exec(`drop table if exists ${table}`)
      await db.exec(
        `create table hamur_te_docs (id varchar(32) primary key, owner_id varchar(32) not null, title varchar(64) not null, note varchar(32), size integer not null, score integer, is_public ${flag} not null, locked ${flag}, folder_id varchar(32))`,
      )
      for (const table of TABLES.slice(1, 4))
        await db.exec(`create table ${table} (document_id varchar(32) not null, value varchar(32))`)
      await db.exec(
        "create table hamur_te_above (document_id varchar(32) not null, kind varchar(32) not null, above varchar(32) not null)",
      )
      const next = random(2013)
      const pick = <T>(list: readonly T[]) => list[next(list.length)]!
      const docs: SqlValue[][] = []
      const joins: SqlValue[][][] = [[], [], []]
      const above: SqlValue[][] = []
      for (let at = 0; at < ROWS; at++) {
        const id = `d${at}`
        const folder = pick([null, ...Object.keys(FOLDERS)])
        docs.push([
          id,
          pick(OWNERS),
          pick(TITLES),
          pick([null, "x", "X", "y"]),
          next(100),
          pick([null, 1, 2, 3, 4, 5]),
          next(2) === 0,
          pick([null, true, false]),
          folder,
        ])
        for (const [join, list] of [OWNERS, ["admin", "staff", "Staff"], LABELS].entries())
          for (const value of list) if (next(8) === 0) joins[join]!.push([id, value])
        above.push([id, "Document", id])
        if (folder !== null)
          above.push(...[folder, ...FOLDERS[folder]!].map((value) => [id, "Folder", value]), [
            id,
            "Workspace",
            WORKSPACE[folder]!,
          ])
      }
      await insert(db, "hamur_te_docs", docs)
      for (const [at, table] of TABLES.slice(1, 4).entries()) await insert(db, table, joins[at]!)
      await insert(db, "hamur_te_above", above)
      ids = docs.map(([id]) => id as string).sort()
      const join = (table: string) => ({ join: { table, key: "document_id", value: "value" } })
      Document = createTableSource(
        {
          table: "hamur_te_docs",
          attributes: {
            owner: { column: "owner_id", entity: "User" },
            title: "title",
            note: "note",
            size: "size",
            rank: "score",
            public: { column: "is_public", boolean: true },
            locked: { column: "locked", boolean: true },
            editors: { ...join("hamur_te_editors"), entity: "User" },
            groups: join("hamur_te_groups"),
            labels: join("hamur_te_labels"),
          },
          parents: { folder_id: "Folder" },
          ancestors: { table: "hamur_te_above", id: "document_id", type: "kind", ancestor: "above" },
        },
        () => ({
          dialect,
          sql(strings, ...values) {
            statements++
            return db.sql(strings, ...values)
          },
        }),
      )
    }, TIMEOUT)

    afterAll(async () => {
      for (const table of [...TABLES, "hamur_te_keys", "hamur_te_forms"])
        await db.exec(`drop table if exists ${table}`).catch(() => {})
      await db.close()
    })

    test(
      "authorizedWhere selects exactly the rows canEach allows",
      async () => {
        expect(errors).toEqual([])
        let selected = 0
        for (const principal of ["ada", "Ada", "eve", "7"]) {
          for (const text of SETS) {
            const policies = app(text, Document)
            const event = request(principal)
            const where = await authorizedWhere(event, "view", "Document", {
              context: { ip: { __extn: { fn: "ip", arg: "10.1.2.3" } } },
              alias: "d",
            })
            const rows = await db.sql<{
              id: string
            }>`select d.id from hamur_te_docs d where ${where} and d.size >= ${0}`
            const found = rows.map((row) => row.id).sort()
            expect({ principal, text, found }).toEqual({ principal, text, found: await allowed(event, ids, policies) })
            selected += found.length
          }
        }
        expect(selected).toBeGreaterThan(ROWS)
      },
      2 * TIMEOUT,
    )

    test(
      "with template links too, authorizedWhere selects exactly the rows canEach allows",
      async () => {
        const context = { ip: { __extn: { fn: "ip", arg: "10.1.2.3" } } }
        let selected = 0
        for (const principal of ["ada", "Ada", "eve", "7", "ädä"]) {
          app(TEMPLATES, Document, links)
          const where = await authorizedWhere(request(principal), "view", "Document", { context, alias: "d" })
          const rows = await db.sql<{ id: string }>`select d.id from hamur_te_docs d where ${where}`
          const answers = await canEach(request(principal), "view", ids.map(doc), { context })
          const expected = ids.filter((_, at) => answers[at])
          expect({ principal, found: rows.map((row) => row.id).sort() }).toEqual({ principal, found: expected })
          app(TEMPLATES, Document)
          const unlinked = await canEach(request(principal), "view", ids.map(doc), { context })
          expect(expected).not.toEqual(ids.filter((_, at) => unlinked[at]))
          selected += expected.length
        }
        expect(selected).toBeGreaterThan(500)
      },
      2 * TIMEOUT,
    )

    test(
      "a source reads 500 ids per statement, and one statement more per join table",
      async () => {
        const policies = app(`permit (principal, action, resource);`, Document)
        await allowed(request("ada"), ["d1"], policies)
        statements = 0
        expect(await allowed(request("ada"), ids.slice(0, 501), policies)).toHaveLength(501)
        expect(statements).toBe(2 * 5)
      },
      TIMEOUT,
    )

    test(
      "a Long and a Bool are the same stored texts to the loader and to the condition; a row with another text is never selected",
      async () => {
        await db.exec(
          "create table hamur_te_forms (id varchar(32) primary key, size varchar(32) not null, flag varchar(32) not null)",
        )
        const sizes = ["100", "16", "-5", "0", "9223372036854775807", "-9223372036854775808"]
        const noLong = ["1e2", "0x10", " 16", "16 ", "016", "+16", "16.0", "-0", "", "x", "9223372036854775808"]
        const noBool = ["", "01", "1.0", "0x1", "yes", "TRUE", " 1"]
        const rows = [
          ...[...sizes, ...noLong].map((size) => [size, "1"]),
          ...["0", "1", "true", "false", ...noBool].map((flag) => ["16", flag]),
        ].map(([size, flag], at) => ({ id: `f${at}`, size: size!, flag: flag! }))
        await insert(
          db,
          "hamur_te_forms",
          rows.map(({ id, size, flag }) => [id, size, flag]),
        )
        const none = { join: { table: "hamur_te_editors", key: "document_id", value: "value" } }
        const source = createTableSource(
          {
            table: "hamur_te_forms",
            attributes: {
              ...{ owner: "id", title: "id", size: "size", public: { column: "flag", boolean: true } },
              ...{ editors: none, groups: none, labels: none },
            },
          },
          () => db,
        )
        for (const text of [
          `permit (principal, action, resource) when { resource.size > -100 || resource.public };`,
          `permit (principal, action, resource) when { resource.public };
           forbid (principal, action, resource) when { resource.size == 100 || resource.size == 16 };`,
          `permit (principal, action, resource) when { !resource.public && resource.size == 16 };`,
        ]) {
          const policies = app(text, source)
          const where = await authorizedWhere(request("ada"), "view", "Document", {
            context: { ip: { __extn: { fn: "ip", arg: "::1" } } },
          })
          const found = (await db.sql<{ id: string }>`select id from hamur_te_forms where ${where}`).map(
            (row) => row.id,
          )
          const expected: string[] = []
          for (const { id, size, flag } of rows) {
            const decision = await allowed(request("ada"), [id], policies).catch(() => undefined)
            expect({ size, flag, loads: decision !== undefined }).toEqual({
              size,
              flag,
              loads: !noLong.includes(size) && !noBool.includes(flag),
            })
            expected.push(...(decision ?? []))
          }
          expect({ text, found: found.sort() }).toEqual({ text, found: expected.sort() })
          expect(found).not.toEqual([])
        }
      },
      TIMEOUT,
    )

    test("an integer key above 2^53 is read and compared exactly; an id that is no integer does not exist", async () => {
      await db.exec(
        "create table hamur_te_keys (id bigint primary key, owner_id bigint not null, size bigint not null)",
      )
      const big = 9007199254740992n
      for (const [id, owner] of [
        [0n, 7n],
        [big, 7n],
        [big + 1n, big + 1n],
        [big + 2n, big],
      ] as const)
        await db.run`insert into hamur_te_keys values (${id}, ${owner}, ${id})`
      const none = { join: { table: "hamur_te_editors", key: "document_id", value: "value" } }
      const source = createTableSource(
        {
          table: "hamur_te_keys",
          attributes: {
            ...{ owner: "owner_id", title: "owner_id", size: "size", public: "id" },
            ...{ editors: none, groups: none, labels: none },
          },
        },
        () => db,
      )
      const load = source as unknown as (ids: string[], ctx: unknown, type: unknown) => Promise<Array<{ id: string }>>
      const type = schema.entityTypes.get("Document")!
      const found = await load([`${big + 1n}`, "abc", "07"], {}, type)
      expect(found.map((entity) => entity.id).filter((id) => id === `${big + 1n}`)).toHaveLength(1)
      expect(found).toContainEqual(
        expect.objectContaining({
          id: `${big + 1n}`,
          attrs: expect.objectContaining({ owner: { type: "User", id: `${big + 1n}` }, size: big + 1n }),
        }),
      )
      expect(found.some((entity) => ["abc", "07"].includes(entity.id))).toBe(false)

      const select = async (principal: string, text: string) => {
        app(text, source)
        const where = await authorizedWhere(request(principal), "view", "Document", {
          context: { ip: { __extn: { fn: "ip", arg: "10.1.2.3" } } },
        })
        const rows = await db.sql<{ id: string }>`select ${createSqlFragment((on) => ({
          text: on === "mysql" ? "cast(id as char)" : "cast(id as text)",
          values: [],
        }))} as id from hamur_te_keys where ${where}`
        return rows.map((row) => row.id).sort()
      }
      const owned = `permit (principal, action, resource) when { resource.owner == principal };`
      expect(await select(`${big + 1n}`, owned)).toEqual([`${big + 1n}`])
      expect(await select("7", owned)).toEqual(["0", `${big}`])
      expect(await select("7abc", owned)).toEqual([])
      expect(await select("07", owned)).toEqual([])
      expect(
        await select(
          "7",
          `permit (principal, action, resource) when { resource.size > ${big} && resource.size != ${big + 2n} };`,
        ),
      ).toEqual([`${big + 1n}`])
    })
  })
}

suite("bun-sqlite", "sqlite", () => openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }))

const postgres = process.env.HAMUR_TEST_POSTGRES_URL
suite(
  "bun-sql (postgres)",
  "postgres",
  () => openBunSql({ name: "default", dialect: "postgres", url: postgres }),
  postgres ? undefined : "HAMUR_TEST_POSTGRES_URL is not set",
)

const mysql = process.env.HAMUR_TEST_MYSQL_URL
suite(
  "bun-sql (mysql)",
  "mysql",
  () => openBunSql({ name: "default", dialect: "mysql", url: mysql }),
  mysql ? undefined : "HAMUR_TEST_MYSQL_URL is not set",
)

test("sqlite: a misspelled column of the mapping is an error, never a string that silences a forbid", async () => {
  const db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await db.exec("create table docs (id text primary key, owner text, size integer, folder text)")
  await db.exec("create table bans (doc text, person text)")
  await db.exec("create table above (doc text, kind text, ancestor text)")
  await db.exec("insert into docs values ('d1', 'eve', 1, null)")
  await db.exec("insert into bans values ('d1', 'ada')")
  const bans = { table: "bans", key: "doc", value: "person" }
  const ancestors = { table: "above", id: "doc", type: "kind", ancestor: "ancestor" }
  const run = async ({ size = "size", folder = "folder", join = bans, closure = ancestors }) => {
    const set = { join }
    const source = createTableSource(
      {
        table: "docs",
        attributes: { owner: "owner", title: "id", size, public: "id", editors: set, groups: set, labels: set },
        parents: { [folder]: "Folder" },
        ancestors: closure,
      },
      () => db,
    )
    const load = source as unknown as (ids: string[], ctx: unknown, type: unknown) => Promise<unknown[]>
    return load(["d1"], {}, schema.entityTypes.get("Document")!)
  }
  expect(await run({})).toMatchObject([{ id: "d1", attrs: { editors: [{ type: "User", id: "ada" }] } }])
  for (const wrong of [
    { size: "sise" },
    { folder: "foldr" },
    { join: { ...bans, key: "document_id" } },
    { join: { ...bans, value: "user_id" } },
    { closure: { ...ancestors, id: "document_id" } },
    { closure: { ...ancestors, type: "type" } },
    { closure: { ...ancestors, ancestor: "parent" } },
  ])
    expect(
      await run(wrong).then(
        () => "loaded",
        (error: Error) => error.message,
      ),
    ).toContain("no such column")
  await db.close()
})

test("sqlite: a label up to a NUL is not the label with the NUL", async () => {
  const db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await db.exec("create table docs (id text primary key)")
  await db.exec("create table labels (doc text, label text)")
  await insert(db, "docs", [["short"], ["whole"], ["other"]])
  await insert(db, "labels", [
    ["short", "x"],
    ["whole", "x\0secret"],
    ["other", "y"],
  ])
  const source = createTableSource(
    { table: "docs", attributes: { labels: { join: { table: "labels", key: "doc", value: "label" } } } },
    () => db,
  )
  app(
    String.raw`permit (principal, action, resource) when { resource.labels.containsAny(["x\0secret", "y"]) };`,
    source,
  )
  const where = await authorizedWhere(request("ada"), "view", "Document", {
    context: { ip: { __extn: { fn: "ip", arg: "::1" } } },
  })
  expect(await db.sql`select id from docs where ${where} order by id`).toEqual([{ id: "other" }, { id: "whole" }])
  await db.close()
})

test("sqlite: a title that hides its end behind a NUL is not selected by a like", async () => {
  const db = createDatabase("default", "sqlite", () =>
    openBunSqlite({ name: "default", dialect: "sqlite", path: ":memory:" }),
  )
  await db.exec("create table docs (id text primary key, title text not null)")
  await insert(db, "docs", [
    ["plain", "x"],
    ["hidden", "x\0secret"],
  ])
  const source = createTableSource({ table: "docs", attributes: { title: "title" } }, () => db)
  app(
    `permit (principal, action, resource);
     forbid (principal, action, resource) when { resource.title like "*secret" };`,
    source,
  )
  const where = await authorizedWhere(request("ada"), "view", "Document", {
    context: { ip: { __extn: { fn: "ip", arg: "::1" } } },
  })
  expect(await db.sql`select id from docs where ${where}`).toEqual([{ id: "plain" }])
  await db.close()
})

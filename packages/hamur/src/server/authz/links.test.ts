import { afterEach, beforeEach, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { parsePolicies } from "../../authz/parse.ts"
import { parseSchema } from "../../authz/schema.ts"
import { resolveSchema } from "../../authz/validate.ts"
import type { EntityRef } from "../../shared/authz.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { defineCachedFunction } from "../cache.ts"
import { sharedRequestContext, type RequestStore } from "../context.ts"
import { createEvent } from "../event.ts"
import { sqlFragment } from "../sql-fragment.ts"
import { memoryDriver } from "../storage/drivers/memory.ts"
import { mountStorage, unmountStorage } from "../storage/index.ts"
import { authorizedWhere } from "./authorized-where.ts"
import { can, canEach, explain } from "./authorize.ts"
import { defineEntities, linkSource, setAuthz, type LinkSource, type TemplateLink } from "./define.ts"
import { createTableSource } from "./table.ts"

const { schema } = resolveSchema([
  parseSchema(
    `entity Role enum ["staff", "admin"];
entity User in [Role];
entity Folder;
entity Document in [Folder] { public: Bool };
action view, edit appliesTo { principal: [User], resource: [Document] };`,
    "schema.cedarschema",
  ),
])

const policies = parsePolicies(
  `@id("doc-public")
permit (principal, action == Action::"view", resource) when { resource.public };
@id("share")
permit (principal == ?principal, action == Action::"view", resource == ?resource);
@id("folder-share")
permit (principal in ?principal, action, resource is Document in ?resource) unless { resource.public };
@id("ban")
forbid (principal == ?principal, action, resource);
@id("lock")
forbid (principal, action, resource == ?resource) when { resource.public };`,
  "docs.cedar",
).map((policy) => ({
  id: policy.annotations[0]!.value,
  source: `docs.cedar:${policy.loc.line}`,
  policy,
}))

const ref = (type: string) => (id: string) => ({ type, id })
const [user, role, folder, doc] = [ref("User"), ref("Role"), ref("Folder"), ref("Document")]
const ada = user("ada")
/** `d1` and `d2` are in the folder `f`; `open` is public. */
const DOCS: Record<string, { public: boolean; parents: EntityRef[] }> = {
  d1: { public: false, parents: [folder("f")] },
  d2: { public: false, parents: [folder("f")] },
  d3: { public: false, parents: [] },
  open: { public: true, parents: [folder("f")] },
}
const IDS = Object.keys(DOCS)

let links: LinkSource | undefined
let calls: Array<Omit<Parameters<LinkSource>[0], "event">>
let principal: EntityRef | null
let listed: boolean

const context = sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())!
const request = () => createEvent(new Request("http://localhost/"))

beforeEach(() => {
  links = undefined
  calls = []
  principal = ada
  listed = false
  const record = schema.actions.get('Action::"view"')!.appliesTo!.context
  const at = (...ids: string[]) => ids.map((id) => policies.findIndex((entry) => entry.id === id))
  setAuthz({
    engine: () => import("./check.ts"),
    where: () => import("./where.ts"),
    policies: async () => ({
      default: {
        policies,
        entityTypes: schema.entityTypes,
        contexts: { view: record, edit: record },
        actions: {
          view: { type: "Action", id: "view", groups: [] },
          edit: { type: "Action", id: "edit", groups: [] },
        },
        index: { "view|User|Document": at("doc-public"), "edit|User|Document": [] },
      },
    }),
    entities: async () => ({
      default: defineEntities({
        principal: () => principal,
        sources: {
          User: (ids) => ids.map((id) => ({ id, attrs: {}, parents: [role("staff")] })),
          Document: listed
            ? createTableSource(
                {
                  table: "docs",
                  attributes: { public: { column: "public", boolean: true } },
                  parents: { folder: "Folder" },
                },
                () => {
                  throw new Error("the condition is made without a query")
                },
              )
            : (ids) =>
                ids.flatMap((id) =>
                  DOCS[id] ? [{ id, attrs: { public: DOCS[id].public }, parents: DOCS[id].parents }] : [],
                ),
        },
        links:
          links &&
          (async (asked) => {
            const { event: _, ...rest } = asked
            calls.push(rest)
            return links!(asked)
          }),
      }),
    }),
  })
})
afterEach(() => setAuthz(undefined))

const given = (...list: TemplateLink[]) => {
  links = async () => list
}
const allowed = async (action: string) => {
  const answers = await canEach(request(), action, IDS.map(doc))
  return IDS.filter((_, at) => answers[at])
}
const failure = (run: Promise<unknown>) =>
  run.then(
    () => "",
    (error: Error) => (error instanceof DiagnosticError ? error.text : error.message),
  )
const condition = async (action: string) => {
  listed = true
  return (await authorizedWhere(request(), action, "Document"))[sqlFragment]("sqlite", 1)
}

test("a template without a link decides nothing; a link decides for its principal, its resource and the template's action", async () => {
  expect(await allowed("view")).toEqual(["open"])
  expect(await allowed("edit")).toEqual([])
  given({ template: "share", principal: ada, resource: doc("d3") })
  expect(await allowed("view")).toEqual(["d3", "open"])
  expect(await allowed("edit")).toEqual([])
  given({ template: "share", principal: user("eve"), resource: doc("d3") })
  expect(await allowed("view")).toEqual(["open"])
})

test("a link to a group and a folder reaches what is in them, under the template's conditions; a linked forbid denies", async () => {
  given({ template: "folder-share", principal: role("staff"), resource: folder("f") })
  expect(await allowed("edit")).toEqual(["d1", "d2"])
  given({ template: "folder-share", principal: role("admin"), resource: folder("f") })
  expect(await allowed("edit")).toEqual([])
  given({ template: "ban", principal: ada }, { template: "share", principal: ada, resource: doc("d1") })
  expect(await allowed("view")).toEqual([])
})

test("links written as a method keeps its definition", async () => {
  const definition = defineEntities({
    principal: () => null,
    sources: {},
    async links() {
      return [{ template: "ban", principal: (await this.principal(request())) ?? ada }]
    },
  })
  setAuthz({ policies: async () => ({ default: null }), entities: async () => ({ default: definition }) } as never)
  const source = (await linkSource())!
  expect(await source({ principal: ada, resourceType: "Document", event: request() })).toEqual([
    { template: "ban", principal: ada },
  ])
})

test("a linked policy is named by its template, once for several links", async () => {
  given(
    { template: "folder-share", principal: ada, resource: folder("f") },
    { template: "folder-share", principal: role("staff"), resource: folder("f") },
  )
  expect((await explain(request(), "view", doc("d1"))).determining).toEqual([
    { id: "folder-share", effect: "permit", file: "docs.cedar", line: 5 },
  ])
})

test("links is called once per check with the request, without a resource for a list and not at all without a principal", async () => {
  given()
  const event = request()
  expect(await can(event, "view", doc("d1"))).toBe(false)
  expect(await can(event, "view", doc("d1"))).toBe(false)
  expect(calls).toEqual([{ principal: ada, resource: doc("d1"), resourceType: "Document" }])
  await canEach(event, "view", [doc("d1"), doc("d2"), doc("d3")])
  expect(calls.slice(1).map(({ resource }) => resource?.id)).toEqual(["d2", "d3"])
  calls = []
  await condition("view")
  expect(calls).toEqual([{ principal: ada, resourceType: "Document" }])
  calls = []
  principal = null
  expect(await can(request(), "view", doc("d1"))).toBe(false)
  expect(calls).toEqual([])
})

test("a link that names no template, or does not give exactly the template's slots, fails the check and the list", async () => {
  const cases: Array<[unknown, string]> = [
    [{ template: "doc-public" }, 'template link names "doc-public", which is not a template'],
    [{ template: "shared" }, 'template link names "shared", which is not a template'],
    [{ principal: ada }, "template link names undefined, which is not a template"],
    [{ template: "share", principal: ada }, 'template link of "share" has no resource, and the template has ?resource'],
    [
      { template: "share", resource: doc("d1") },
      'template link of "share" has no principal, and the template has ?principal',
    ],
    [
      { template: "ban", principal: ada, resource: doc("d1") },
      'template link of "ban" has a resource, and the template has no ?resource',
    ],
    [
      { template: "ban", principal: ada, action: "edit" },
      'template link of "ban" has "action"; a link has template, principal, resource',
    ],
    [
      { template: "ban", principal: "ada" },
      'template link of "ban" has a principal that is not { type, id }, both strings',
    ],
    [
      { template: "ban", principal: null },
      'template link of "ban" has a principal that is not { type, id }, both strings',
    ],
    [
      { template: "ban", principal: { type: "user", id: "ada" } },
      'template link of "ban" has principal user::"ada"; the schema declares no such entity',
    ],
    [
      { template: "ban", principal: role("boss") },
      'template link of "ban" has principal Role::"boss"; the schema declares no such entity',
    ],
    ["share", "a template link is a plain object with template, principal and resource"],
  ]
  for (const [link, message] of cases) {
    given(link as never)
    listed = false
    expect(await failure(can(request(), "view", doc("open")))).toBe(message)
    expect(await failure(condition("view"))).toBe(message)
  }
  links = async () => undefined as never
  listed = false
  expect(await failure(can(request(), "view", doc("open")))).toBe(
    "links of defineEntities returned undefined, which is not a list of template links",
  )
})

test("links that throws, or checks on its own request, fails the check", async () => {
  links = async () => {
    throw new Error("no database")
  }
  expect(await failure(can(request(), "view", doc("open")))).toBe("no database")
  expect(await failure(condition("view"))).toBe("no database")
  listed = false
  links = async ({ event, resource }) => {
    await can(event, "edit", resource!)
    return []
  }
  expect(await failure(can(request(), "view", doc("open")))).toBe(
    "links of defineEntities ran an authorization check, which waits for it; read the data without a check",
  )
})

test("authorizedWhere adds the resource of each link", async () => {
  given(
    { template: "share", principal: ada, resource: doc("d1") },
    { template: "share", principal: user("eve"), resource: doc("d2") },
    { template: "folder-share", principal: role("staff"), resource: folder("f") },
  )
  expect((await condition("view")).values).toEqual(["d1", "f"])
  expect((await condition("edit")).values).toEqual(["f"])
  given({ template: "share", principal: ada, resource: doc("d1") })
  expect((await condition("edit")).text).toBe("(1 = 0)")
  given({ template: "ban", principal: ada })
  expect((await condition("view")).text).toBe("(1 = 0)")
})

test("the links of one template bind one value on SQLite and D1, which takes 100", async () => {
  const each = (link: (at: number) => TemplateLink) => Array.from({ length: 150 }, (_, at) => link(at))
  given(
    ...each((at) => ({ template: "share", principal: ada, resource: doc(`d${at}`) })),
    ...each((at) => ({ template: "folder-share", principal: ada, resource: folder(`f${at}`) })),
    ...each((at) => ({ template: "lock", resource: doc(`d${at}`) })),
    ...each(() => ({ template: "ban", principal: user("eve") })),
  )
  const { text, values } = await condition("view")
  expect(values).toHaveLength(3)
  const { Database } = await import("bun:sqlite")
  const db = new Database(":memory:")
  db.run("create table docs (id text primary key, public integer not null, folder text)")
  db.run(`insert into docs values ('d149', 0, null), ('d150', 0, null), ('d1', 1, null), ('open', 1, null),
    ('in', 0, 'f149'), ('out', 0, 'f150')`)
  expect(db.query(`select id from docs where ${text} order by id`).all(...(values as string[]))).toEqual([
    { id: "d149" },
    { id: "in" },
    { id: "open" },
  ])
  db.close()
})

test("a list of promises fails the check, and each promise that rejects is handled", async () => {
  const unhandled: unknown[] = []
  const note = (reason: unknown) => unhandled.push(reason)
  process.on("unhandledRejection", note)
  try {
    links = async () =>
      ["first", "second"].map(async (name) => {
        await Bun.sleep(1)
        throw new Error(name)
      }) as never
    expect(await failure(can(request(), "view", doc("open")))).toBe(
      "links of defineEntities returned a list of promises; await them with Promise.all",
    )
    await Bun.sleep(20)
    expect(unhandled).toEqual([])
  } finally {
    process.off("unhandledRejection", note)
  }
})

test("no cache stores an answer made with links", async () => {
  given({ template: "share", principal: ada, resource: doc("d1") })
  const base = "authz-links-test"
  mountStorage(base, memoryDriver())
  const checks = { can: () => can(request(), "view", doc("d1")), where: () => condition("view") }
  try {
    for (const [name, check] of Object.entries(checks)) {
      let runs = 0
      const list = defineCachedFunction(
        async () => {
          await check()
          return ++runs
        },
        { maxAge: 60, base, getKey: () => name },
      )
      const call = () => context.run({ event: request() }, () => list())
      expect([await call(), await call()]).toEqual([1, 2])
    }
  } finally {
    await unmountStorage(base)
  }
})

test("a links list that is not a list is HAMUR_E2306 and a link that fits no template HAMUR_E2307", async () => {
  const codeOf = (run: Promise<unknown>) =>
    run.then(
      () => "",
      (error: { code?: string }) => error.code ?? "",
    )
  links = async () => undefined as never
  listed = false
  expect(await codeOf(can(request(), "view", doc("open")))).toBe("HAMUR_E2306")
  given({ template: "shared" })
  listed = false
  expect(await codeOf(can(request(), "view", doc("open")))).toBe("HAMUR_E2307")
})

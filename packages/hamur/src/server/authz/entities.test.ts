import { afterEach, describe, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import type { PolicyEntry } from "../../authz/evaluate.ts"
import { parsePolicies } from "../../authz/parse.ts"
import { parseSchema } from "../../authz/schema.ts"
import { resolveSchema } from "../../authz/validate.ts"
import { DiagnosticError } from "../../shared/diagnostic-link.ts"
import { defineHandler } from "../../runtime/function.ts"
import type { EntityRef } from "../../shared/authz.ts"
import { sharedRequestContext, type RequestStore } from "../context.ts"
import { createEvent, type HamurEvent } from "../event.ts"
import { explain } from "./authorize.ts"
import { defineEntities, getPrincipal, setAuthz, type EntityData, type EntitySource } from "./define.ts"
import { requestEntities } from "./entities.ts"

sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())

const { schema } = resolveSchema([
  parseSchema(
    `entity Role;
entity Status enum ["open", "closed"];
entity User in [Role] { name: String };
entity Folder in [Folder];
entity Document in [Folder] {
  owner: User, public: Bool, size?: Long, status?: Status, price?: decimal, at?: datetime, editors?: Set<User>, meta?: { a: Long }
} tags String;
action edit;
action view in [edit] appliesTo { principal: [User], resource: [Document] };`,
    "schema.cedarschema",
  ),
])

const ADA: EntityRef = { type: "User", id: "ada" }
const doc = (id: string): EntityRef => ({ type: "Document", id })
const folder = (id: string): EntityRef => ({ type: "Folder", id })
const document = (id: string, more: Partial<EntityData> = {}): EntityData => ({
  id,
  attrs: { owner: ADA, public: true },
  ...more,
})
const parents: Record<string, string> = {}
const request = (path = "/") => createEvent(new Request(`http://localhost${path}`))

const policies = (text: string): PolicyEntry[] =>
  parsePolicies(text, "test.cedar").map((policy, at) => ({ id: `p${at}`, policy }))
const ANY = policies("permit (principal, action, resource);")

interface Setup {
  principal?: (event: HamurEvent) => EntityRef | null | Promise<EntityRef | null>
  sources?: Record<string, EntitySource>
}

/** Registers an app's entities and records the ids of every call to a source. */
function app({ principal = () => ADA, sources = {} }: Setup = {}) {
  const calls: Record<string, string[][]> = {}
  const all: Record<string, EntitySource> = {
    User: (ids) => ids.map((id) => ({ id, attrs: { name: id } })),
    Document: (ids) => ids.map((id) => document(id)),
    Folder: (ids) => ids.map((id) => ({ id, attrs: {}, parents: parents[id] ? [folder(parents[id])] : [] })),
    ...sources,
  }
  const recorded = Object.fromEntries(
    Object.entries(all)
      .filter(([, source]) => source)
      .map(([type, source]): [string, EntitySource] => [
        type,
        async (ids, ctx) => {
          ;(calls[type] ??= []).push([...ids])
          await Bun.sleep(1)
          return source(ids, ctx)
        },
      ]),
  )
  setAuthz({
    engine: () => import("./check.ts"),
    entities: async () => ({ default: defineEntities({ principal, sources: recorded }) }),
    policies: async () => ({
      default: {
        policies: [],
        index: { "view|User|Document": [] },
        contexts: { view: { kind: "record", attributes: new Map() } },
        entityTypes: schema.entityTypes,
        actions: {
          view: { type: "Action", id: "view", groups: [{ type: "Action", id: "edit" }] },
          edit: { type: "Action", id: "edit", groups: [] },
        },
      },
    }),
  })
  return calls
}

async function can(event: HamurEvent, resource: EntityRef, entries = ANY): Promise<boolean> {
  const principal = await getPrincipal(event)
  const entities = await requestEntities(event)
  const action = { type: "Action", id: "view" }
  return (await entities.evaluate({ principal: principal!, action, resource }, entries)).decision === "allow"
}

const failure = (run: Promise<unknown>) =>
  run.then(
    () => "",
    (error: Error) => (error instanceof DiagnosticError ? error.text : error.message),
  )

afterEach(() => {
  setAuthz(undefined)
  for (const id of Object.keys(parents)) delete parents[id]
})

describe("loading", () => {
  test("canEach of 50 documents calls the Document source once", async () => {
    const calls = app()
    const event = request()
    const ids = Array.from({ length: 50 }, (_, at) => `d${at}`)
    const owned = policies("permit (principal, action, resource) when { resource.owner == principal };")
    const answers = await Promise.all(ids.map((id) => can(event, doc(id), owned)))
    expect(answers).toEqual(ids.map(() => true))
    expect(calls).toEqual({ User: [["ada"]], Document: [ids] })
  })

  test("two checks at once count each loaded entity in one explanation only", async () => {
    app()
    const event = request()
    const [a, b] = await Promise.all([explain(event, "view", doc("a")), explain(event, "view", doc("b"))])
    expect([a.entities, b.entities].sort()).toEqual([1, 2])
  })

  test("a chain of depth 3 costs three rounds, whatever the number of resources", async () => {
    Object.assign(parents, { a1: "a2", a2: "top", b1: "b2", b2: "top" })
    const calls = app({
      sources: { Document: (ids) => ids.map((id) => document(id, { parents: [folder(`${id}1`)] })) },
    })
    const event = request()
    const inTop = policies(`permit (principal, action, resource in Folder::"top");`)
    expect(await Promise.all([can(event, doc("a"), inTop), can(event, doc("b"), inTop)])).toEqual([true, true])
    expect(calls.Folder).toEqual([["a1", "b1"], ["a2", "b2"], ["top"]])
  })

  test("two Promise.all checks share one call, and a later check of the request none", async () => {
    let resolved = 0
    const calls = app({
      principal: async () => {
        resolved++
        return ADA
      },
    })
    const event = request()
    expect(await Promise.all([can(event, doc("1")), can(event, doc("1"))])).toEqual([true, true])
    expect(await can(event, doc("1"))).toBe(true)
    expect(calls).toEqual({ User: [["ada"]], Document: [["1"]] })
    expect(resolved).toBe(1)
  })

  test("a cycle in parents terminates", async () => {
    Object.assign(parents, { a: "b", b: "a" })
    app({ sources: { Document: (ids) => ids.map((id) => document(id, { parents: [folder("a")] })) } })
    const event = request()
    expect(await can(event, doc("1"), policies(`permit (principal, action, resource in Folder::"z");`))).toBe(false)
    expect(await can(event, doc("1"), policies(`permit (principal, action, resource in Folder::"b");`))).toBe(true)
  })

  test("parents are read only when a policy asks, and a type with no parents never for its chain", async () => {
    const calls = app({
      sources: {
        User: (ids) => ids.map((id) => ({ id, attrs: { name: id }, parents: [{ type: "Role", id: "admin" }] })),
        Document: (ids) => ids.map((id) => document(id, { parents: [folder("a")] })),
      },
    })
    const admin = policies(`permit (principal in Role::"admin", action in Action::"edit", resource);`)
    expect(await can(request(), doc("1"), admin)).toBe(true)
    expect(calls).toEqual({ User: [["ada"]], Document: [["1"]] })
  })

  test("an entity an attribute names is loaded before a forbid that reads it decides", async () => {
    const calls = app({
      sources: {
        Document: (ids) =>
          ids.map((id) => document(id, { attrs: { owner: { type: "User", id: "eve" }, public: true } })),
      },
    })
    const rules = policies(`permit (principal, action, resource);
forbid (principal, action, resource) when { resource.owner.name == "eve" };`)
    expect(await can(request(), doc("1"), rules)).toBe(false)
    expect(calls.User).toEqual([["ada"], ["eve"]])
  })
})

describe("denials", () => {
  test("a resource or principal its source does not return is a deny", async () => {
    app({ sources: { Document: () => [] } })
    expect(await can(request(), doc("1"))).toBe(false)
    expect(await (await requestEntities(request())).find(doc("1"))).toBeUndefined()
    app({ sources: { User: () => [] } })
    expect(await can(request(), doc("1"))).toBe(false)
  })

  test("a failing source fails every check of the request that needs it", async () => {
    let calls = 0
    app({
      sources: {
        Document: () => {
          calls++
          throw new Error("no connection")
        },
      },
    })
    const event = request()
    expect(await Promise.all([failure(can(event, doc("1"))), failure(can(event, doc("1")))])).toEqual([
      "no connection",
      "no connection",
    ])
    expect(await failure(can(event, doc("1")))).toBe("no connection")
    expect(calls).toBe(1)
  })

  test("concurrent requests share neither principal nor entities", async () => {
    const calls = app({
      principal: (event) => ({ type: "User", id: event.url.searchParams.get("as")! }),
      sources: {
        Document: (ids, { event }) =>
          ids.map((id) => document(id, { attrs: { owner: ADA, public: event.url.searchParams.get("as") === "ada" } })),
      },
    })
    const visible = policies("permit (principal, action, resource) when { resource.public };")
    const events = [request("/?as=ada"), request("/?as=eve")]
    expect(await Promise.all(events.map((event) => can(event, doc("1"), visible)))).toEqual([true, false])
    expect(await Promise.all(events.map((event) => getPrincipal(event)))).toEqual([ADA, { type: "User", id: "eve" }])
    expect(calls.Document).toEqual([["1"], ["1"]])
  })

  test("the principal resolver answers null or { type, id }", async () => {
    app({ principal: () => null })
    expect(await getPrincipal(request())).toBeNull()
    app({ principal: () => ({ type: "User", id: 7 }) as unknown as EntityRef })
    expect(await failure(getPrincipal(request()))).toBe(
      "principal of defineEntities must return { type, id }, both strings, or null",
    )
  })
})

describe("entity checks", () => {
  const returned = `entity source Document returned Document::"42" with`
  const cases: Array<[string, Partial<EntityData>, string]> = [
    ["a wrong type", { attrs: { owner: ADA, public: "yes" } }, `attribute "public" = "yes"; the schema declares Bool`],
    ["a missing attribute", { attrs: { owner: ADA } }, `attribute "public" = undefined; the schema declares Bool`],
    [
      "a fraction for a Long",
      { attrs: { owner: ADA, public: true, size: 1.5 } },
      `attribute "size" = 1.5; a Long is an integer`,
    ],
    [
      "an unsafe integer for a Long",
      { attrs: { owner: ADA, public: true, size: 2 ** 53 } },
      `attribute "size" = 9007199254740992; a Long is an integer`,
    ],
    [
      "an entity of another type",
      { attrs: { owner: { type: "Role", id: "x" }, public: true } },
      `attribute "owner" = {"type":"Role","id":"x"}; the schema declares User`,
    ],
    [
      "an enum choice the schema lacks",
      { attrs: { owner: ADA, public: true, status: { type: "Status", id: "lost" } } },
      `attribute "status" = {"type":"Status","id":"lost"}; the schema declares Status`,
    ],
    [
      "an invalid decimal",
      { attrs: { owner: ADA, public: true, price: { __extn: { fn: "decimal", arg: "1.23456" } } } },
      `attribute "price" = {"__extn":{"fn":"decimal","arg":"1.23456"}}; the schema declares decimal`,
    ],
    [
      "an undeclared attribute",
      { attrs: { owner: ADA, public: true, secret: 1 } },
      `attribute "secret"; the schema declares no such attribute`,
    ],
    ["a wrong tag", { tags: { a: 1 } }, `tag "a" = 1; the schema declares String`],
    [
      "a parent of a type",
      { parents: [{ type: "Role", id: "admin" }] },
      `parent Role::"admin"; Document is in [Folder]`,
    ],
  ]
  class Row {
    get owner() {
      return ADA
    }
    get public() {
      return true
    }
  }
  const shapes: Array<[string, unknown, string]> = [
    ["a class instance as attrs", { attrs: new Row() }, "attrs = [object Object], which is not a plain object"],
    ["no attrs", { attrs: undefined }, "attrs = undefined, which is not a plain object"],
    [
      "one parent without the array",
      { parents: folder("a") },
      `parents = {"type":"Folder","id":"a"}, which is not an array`,
    ],
    [
      "parents that were not awaited",
      { parents: Promise.resolve([folder("a")]) },
      "parents = [object Promise], which is not an array",
    ],
    ["a Map of tags", { tags: new Map([["a", "b"]]) }, "tags = [object Map], which is not a plain object"],
    ["an unknown field", { parent: folder("a") }, `"parent"; an entity has id, attrs, parents, tags`],
  ]
  for (const [name, more, message] of [...cases, ...(shapes as typeof cases)])
    test(`${name} fails the check`, async () => {
      app({ sources: { Document: (ids) => ids.map((id) => document(id, more)) } })
      expect(await failure(can(request(), doc("42")))).toBe(`${returned} ${message}`)
    })

  test("an entity returned twice or with an id that is not a string fails the check", async () => {
    app({ sources: { Document: () => [document("42"), document("42")] } })
    expect(await failure(can(request(), doc("42")))).toBe(
      `entity source Document returned Document::"42" more than once`,
    )
    app({ sources: { Document: () => [document(42 as unknown as string)] } })
    expect(await failure(can(request(), doc("42")))).toBe(
      "entity source Document returned an entity with id = 42; an id is a string",
    )
  })

  test("an entity of a class, and a source that returns no list or a list of promises, fail the check", async () => {
    class Doc {
      id = "42"
      attrs = { owner: ADA, public: true }
    }
    const wrong = async (value: unknown) => {
      app({ sources: { Document: () => value as EntityData[] } })
      return failure(can(request(), doc("42")))
    }
    expect(await wrong([new Doc()])).toBe(`${returned} a class of its own; an entity is a plain object`)
    expect(await wrong(undefined)).toBe("entity source Document returned undefined, which is not a list of entities")
    expect(await wrong([Promise.resolve(document("42"))])).toBe(
      "entity source Document returned a list of promises; await them with Promise.all",
    )
  })

  test("every attribute type reaches the policies", async () => {
    const attrs = {
      owner: ADA,
      public: true,
      size: 2n ** 60n,
      status: { type: "Status", id: "open" },
      price: { __extn: { fn: "decimal", arg: "1.50" } },
      at: new Date("2026-12-03T00:00:00Z"),
      editors: [ADA],
      meta: { a: 1 },
    }
    app({ sources: { Document: (ids) => ids.map((id) => document(id, { attrs, tags: { team: "core" } })) } })
    const rules = policies(`permit (principal, action, resource) when {
  resource.size == 1152921504606846976 && resource.status == Status::"open" && resource.price == decimal("1.5") &&
  resource.at == datetime("2026-12-03") && resource.editors.contains(principal) && resource.meta.a == 1 &&
  resource.hasTag("team") && resource.getTag("team") == "core"
};`)
    expect(await can(request(), doc("1"), rules)).toBe(true)
  })
})

describe("a check that would wait for itself", () => {
  const PRINCIPAL =
    "principal of defineEntities asked for the principal (getPrincipal or an authorization check), which waits for it; read the data without a check"

  test("fails in the principal resolver", async () => {
    app({ principal: (event) => getPrincipal(event) })
    expect(await failure(getPrincipal(request()))).toBe(PRINCIPAL)
  })

  test("fails in an entity source, which may ask for the principal", async () => {
    const asked: unknown[] = []
    app({
      sources: {
        Document: async (ids, { event }) => {
          asked.push(await getPrincipal(event))
          await can(event, doc("other"))
          return ids.map((id) => document(id))
        },
      },
    })
    expect(await failure(can(request(), doc("1")))).toBe(
      "an entity source ran an authorization check, which waits for it; read the data without a check",
    )
    expect(asked).toEqual([ADA])
  })

  test("fails when the resolver calls the GET handler whose check is running", async () => {
    const me = defineHandler({ method: "GET", handler: (_: unknown, { event }) => getPrincipal(event) })
    app({
      principal: async (event) => {
        await me(undefined, { event })
        return ADA
      },
    })
    expect(await failure(me(undefined, { event: request() }))).toBe(PRINCIPAL)
  })
})

describe("limits", () => {
  test("more than 10000 entities in one request fail the check that asks for them", async () => {
    app()
    const event = request()
    const entities = await requestEntities(event)
    await Promise.all(Array.from({ length: 10_000 }, (_, at) => entities.find(doc(`d${at}`))))
    expect(await failure(entities.find(doc("one more")))).toBe(
      "authorization loaded more than 10000 entities in one request",
    )
    expect((await (await requestEntities(request())).find(doc("one more")))?.uid).toEqual(doc("one more"))
  })

  test("a parent chain of 32 is walked and one deeper fails the check", async () => {
    for (let at = 1; at < 32; at++) parents[`f${at}`] = `f${at + 1}`
    const sources = {
      Document: (ids: readonly string[]) => ids.map((id) => document(id, { parents: [folder("f1")] })),
    }
    const last = policies(`permit (principal, action, resource in Folder::"f32");`)
    app({ sources })
    expect(await can(request(), doc("42"), last)).toBe(true)
    parents.f32 = "f33"
    expect(await failure(can(request(), doc("42"), last))).toBe(
      `entity Document::"42" has a parent chain deeper than 32`,
    )
  })
})

const codeOf = (run: Promise<unknown>) =>
  run.then(
    () => "",
    (error: { code?: string }) => error.code ?? "",
  )

describe("codes", () => {
  test("a principal that is not { type, id } is HAMUR_E2297", async () => {
    app({ principal: () => ({ type: "User", id: 7 }) as unknown as EntityRef })
    expect(await codeOf(getPrincipal(request()))).toBe("HAMUR_E2297")
  })

  test("a principal resolver that asks for the principal is HAMUR_E2298", async () => {
    app({ principal: (event) => getPrincipal(event) })
    expect(await codeOf(getPrincipal(request()))).toBe("HAMUR_E2298")
  })

  test("an entity type with attributes and no source is HAMUR_E2301", async () => {
    app({ sources: { Document: undefined as unknown as EntitySource } })
    expect(await codeOf(can(request(), doc("1")))).toBe("HAMUR_E2301")
  })

  test("more than 10000 entities are HAMUR_E2302", async () => {
    app()
    const entities = await requestEntities(request())
    await Promise.all(Array.from({ length: 10_000 }, (_, at) => entities.find(doc(`d${at}`))))
    expect(await codeOf(entities.find(doc("one more")))).toBe("HAMUR_E2302")
  })

  test("a source that returns no list is HAMUR_E2303", async () => {
    app({ sources: { Document: () => undefined as unknown as EntityData[] } })
    expect(await codeOf(can(request(), doc("1")))).toBe("HAMUR_E2303")
  })

  test("an entity the schema does not accept is HAMUR_E2304", async () => {
    app({
      sources: { Document: (ids) => ids.map((id) => document(id, { attrs: { owner: ADA, public: true, secret: 1 } })) },
    })
    expect(await codeOf(can(request(), doc("1")))).toBe("HAMUR_E2304")
  })

  test("a parent chain of 33 is HAMUR_E2305", async () => {
    for (let at = 1; at < 33; at++) parents[`f${at}`] = `f${at + 1}`
    app({ sources: { Document: (ids) => ids.map((id) => document(id, { parents: [folder("f1")] })) } })
    const last = policies(`permit (principal, action, resource in Folder::"f33");`)
    expect(await codeOf(can(request(), doc("1"), last))).toBe("HAMUR_E2305")
  })
})

import { afterEach, beforeEach, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { parsePolicies } from "../../authz/parse.ts"
import { parseSchema } from "../../authz/schema.ts"
import { resolveSchema } from "../../authz/validate.ts"
import { sharedRequestContext, type RequestStore } from "../context.ts"
import { createEvent } from "../event.ts"
import { authorize, can } from "./authorize.ts"
import { defineEntities, setAuthz } from "./define.ts"
import { explainAs } from "./devtools.ts"
import { watchDecisions, type AuthzDecisionRecord } from "./record.ts"

sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())

const { schema } = resolveSchema([
  parseSchema(
    `entity Role;
entity User in [Role] { name: String };
entity Document { owner: User, locked: Bool };
action view, update appliesTo { principal: [User], resource: [Document] };`,
    "schema.cedarschema",
  ),
])

const POLICIES = `@id("doc-owner")
permit (principal is User, action in [Action::"view", Action::"update"], resource is Document)
when { resource.owner == principal };

@id("doc-locked")
forbid (principal, action == Action::"update", resource is Document)
when { resource.locked } unless { principal in Role::"admin" };
`

let resolved = 0
const seen: string[] = []

beforeEach(() => {
  resolved = 0
  seen.length = 0
  const set = {
    policies: parsePolicies(POLICIES, "server/policies/docs.cedar").map((policy) => ({
      id: policy.annotations[0]!.value,
      source: `docs.cedar:${policy.loc.line}`,
      policy,
    })),
    index: { "update|User|Document": [0, 1], "view|User|Document": [0] },
    contexts: {
      view: { kind: "record" as const, attributes: new Map() },
      update: { kind: "record" as const, attributes: new Map() },
    },
    entityTypes: schema.entityTypes,
    actions: {
      view: { type: "Action", id: "view", groups: [] },
      update: { type: "Action", id: "update", groups: [] },
    },
  }
  setAuthz({
    engine: () => import("./check.ts"),
    policies: async () => ({ default: set }),
    entities: async () => ({
      default: defineEntities({
        principal: (event) => {
          resolved++
          const id = event.url.searchParams.get("user")
          return id === null ? null : { type: "User", id }
        },
        sources: {
          User: (ids) => ids.map((id) => ({ id, attrs: { name: id } })),
          Document: (ids, { event }) => {
            seen.push(`${event.url.pathname}|${event.request.headers.get("cookie")}`)
            return ids.map((id) => ({ id, attrs: { owner: { type: "User", id: "7" }, locked: true } }))
          },
        },
      }),
    }),
  })
})
afterEach(() => setAuthz(undefined))

const doc = { type: "Document", id: "42" }

test("a watcher gets every check of a signed-in principal with the policies that decided it, and none once stopped", async () => {
  const records: AuthzDecisionRecord[] = []
  const stop = watchDecisions((record) => void records.push(record))
  const event = createEvent(new Request("http://localhost/x?user=7"))
  expect(await can(event, "view", doc)).toBe(true)
  expect(await can(event, "update", doc)).toBe(false)
  await expect(authorize(event, "update", doc)).rejects.toMatchObject({ status: 403 })
  await can(createEvent(new Request("http://localhost/x")), "view", doc)
  expect(records.map(({ action, outcome }) => [action, outcome])).toEqual([
    ["view", "allow"],
    ["update", "deny"],
    ["update", "deny"],
  ])
  expect(records[1]).toMatchObject({
    resource: doc,
    principal: { type: "User", id: "7" },
    decision: "deny",
    determining: [{ id: "doc-locked", effect: "forbid", file: "server/policies/docs.cedar", line: 5 }],
    errors: [],
  })
  expect(records[1]!.requestId).toBe(records[2]!.requestId)
  expect(records[1]!.time).toBeGreaterThan(0)
  stop()
  await can(createEvent(new Request("http://localhost/x?user=7")), "view", doc)
  expect(records).toHaveLength(3)
})

test("explainAs explains for the given principal on a GET of the base URL with no cookies, never runs the resolver and is not recorded", async () => {
  const records: AuthzDecisionRecord[] = []
  const stop = watchDecisions((record) => void records.push(record))
  const devtools = createEvent(
    new Request("http://localhost/app/_hamur/devtools/api/authz/explain?user=1", {
      method: "POST",
      headers: { cookie: "session=secret" },
    }),
    { baseURL: "/app/" },
  )
  const answer = await explainAs(devtools, { type: "User", id: "7" }, "update", doc)
  stop()
  expect(answer).toMatchObject({
    decision: "deny",
    principal: { type: "User", id: "7" },
    determining: [{ id: "doc-locked", effect: "forbid", line: 5 }],
  })
  expect(resolved).toBe(0)
  expect(seen).toEqual(["/app/|null"])
  expect(records).toEqual([])
})

test("explainAs rejects an action or a resource the schema does not have with the engine's message", async () => {
  const event = createEvent(new Request("http://localhost/x"))
  const user = { type: "User", id: "7" }
  await expect(explainAs(event, user, "drop", doc)).rejects.toThrow(
    '"drop" is not an action of the authorization schema',
  )
  await expect(explainAs(event, user, "update", { type: "User", id: "1" })).rejects.toThrow(
    'action "update" applies to Document',
  )
})

import { afterEach, beforeEach, expect, test } from "bun:test"
import { AsyncLocalStorage } from "node:async_hooks"
import { parsePolicies } from "../../authz/parse.ts"
import { parseSchema } from "../../authz/schema.ts"
import { resolveSchema } from "../../authz/validate.ts"
import type { EntityRef } from "../../shared/authz.ts"
import { sharedRequestContext, type RequestStore } from "../context.ts"
import { createEvent, type HamurEvent } from "../event.ts"
import { clearMemo } from "../memo.ts"
import { authorize, can, canAs, canEach } from "./authorize.ts"
import { declaresAction, defineEntities, getPrincipal, setAuthz, type AuthzModules, type AuthzSet } from "./define.ts"
import { explainAs } from "./devtools.ts"
import { exposeDecisions, exposedDecisions } from "./expose.ts"

sharedRequestContext(() => new AsyncLocalStorage<RequestStore>())

const { schema, errors } = resolveSchema(
  [
    parseSchema(
      `entity Tenant;
entity User { level: Long };
entity Page { owner: User };
action publish appliesTo { principal: [User], resource: [Page] };
action approve appliesTo { principal: [User], resource: [Cms::Entry] };`,
      "app.cedarschema",
    ),
    parseSchema(
      `namespace Cms {
  entity Tenant;
  entity User { tenant: Tenant, role: String };
  entity Entry in [Tenant] { status: String };
  action publish appliesTo { principal: [User], resource: [Entry] };
}`,
      "cms.cedarschema",
    ),
  ],
  new Set(["Cms"]),
)
const texts = [
  'permit (principal is User, action == Action::"publish", resource) when { resource.owner == principal };',
  'permit (principal is User, action == Action::"approve", resource) when { principal.level > 1 && resource.status == "draft" };',
  'permit (principal is Cms::User, action == Cms::Action::"publish", resource) when { resource in principal.tenant && principal.role == "editor" };',
  'permit (principal == ?principal, action == Cms::Action::"publish", resource == ?resource);',
]
const policies = texts.map((text, at) => ({ id: `p${at}`, source: "", policy: parsePolicies(text, "x.cedar")[0]! }))
const contexts = Object.fromEntries(
  [...schema.actions.values()].map(({ type, id, appliesTo }) => [
    type === "Action" ? id : `Cms::${id}`,
    appliesTo!.context,
  ]),
)
const set: AuthzSet = {
  policies,
  index: { "publish|User|Page": [0], "approve|User|Cms::Entry": [1], "Cms::publish|Cms::User|Cms::Entry": [2] },
  contexts,
  entityTypes: schema.entityTypes,
  actions: {
    publish: { type: "Action", id: "publish", groups: [] },
    approve: { type: "Action", id: "approve", groups: [] },
    "Cms::publish": { type: "Cms::Action", id: "publish", groups: [], owner: "Cms" },
  },
}

const page = (id: string): EntityRef => ({ type: "Page", id })
const entry = (id: string): EntityRef => ({ type: "Cms::Entry", id })
const member = (id: string): EntityRef => ({ type: "Cms::User", id })

let user: string | null
let editor: string | null
let shared: boolean
let resolved: string[]

const app = defineEntities({
  principal: () => (resolved.push("app"), user === null ? null : { type: "User", id: user }),
  sources: {
    User: (ids) => ids.map((id) => ({ id, attrs: { level: 2 } })),
    Page: (ids) => ids.map((id) => ({ id, attrs: { owner: { type: "User", id } } })),
  },
  links: async ({ principal, resource }) =>
    shared && principal.type === "Cms::User" && resource ? [{ template: "p3", principal, resource }] : [],
})
const cms = defineEntities({
  principal: () => (resolved.push("cms"), editor === null ? null : member(editor)),
  sources: {
    "Cms::User": (ids) =>
      ids.flatMap((id) =>
        id === "gone"
          ? []
          : [{ id, attrs: { tenant: { type: "Cms::Tenant", id: "a" }, role: id === "ed" ? "editor" : "author" } }],
      ),
    "Cms::Entry": (ids) =>
      ids.map((id) => ({ id, attrs: { status: "draft" }, parents: [{ type: "Cms::Tenant", id: "a" }] })),
  },
})

const install = (modules: Partial<AuthzModules>) =>
  setAuthz({ engine: () => import("./check.ts"), policies: async () => ({ default: set }), ...modules })
const both: Partial<AuthzModules> = {
  entities: async () => ({ default: app }),
  modules: { Cms: async () => ({ default: cms }) },
}
const request = (method = "GET"): HamurEvent => createEvent(new Request("http://localhost/", { method }))
const code = (run: Promise<unknown>) =>
  run.then(
    () => "",
    (error: { code?: string }) => error.code,
  )

beforeEach(() => {
  ;[user, editor, shared, resolved] = ["u1", "ed", false, []]
  install(both)
})
afterEach(() => setAuthz(undefined))

test("each check gets the principal and the sources of the owner of its principal types, once per request", async () => {
  expect(errors).toEqual([])
  const event = request()
  expect(await canEach(event, "publish", [page("u1"), page("u2")])).toEqual([true, false])
  expect(resolved).toEqual(["app"])
  expect(await can(event, "Cms::publish", entry("posts/a"))).toBe(true)
  expect(await can(event, "approve", entry("posts/a"))).toBe(true)
  expect(await getPrincipal(event)).toEqual({ type: "User", id: "u1" })
  expect(resolved).toEqual(["app", "cms"])
  editor = "writer"
  expect(await can(event, "Cms::publish", entry("posts/a"))).toBe(true)
  clearMemo(event)
  expect(await can(event, "Cms::publish", entry("posts/a"))).toBe(false)
  expect(await declaresAction("Cms::publish")).toBe(true)
})

test("an owner with no one signed in answers 401 for its own actions alone", async () => {
  editor = null
  await expect(authorize(request(), "Cms::publish", entry("posts/a"))).rejects.toMatchObject({ status: 401 })
  expect(await can(request(), "publish", page("u1"))).toBe(true)
})

test("the app's links run for a module's action", async () => {
  editor = "writer"
  expect(await can(request(), "Cms::publish", entry("posts/a"))).toBe(false)
  shared = true
  expect(await can(request(), "Cms::publish", entry("posts/a"))).toBe(true)
})

test("canAs decides for the principal it is given, whose resolver does not run", async () => {
  editor = null
  expect(await canAs(request(), member("ed"), "Cms::publish", entry("posts/a"))).toBe(true)
  expect(await canAs(request(), member("writer"), "Cms::publish", entry("posts/a"))).toBe(false)
  expect(await canAs(request(), member("gone"), "Cms::publish", entry("posts/a"))).toBe(false)
  expect(resolved).toEqual([])
})

test("explainAs sets the principal of the owner of the type it is given", async () => {
  const explained = await explainAs(request(), member("writer"), "Cms::publish", entry("posts/a"))
  expect([explained.principal, explained.decision]).toEqual([member("writer"), "deny"])
  const own = await explainAs(request(), { type: "User", id: "u2" }, "publish", page("u2"))
  expect(own.decision).toBe("allow")
  expect(resolved).toEqual([])
})

test("in an app whose only policies are a module's, its own principal is HAMUR_E2296 and an unknown action HAMUR_E2299", async () => {
  install({ modules: both.modules! })
  expect(await can(request(), "Cms::publish", entry("posts/a"))).toBe(true)
  expect(await code(getPrincipal(request()))).toBe("HAMUR_E2296")
  expect(await code(can(request(), "publish", page("u1")))).toBe("HAMUR_E2296")
  expect(await code(can(request(), "Cms::publsh", entry("posts/a")))).toBe("HAMUR_E2299")
})

test("a resolver that asks for the principal of another owner is refused", async () => {
  const asking = defineEntities({ ...cms, principal: async (event) => (await getPrincipal(event)) && member("ed") })
  install({ ...both, modules: { Cms: async () => ({ default: asking }) } })
  expect(await code(can(request(), "Cms::publish", entry("posts/a")))).toBe("HAMUR_E2298")
})

test("the decisions of an answer name every principal and go when either changes", async () => {
  const expose = async (event: HamurEvent) => {
    await exposeDecisions(event, ["publish"], [page("u1")])
    await exposeDecisions(event, ["Cms::publish"], [entry("posts/a")])
  }
  const event = request("POST")
  await expose(event)
  expect((await exposedDecisions(event)).decisions).toEqual({
    principal: 'User::"u1" Cms::User::"ed"',
    decisions: { 'Page::"u1"': { publish: 1 }, 'Cms::Entry::"posts/a"': { "Cms::publish": 1 } },
  })
  editor = "writer"
  expect(await exposedDecisions(event)).toEqual({})

  await expose(event)
  user = null
  expect(await exposedDecisions(event)).toEqual({})
  await expose(event)
  expect((await exposedDecisions(event)).decisions!.principal).toBe('Cms::User::"writer"')
  editor = null
  const signedOut = request("POST")
  await expose(signedOut)
  expect((await exposedDecisions(signedOut)).decisions!.principal).toBeNull()
})

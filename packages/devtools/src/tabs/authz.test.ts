import { afterEach, expect, test } from "bun:test"
import { createContext } from "../../../hamur/src/build/context.ts"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import type { HamurEvent } from "hamur/server"
import { hasPolicies, policiesAnswer, policyText, type PoliciesAnswer } from "../dev/authz.ts"
import { createDevtoolsHandler } from "../dev/handler.ts"
import {
  answerDecisions,
  answerExplain,
  createDecisionFeed,
  DECISIONS_MAX,
  parseUid,
  type AuthzDecisionRecord,
  type DecisionRow,
} from "../server/authz.ts"

const apps: FakeApp[] = []
afterEach(async () => {
  for (const app of apps.splice(0)) await app.cleanup()
})

const SCHEMA = `entity Role;
entity User in [Role] { name: String };
entity Document { owner: User, title?: String, locked: Bool };
action view, update appliesTo { principal: [User], resource: [Document] };
`
const POLICIES = `// who owns what
@id("doc-owner")
permit (principal is User, action in [Action::"view", Action::"update"], resource is Document)
when { resource.owner == principal };

@id("doc-locked")
forbid (principal, action == Action::"update", resource is Document)
when { resource.locked } unless { principal in Role::"admin" };

@id("doc-share")
permit (principal == ?principal, action == Action::"view", resource is Document);
`
const ENTITIES = `import { defineEntities } from "hamur/server";
export default defineEntities({ principal: () => null, sources: { User: (ids) => ids.map((id) => ({ id, attrs: { name: id } })), Document: () => [] } });
`

async function policyApp() {
  const app = await createApp({
    "server/policies/schema.cedarschema": SCHEMA,
    "server/policies/docs.cedar": POLICIES,
    "server/policies/entities.ts": ENTITIES,
  })
  apps.push(app)
  return createContext({ rootDir: app.root, dev: true })
}

test("the tab is for an app whose root has server/policies, and api/authz/policies answers the compiled set with each policy's text", async () => {
  const hamur = await policyApp()
  expect(hasPolicies(hamur.options)).toBe(true)
  const plain = await createApp({ "app/pages/index.ts": `export default () => "page";` })
  apps.push(plain)
  expect(hasPolicies((await createContext({ rootDir: plain.root, dev: true })).options)).toBe(false)

  const handler = createDevtoolsHandler({
    config: { baseURL: "/", shortcut: "shift+alt+d", placement: "bottom-center" },
    bundle: { build: async () => ({ files: new Map() }), drop: () => false },
    routes: { "authz/policies": { method: "GET", answer: () => policiesAnswer(hamur.authz) } },
    rpc: { get: () => undefined },
    log: () => {},
  })
  const response = (await handler(new Request("http://localhost/_hamur/devtools/api/authz/policies")))!
  expect(response.status).toBe(200)
  expect(response.headers.get("cache-control")).toBe("no-store")
  const answer = (await response.json()) as PoliciesAnswer
  expect(answer.policies).toEqual([
    {
      id: "doc-owner",
      effect: "permit",
      principal: "is User",
      action: 'in [Action::"view", Action::"update"]',
      resource: "is Document",
      template: false,
      file: "server/policies/docs.cedar",
      line: 2,
      column: 1,
      text: `@id("doc-owner")\npermit (principal is User, action in [Action::"view", Action::"update"], resource is Document)\nwhen { resource.owner == principal };`,
    },
    {
      id: "doc-locked",
      effect: "forbid",
      principal: "any",
      action: '== Action::"update"',
      resource: "is Document",
      template: false,
      file: "server/policies/docs.cedar",
      line: 6,
      column: 1,
      text: `@id("doc-locked")\nforbid (principal, action == Action::"update", resource is Document)\nwhen { resource.locked } unless { principal in Role::"admin" };`,
    },
    {
      id: "doc-share",
      effect: "permit",
      principal: "== ?principal",
      action: '== Action::"view"',
      resource: "is Document",
      template: true,
      file: "server/policies/docs.cedar",
      line: 10,
      column: 1,
      text: `@id("doc-share")\npermit (principal == ?principal, action == Action::"view", resource is Document);`,
    },
  ])
  expect(answer.entityTypes.find(({ name }) => name === "Document")).toEqual({
    name: "Document",
    attributes: [
      { name: "owner", type: "User", required: true },
      { name: "title", type: "String", required: false },
      { name: "locked", type: "Bool", required: true },
    ],
    parents: [],
  })
  expect(answer.entityTypes.find(({ name }) => name === "User")!.parents).toEqual(["Role"])
  expect(answer.actions.find(({ name }) => name === "update")).toEqual({
    name: "update",
    groups: [],
    appliesTo: { principals: ["User"], resources: ["Document"], context: "{}" },
  })
  expect(await policiesAnswer(undefined)).toEqual({ policies: [], entityTypes: [], actions: [] })
})

test("a policy's text runs to the line before the next one, without the blank and comment lines between", () => {
  const lines = [
    "// a",
    "permit (",
    "  principal, action, resource",
    ");",
    "",
    "// b",
    "forbid (principal, action, resource);",
  ]
  expect(policyText(lines, 2, 7)).toBe("permit (\n  principal, action, resource\n);")
  expect(policyText(lines, 7, undefined)).toBe("forbid (principal, action, resource);")
})

const record = (n: number): AuthzDecisionRecord => ({
  time: n,
  requestId: `r${n}`,
  outcome: "deny",
  action: "update",
  resource: { type: "Document", id: String(n) },
  decision: "deny",
  determining: [],
  errors: [],
  principal: { type: "User", id: "7" },
  entities: 2,
  ms: 0.5,
})

test("the dev server keeps the last 200 checks, newest first, and pushes the new ones in one batch", async () => {
  const pushed: DecisionRow[][] = []
  const feed = createDecisionFeed((batch) => void pushed.push(batch), DECISIONS_MAX, 5)
  for (let n = 1; n <= DECISIONS_MAX + 5; n++) feed.add(record(n))
  expect(feed.list()).toHaveLength(DECISIONS_MAX)
  expect(feed.list()[0]).toMatchObject({ time: 205, seq: 205 })
  expect(feed.list().at(-1)).toMatchObject({ time: 6 })
  expect(pushed).toEqual([])
  await Bun.sleep(30)
  expect(pushed).toHaveLength(1)
  expect(pushed[0]).toHaveLength(DECISIONS_MAX + 5)
  expect(pushed[0]![0]!.seq).toBe(1)

  const url = "http://localhost/_hamur/devtools/api/authz/decisions"
  const answer = await answerDecisions(new Request(url), feed.list)
  expect(Object.fromEntries(answer.headers)).toMatchObject({
    "content-type": "application/json",
    "cache-control": "no-store",
  })
  expect(((await answer.json()) as { decisions: unknown[] }).decisions).toHaveLength(DECISIONS_MAX)
  const wrong = await answerDecisions(new Request(url, { method: "POST" }), feed.list)
  expect(wrong.status).toBe(405)
  expect(wrong.headers.get("allow")).toBe("GET")
  expect((await answerDecisions(new Request(`${url}/x`), feed.list)).status).toBe(404)
})

test('an entity is read as User::"7" and anything else is refused with its sentence', () => {
  expect(parseUid("principal", 'User::"7"')).toEqual({ type: "User", id: "7" })
  expect(parseUid("resource", ' App::Document::"a\\"b" ')).toEqual({ type: "App::Document", id: 'a"b' })
  expect(parseUid("principal", "7")).toBe('The principal must be an entity such as User::"7" (got "7")')
  expect(parseUid("principal", "User::7")).toBe('The principal must be an entity such as User::"7" (got "User::7")')
  expect(parseUid("principal", 'User::"7')).toBe('The principal must be an entity such as User::"7" (got "User::\\"7")')
  expect(parseUid("resource", undefined)).toBe('The resource must be an entity such as User::"7" (got undefined)')
  expect(parseUid("resource", 5)).toBe('The resource must be an entity such as User::"7" (got 5)')
})

const EXPLAIN = "http://localhost/_hamur/devtools/api/authz/explain"
const event = {} as HamurEvent
const post = (body: unknown) =>
  new Request(EXPLAIN, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) })

test("explain answers 400 with its words for a bad principal, and the explanation for a good request", async () => {
  const calls: unknown[][] = []
  const explanation = {
    decision: "deny",
    determining: [{ id: "doc-locked", effect: "forbid", file: "server/policies/docs.cedar", line: 6 }],
    errors: [],
    principal: { type: "User", id: "7" },
    entities: 2,
    ms: 1,
  }
  const explain = (async (...args: unknown[]) => (calls.push(args.slice(1)), explanation)) as never

  const bad = await answerExplain(
    post({ principal: "7", action: "update", resource: 'Document::"42"' }),
    event,
    explain,
  )
  expect(bad.status).toBe(400)
  expect(await bad.json()).toEqual({ error: 'The principal must be an entity such as User::"7" (got "7")' })
  expect(calls).toEqual([])

  const good = await answerExplain(
    post({ principal: 'User::"7"', action: "update", resource: 'Document::"42"', context: { ip: "1.2.3.4" } }),
    event,
    explain,
  )
  expect(good.status).toBe(200)
  expect(await good.json()).toEqual(explanation)
  expect(calls).toEqual([[{ type: "User", id: "7" }, "update", { type: "Document", id: "42" }, { ip: "1.2.3.4" }]])
})

test("explain answers 400 for a body, action or context that is wrong, 400 for the engine's TypeError, 500 for any other error, 405 for a GET", async () => {
  const ok = { principal: 'User::"7"', action: "update", resource: 'Document::"42"' }
  const explain = (async () => {
    throw new TypeError('"drop" is not an action of the authorization schema')
  }) as never
  const status = async (body: unknown, run = explain) => (await answerExplain(post(body), event, run)).status
  expect(await status([])).toBe(400)
  expect(await status({ ...ok, action: 5 })).toBe(400)
  expect(await status({ ...ok, resource: "Document" })).toBe(400)
  expect(await status({ ...ok, context: [1] })).toBe(400)
  expect(await (await answerExplain(post({ ...ok, context: "x" }), event, explain)).json()).toEqual({
    error: "The context must be a JSON object",
  })
  const refused = await answerExplain(post({ ...ok, action: "drop" }), event, explain)
  expect(refused.status).toBe(400)
  expect(await refused.json()).toEqual({ error: '"drop" is not an action of the authorization schema' })
  expect(
    await status(ok, (async () => {
      throw new Error("the Document source failed")
    }) as never),
  ).toBe(500)
  const get = await answerExplain(new Request(EXPLAIN), event, explain)
  expect(get.status).toBe(405)
  expect(get.headers.get("allow")).toBe("POST")
  const notJson = await answerExplain(new Request(EXPLAIN, { method: "POST", body: "x" }), event, explain)
  expect(notJson.status).toBe(400)
})

import { afterAll, expect, test } from "bun:test"
import { cp, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { createAuthorizer } from "../packages/hamur/src/test/index.ts"
import { linkPackages } from "./utils/app.ts"

const FIXTURE = join(import.meta.dir, "fixtures/authz")
const TIMEOUT = 60_000
const roots: string[] = []
afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

const copyFixture = async (): Promise<string> => {
  const root = await mkdtemp(join(tmpdir(), "hamur-authorizer-"))
  roots.push(root)
  await cp(FIXTURE, root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.hamur|\.output)$|authz\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

const authz = await createAuthorizer({ rootDir: await copyFixture() })

const clerk = (id: string) => ({ type: "Clerk", id })
const pallet = (id: string) => ({ type: "Pallet", id })
const main = { type: "Warehouse", id: "main" }
const forklift = { type: "Role", id: "forklift" }

const entities = (weight: number, roles: Array<{ type: string; id: string }> = []): any[] => [
  { uid: clerk("ada"), attrs: { name: "Ada" }, parents: roles },
  { uid: pallet("p1"), attrs: { owner: clerk("ada"), weight, labels: [] }, parents: [main] },
  { uid: main, attrs: { manager: clerk("ada") } },
]

const move = (weight: number, roles?: Array<{ type: string; id: string }>) =>
  authz.check({
    principal: clerk("ada"),
    action: "move",
    resource: pallet("p1"),
    entities: entities(weight, roles),
  } as any)

test("a permit from the app and one from the layer's schema decide", () => {
  const result = move(10)
  expect(result.decision).toBe("allow")
  expect(result.determining).toEqual(["app-stock", "pallet-owner"])
  expect(result.errors).toEqual([])
})

test("a forbid decides, and the role in the entities lifts it", () => {
  const denied = move(2000)
  expect(denied.decision).toBe("deny")
  expect(denied.determining).toEqual(["pallet-heavy"])
  expect(move(2000, [forklift]).decision).toBe("allow")
})

test("the layer's policy over the layer's schema runs", () => {
  const request = { principal: clerk("ada"), action: "audit", resource: main, entities: entities(1) } as any
  expect(authz.check(request).decision).toBe("allow")
  const other = { ...request, entities: [...entities(1), { uid: clerk("bob"), attrs: { name: "Bob" } }] }
  expect(authz.check({ ...other, principal: clerk("bob") }).decision).toBe("deny")
})

test("a missing entity makes its policy err, listed in errors", () => {
  const result = authz.check({
    principal: clerk("ada"),
    action: "move",
    resource: pallet("p1"),
    entities: [{ uid: clerk("ada"), attrs: { name: "Ada" } }],
  } as any)
  expect(result.decision).toBe("deny")
  expect(result.determining).toEqual([])
  const errors = result.errors.filter(({ policy }) => policy === "pallet-owner")
  expect(errors).toHaveLength(1)
  expect(errors[0]!.message).toContain("does not exist")
})

test("a request the schema does not allow throws", () => {
  const check = (patch: object) =>
    authz.check({ principal: clerk("ada"), action: "move", resource: pallet("p1"), entities: [], ...patch } as any)
  expect(() => check({ action: "mov" })).toThrow(
    'hamur/test: check.action "mov" is not an action of the authorization schema (did you mean "move"?)',
  )
  expect(() => check({ resource: main })).toThrow(
    'hamur/test: action "move" does not apply to a principal of type "Clerk" and a resource of type "Warehouse"',
  )
  expect(() => check({ entities: [{ uid: clerk("ada"), attrs: { name: 1 } }] })).toThrow(
    'hamur/test: entity Clerk::"ada" has attribute "name" = 1; the schema declares String',
  )
})

test(
  "a template decides through the links a check is given",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-authorizer-"))
    roots.push(root)
    await cp(FIXTURE, root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.hamur|\.output)$|authz\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    await writeFile(
      join(root, "server/policies/lent.cedar"),
      `@id("pallet-lent")\npermit (principal == ?principal, action == Action::"move", resource == ?resource);\n`,
    )
    const lent = await createAuthorizer({ rootDir: root })
    const check = (links?: unknown) =>
      lent.check({
        principal: clerk("bob"),
        action: "move",
        resource: pallet("p1"),
        entities: [
          { uid: clerk("bob"), attrs: { name: "Bob" } },
          { uid: pallet("p1"), attrs: { owner: clerk("ada"), weight: 1, labels: [] } },
        ],
        links,
      } as any)
    expect(check()).toEqual({ decision: "deny", determining: [], errors: [] })
    const link = { template: "pallet-lent", principal: clerk("bob"), resource: pallet("p1") }
    expect(check([link])).toEqual({ decision: "allow", determining: ["pallet-lent"], errors: [] })
    expect(check([{ ...link, resource: pallet("p2") }]).decision).toBe("deny")
    expect(() => check([{ ...link, template: "pallet-owner" }])).toThrow(
      'hamur/test: HAMUR_E2307 template link names "pallet-owner", which is not a template',
    )
    for (const [links, shown] of [
      [link, JSON.stringify(link)],
      [Promise.resolve([link]), "[object Promise]"],
      ["", '""'],
      [null, "null"],
    ])
      expect(() => check(links)).toThrow(
        `hamur/test: HAMUR_E2306 check.links is ${shown}, which is not a list of template links`,
      )
  },
  TIMEOUT,
)

test(
  "a policy error throws the build's message prefixed hamur/test:",
  async () => {
    const root = await mkdtemp(join(tmpdir(), "hamur-authorizer-"))
    roots.push(root)
    await cp(FIXTURE, root, {
      recursive: true,
      filter: (source) => !/(^|[\\/])(node_modules|\.hamur|\.output)$|authz\.test\.ts$/.test(source),
    })
    await linkPackages(root)
    await writeFile(
      join(root, "server/policies/bad.cedar"),
      "permit (principal, action, resource) when { principal.nope };\n",
    )
    const error = await createAuthorizer({ rootDir: root }).then(
      () => undefined,
      (caught: Error) => caught,
    )
    expect(error?.message).toStartWith("hamur/test: ")
    expect(error?.message).toContain("HAMUR_E1257")
    expect(error?.message).toContain("server/policies/bad.cedar:1")
  },
  TIMEOUT,
)

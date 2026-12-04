import { expect, test } from "bun:test"
import { createAuthorizer } from "hamur/test"
import type { EntityRef } from "hamur/server"

const authz = await createAuthorizer()

type Entities = Parameters<typeof authz.check>[0]["entities"]

const user = (id: string, role?: string) => ({
  uid: { type: "User", id } as EntityRef<"User">,
  attrs: {},
  parents: role ? [{ type: "Role", id: role }] : [],
})

const documentOf = (owner: string, locked = false) => ({
  uid: { type: "Document", id: "42" } as EntityRef<"Document">,
  attrs: {
    owner: { type: "User", id: owner } as EntityRef<"User">,
    title: "Plan",
    public: false,
    locked,
  },
})

const check = (who: string, action: "view" | "update", entities: Entities) =>
  authz.check({
    principal: { type: "User", id: who },
    action,
    resource: { type: "Document", id: "42" },
    entities,
  })

test("the owner may update a document", () => {
  const result = check("ada", "update", [user("ada"), documentOf("ada")])
  expect(result.decision).toBe("allow")
  expect(result.determining).toEqual(["owner"])
})

test("someone else may not, since no policy permits it", () => {
  expect(check("bob", "update", [user("bob"), documentOf("ada")]).decision).toBe("deny")
})

test("a locked document needs an admin", () => {
  const locked = check("ada", "update", [user("ada"), documentOf("ada", true)])
  expect(locked.decision).toBe("deny")
  expect(locked.determining).toEqual(["locked"])
  expect(check("eve", "update", [user("eve", "admin"), documentOf("ada", true)]).decision).toBe("allow")
})

test("a link shares a document with one person", () => {
  const entities = [user("bob"), documentOf("ada")]
  const request = {
    principal: { type: "User", id: "bob" },
    action: "view",
    resource: { type: "Document", id: "42" },
  } as const
  expect(authz.check({ ...request, entities }).decision).toBe("deny")
  const links = [{ template: "shared", principal: request.principal, resource: request.resource }]
  expect(authz.check({ ...request, entities, links }).decision).toBe("allow")
})

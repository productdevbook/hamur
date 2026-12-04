import { expect, test } from "bun:test"
import { resolveSchemaOrg } from "./options.ts"

test("schemaOrg is on by default and false turns it off", () => {
  expect(resolveSchemaOrg(undefined)).toEqual({ enabled: true })
  expect(resolveSchemaOrg(true)).toEqual({ enabled: true })
  expect(resolveSchemaOrg(false)).toEqual({ enabled: false })
})

test("identity is kept", () => {
  const identity = { "@type": "Organization", name: "Acme" } as const
  expect(resolveSchemaOrg({ identity })).toEqual({ enabled: true, identity })
})

test.each([
  ["yes", 'seo.schemaOrg must be a boolean or an object (got "yes")'],
  [{ other: 1 }, "seo.schemaOrg.other is not an option"],
  [
    { identity: { "@type": "Thing", name: "x" } },
    'seo.schemaOrg.identity must be an object whose @type is Organization, Person or LocalBusiness (got "Thing")',
  ],
  [{ identity: { "@type": "Person", name: "" } }, 'seo.schemaOrg.identity.name must be a non-empty string (got "")'],
  [
    { identity: { "@type": "Person", name: "x", "@id": "a" } },
    "seo.schemaOrg.identity.@id is set by @hamur/seo; remove it",
  ],
])("%j fails with its message", (value, message) => {
  expect(() => resolveSchemaOrg(value)).toThrow(message)
})

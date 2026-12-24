import { expect, test } from "bun:test"
import { POLAR_FIELDS } from "../packages/polar/src/polar-fields.ts"
import { problemsOf, typeOf, typesOf, versionsIn, type Fields, type OpenApi } from "./check-polar-api.ts"

const FIELDS: Fields = {
  operations: { "GET /v1/orders/": ["page"], "POST /v1/customers/": [] },
  schemas: { Order: ["id", "status", "total"], CustomerCreate: ["email", "name"] },
  values: { OrderStatus: ["paid"] },
}

const file = (): OpenApi => ({
  paths: {
    "/v1/orders/": { get: { parameters: [{ name: "page", in: "query" }] } },
    "/v1/customers/": {
      post: { requestBody: { content: { json: { schema: { $ref: "#/components/schemas/CustomerCreate" } } } } },
    },
  },
  components: {
    schemas: {
      Order: {
        type: "object",
        properties: {
          id: { type: "string", format: "uuid4" },
          status: { $ref: "#/components/schemas/OrderStatus" },
          total: { type: "integer" },
          prices: { type: "array", items: { $ref: "#/components/schemas/Price" } },
          more: { type: "string" },
        },
        required: ["id", "status", "total", "prices"],
      },
      OrderStatus: { type: "string", enum: ["draft", "paid"] },
      Price: { oneOf: [{ $ref: "#/components/schemas/PriceFixed" }, { $ref: "#/components/schemas/PriceFree" }] },
      CustomerCreate: {
        type: "object",
        properties: { email: { type: "string" }, name: { anyOf: [{ type: "string" }, { type: "null" }] } },
        required: ["email"],
      },
    },
  },
})

const RECORDED = typesOf(file(), FIELDS)
const ANSWERS = { Order: { id: "uuid", prices: "PriceFixed[]" }, OrderStatus: '"paid"|"draft"' }

/** What is wrong once `change` has changed the file. */
function after(change: (doc: any) => void): string[] {
  const doc = file()
  change(doc)
  return problemsOf(doc, FIELDS, RECORDED, ANSWERS)
}

test("the file the types were recorded from has no problem, nor one with a new field or value", () => {
  expect(after(() => {})).toEqual([])
  expect(
    after(({ components: { schemas } }) => {
      schemas.Order.properties.extra = { type: "string" }
      schemas.Order.required.push("extra")
      schemas.OrderStatus.enum.push("void")
      schemas.CustomerCreate.properties.phone = { type: "string" }
    }),
  ).toEqual([])
})

test.each<[string, (doc: any) => void, string[]]>([
  ["a field is gone", (doc) => delete doc.components.schemas.Order.properties.total, ["Order.total is gone"]],
  ["a schema is gone", (doc) => delete doc.components.schemas.CustomerCreate, ["CustomerCreate is gone"]],
  [
    "a field has another type",
    (doc) => (doc.components.schemas.Order.properties.total = { type: "string" }),
    ["Order.total is string and was integer"],
  ],
  [
    "a field may be missing",
    (doc) => (doc.components.schemas.Order.required = ["id", "status", "prices"]),
    ["Order.total is optional and was required"],
  ],
  [
    "the fake answers a price that is no longer one",
    (doc) => doc.components.schemas.Price.oneOf.shift(),
    ["Order.prices is Price[] and was PriceFixed[]"],
  ],
  [
    "a value is gone",
    (doc) => (doc.components.schemas.OrderStatus.enum = ["draft"]),
    ['OrderStatus has no "paid"', 'OrderStatus is "draft" and was "paid"|"draft"'],
  ],
  ["an operation is gone", (doc) => delete doc.paths["/v1/orders/"].get, ["GET /v1/orders/ is gone"]],
  [
    "a query parameter is gone",
    (doc) => (doc.paths["/v1/orders/"].get.parameters = []),
    ["GET /v1/orders/ takes no page"],
  ],
  [
    "a body needs a field that is not sent",
    (doc) => doc.components.schemas.CustomerCreate.required.push("locale"),
    ["CustomerCreate needs locale, which the module does not send"],
  ],
])("%s: the line names it", (_, change, problems) => {
  expect(after(change)).toEqual(problems)
})

test.each(["external_customer_id", "customer_id", "external_product_id", "billing_reason", "status"])(
  "orders filter %s is watched for removal and type changes",
  (name) => {
    const key = "GET /v1/orders/"
    expect(POLAR_FIELDS.operations[key]).toContain(name)
    const fields = { ...FIELDS, operations: { [key]: [name] } }
    const doc = file()
    const filter = { name, in: "query", schema: { type: "string" } }
    doc.paths["/v1/orders/"]!.get!.parameters = [filter]
    const before = typesOf(doc, fields)
    filter.schema.type = "integer"
    expect(problemsOf(doc, fields, before, {})).toEqual([`${key}.${name} is integer and was string`])
    doc.paths["/v1/orders/"]!.get!.parameters = []
    expect(problemsOf(doc, fields, before, {})).toEqual([`${key} takes no ${name}`])
  },
)

test("a type is one line of text", () => {
  expect(typeOf({ type: "array", items: { anyOf: [{ type: "string" }, { type: "integer" }] } })).toBe(
    "(string|integer)[]",
  )
  expect(typeOf({ anyOf: [{ type: "string", format: "date-time" }, { type: "null" }] })).toBe("time|null")
  expect(typeOf({ type: "string", const: "order.paid" })).toBe('"order.paid"')
})

test("the versions from the module's on are read, in order", () => {
  const page = ["2027-04", "2026-10", "2027-01"]
    .map((version) => `- (/docs/openapi/${version}.openapi.json)`)
    .join("\n")
  expect(versionsIn(page, "2027-01")).toEqual(["2027-01", "2027-04"])
})

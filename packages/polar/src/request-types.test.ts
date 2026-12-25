import { test, expect } from "bun:test"
import type { polarRequest } from "./server/index.ts"
import type { FakePolar } from "./test.ts"
async function typeChecks(request: typeof polarRequest, fake: FakePolar, raw: string) {
  const page = await request("GET", "/v1/discounts/", { query: { sorting: ["-created_at"] } })
  const id: string = page.items[0]!.id
  await request("PATCH", "/v1/discounts/{id}", { params: { id }, body: { ends_at: new Date().toISOString() } })
  await fake.answer("GET", "/v1/discounts/", page)
  const text: string = await request("GET", "/v1/orders/export")
  const missing: undefined = await request("DELETE", "/v1/discounts/{id}", { params: { id } })
  // @ts-expect-error a path parameter is required
  await request("GET", "/v1/discounts/{id}")
  // @ts-expect-error a required body cannot be omitted
  await request("POST", "/v1/discounts/")
  // @ts-expect-error wrong method
  await request("PUT", "/v1/discounts/")
  // @ts-expect-error an order list has no such filter
  await request("GET", "/v1/orders/", { query: { buyer: true } })
  // @ts-expect-error dates are strings in the request
  await request("PATCH", "/v1/discounts/{id}", { params: { id }, body: { ends_at: 42 } })
  // @ts-expect-error the metrics query needs dates and an interval
  await request("GET", "/v1/metrics/")
  // @ts-expect-error the fake requires the same answer
  await fake.answer("GET", "/v1/discounts/", { items: [] })
  // @ts-expect-error an unlisted literal has an unknown result
  const unknown: string = await request("GET", "/v1/my-extension/")
  const custom: unknown = await request("GET", raw)
  return { custom, unknown, missing, text }
}
test("the public request and fake follow the pinned contract", () => expect(typeof typeChecks).toBe("function"))

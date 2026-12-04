import { expect, test } from "bun:test"
import { healthResponse } from "./health.ts"

test("GET answers 200 ok, starting and draining answer 503, each as no-store JSON", async () => {
  const ok = healthResponse("GET", "ok")
  expect(ok.status).toBe(200)
  expect(ok.headers.get("content-type")).toBe("application/json")
  expect(ok.headers.get("cache-control")).toBe("no-store")
  expect(await ok.json()).toEqual({ status: "ok" })
  const starting = healthResponse("GET", "starting")
  expect([starting.status, await starting.json()]).toEqual([503, { status: "starting" }])
  const draining = healthResponse("GET", "draining")
  expect([draining.status, await draining.json()]).toEqual([503, { status: "draining" }])
})

test("HEAD has the status and headers of GET and no body", async () => {
  const head = healthResponse("HEAD", "ok")
  expect(head.status).toBe(200)
  expect(head.headers.get("content-length")).toBe(String(JSON.stringify({ status: "ok" }).length))
  expect(await head.text()).toBe("")
})

test("another method answers 405 with Allow: GET, HEAD", () => {
  const response = healthResponse("POST", "ok")
  expect(response.status).toBe(405)
  expect(response.headers.get("allow")).toBe("GET, HEAD")
  expect(response.headers.get("cache-control")).toBe("no-store")
})

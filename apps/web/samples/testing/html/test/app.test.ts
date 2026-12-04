import { $fetch, fetch, html, json, setup } from "hamur/test"
import { expect, test } from "bun:test"

setup()

test("the home page answers with its greeting", async () => {
  const response = await fetch("/")
  expect(response.status).toBe(200)
  expect(await response.text()).toContain("<h1>Hello, Hamur</h1>")
})

test("$fetch returns the body of a route, with the value of .env.test", async () => {
  expect(await $fetch("/api/greet?name=Ada")).toEqual({ hello: "Ada", from: "env-test" })
})

test("$fetch throws on an error status and fetch hands the status back", async () => {
  await expect($fetch("/api/nope")).rejects.toMatchObject({ status: 404 })
  expect((await fetch("/api/nope")).status).toBe(404)
})

test("html and json read the body of an answer", async () => {
  expect(await html("/about")).toContain("About")
  expect(await json("/api/forecast")).toEqual({ summary: "sunny" })
})

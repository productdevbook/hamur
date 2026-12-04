import { buildModuleFixture, forEachAdapter } from "hamur/test"
import { afterAll, expect, test } from "bun:test"

const below = await buildModuleFixture(import.meta.dir + "/..", { overrides: { app: { baseURL: "/sub/" } } })
afterAll(() => below.close())

test("a second app of the file serves everything below its baseURL", async () => {
  expect(await below.json("/api/forecast")).toEqual({ summary: "sunny" })
  expect(await below.json("/sub/api/forecast")).toEqual({ summary: "sunny" })
})

forEachAdapter(import.meta.dir + "/fixtures", (library, app) => {
  test(`${library}: the fixture's home page answers`, async () => {
    const response = await app().fetch("/")
    expect(response.status).toBe(200)
    expect(await response.text()).toContain("Fixture")
  })
})

import { $fetch, fetch, setup } from "hamur/test"
import { memory } from "hamur/storage"
import { expect, test } from "bun:test"
import { join } from "node:path"

setup({
  rootDir: join(import.meta.dir, ".."),
  env: {
    TODO_SESSION_SECRET: "a-session-secret-of-at-least-32-characters",
    TODO_CSRF_SECRET: "a-different-csrf-secret-of-32-or-more-characters",
  },
  overrides: { storage: { todos: memory() } },
})

test("the list page answers with the visitor's own, uncached page", async () => {
  const page = await fetch("/")
  expect(page.status).toBe(200)
  expect(page.headers.get("cache-control")).toBe("private, no-store")
  expect(await page.text()).toContain("<title>Todos</title>")
})

test("a new visitor's list is empty", async () => {
  expect(await $fetch("/api/todos")).toEqual([])
})

test("adding a todo without the CSRF token answers 403", async () => {
  const response = await fetch("/api/todos", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ title: "Write the docs" }),
  })
  expect(response.status).toBe(403)
})

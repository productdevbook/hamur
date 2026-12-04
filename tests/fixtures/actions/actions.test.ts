import { afterAll, beforeAll, expect, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { parse } from "../../../packages/hamur/src/shared/serialize.ts"
import { inputNames, SIGNUP_TYPED, submitSignup } from "../../utils/signup.ts"

let fixture: Fixture

beforeAll(async () => {
  fixture = await buildFixture("actions")
})

afterAll(async () => {
  await fixture?.close()
})

const id = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)
const post = (path: string, body: string) =>
  fixture.fetch(path, {
    method: "POST",
    body,
    headers: { "content-type": "application/x-www-form-urlencoded", accept: "text/html" },
  })

test("a post of addTodo answers 303 to /todos, and the next GET lists the title", async () => {
  const response = await post(`/todos?_fn=${id("addTodo")}`, "title=x")
  expect(response.status).toBe(303)
  expect(response.headers.get("location")).toBe("/todos")
  expect(await fixture.html("/todos")).toContain("<li>x</li>")
})

test("a post of removeTodo renders the page with its value", async () => {
  await post(`/todos?_fn=${id("addTodo")}`, "title=gone")
  const response = await post(`/todos?_fn=${id("removeTodo")}`, "title=gone")
  expect(response.status).toBe(200)
  const html = await response.text()
  expect(html).not.toContain("<li>gone</li>")
  const payload = parse(html.match(/id="__hamur_payload">(.*?)<\/script>/)![1]!) as { handlerState: unknown }
  expect(payload.handlerState).toEqual({ id: id("removeTodo"), value: "ACTION_BODY_MARKER" })
})

test("the handler bodies stay out of .output/public", async () => {
  const dir = join(fixture.root, ".output/public")
  const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  for (const entry of files)
    expect(await Bun.file(join(entry.parentPath, entry.name)).text()).not.toContain("ACTION_BODY_MARKER")
})

test("as() gives the field names their kinds, and the post gives the handler the typed values", async () => {
  const html = await fixture.html("/signup")
  expect(inputNames(html)).toEqual(["name", "n:age", "n:info.height", "b:agree"])
  expect(await submitSignup(fixture.fetch, html)).toEqual(SIGNUP_TYPED)
})

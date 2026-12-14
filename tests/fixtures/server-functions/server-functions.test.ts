import { afterAll, beforeAll, expect, spyOn, test } from "bun:test"
import { readdir } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { serverFunctionStub } from "../../../packages/hamur/src/app/server-function-call.ts"
import { parse, stringify } from "../../../packages/hamur/src/shared/serialize.ts"

let fixture: Fixture
const ID = new Bun.CryptoHasher("sha256").update("#server#getTime").digest("hex").slice(0, 16)

beforeAll(async () => {
  fixture = await buildFixture("server-functions")
})

afterAll(async () => {
  await fixture?.close()
})

test("POST /_hamur/fn/<id> runs getTime and answers its Date through the serializer", async () => {
  const response = await fixture.fetch(`/_hamur/fn/${ID}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
  })
  expect([response.status, response.headers.get("x-hamur-fn")]).toEqual([200, "value"])
  const { value } = parse(await response.text()) as { value: Date }
  expect(value).toBeInstanceOf(Date)
  expect(value.toISOString()).toBe("2026-01-01T00:00:00.017Z")
})

test("the client bundle holds the function's id and none of its handler", async () => {
  const dir = join(fixture.root, ".output/public")
  const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter(
    (entry) => entry.isFile() && entry.name.endsWith(".js"),
  )
  const texts = await Promise.all(files.map((entry) => Bun.file(join(entry.parentPath, entry.name)).text()))
  expect(texts.some((text) => text.includes(`/_hamur/fn/${ID}`))).toBe(true)
  for (const text of texts) expect(text).not.toContain("TIME_HANDLER_MARK")
})

test("the field output drops is absent from the endpoint answer, the SSR HTML and the client assets", async () => {
  const id = new Bun.CryptoHasher("sha256").update("#server#getUser").digest("hex").slice(0, 16)
  const answer = await (await fixture.fetch(`/_hamur/fn/${id}`)).text()
  expect(answer).toContain("Ada")
  expect(answer).not.toContain("PASSWORD_HASH_MARK")
  const html = await fixture.html("/user")
  expect(html).toContain("Ada")
  expect(html).not.toContain("PASSWORD_HASH_MARK")
  const dir = join(fixture.root, ".output/public")
  const files = (await readdir(dir, { recursive: true, withFileTypes: true })).filter((entry) => entry.isFile())
  for (const entry of files)
    expect(await Bun.file(join(entry.parentPath, entry.name)).text()).not.toContain("PASSWORD_HASH_MARK")
})

const idOf = (name: string) => new Bun.CryptoHasher("sha256").update(`#server#${name}`).digest("hex").slice(0, 16)

for (const runtime of ["bun", "node"] as const) {
  test(`on the ${runtime} preset, aborting the stub's init.signal aborts the handler's ctx.signal within 50 ms`, async () => {
    const served = await buildFixture(
      "server-functions",
      runtime === "node" ? { preset: "node", serve: "node" } : { serve: "bun" },
    )
    try {
      const state = async (key: string) => {
        const response = await served.fetch(`/_hamur/fn/${idOf("waitState")}`, {
          method: "POST",
          body: stringify(key),
          headers: { "content-type": "application/json" },
        })
        return (parse(await response.text()) as { value: { started: boolean; aborted: number | null } }).value
      }
      const fetchSpy = spyOn(globalThis, "fetch").mockImplementationOnce(((input: string, init?: RequestInit) =>
        served.fetch(input, init)) as typeof fetch)
      try {
        const controller = new AbortController()
        const call = serverFunctionStub<string, string>(idOf("waitForAbort"), {
          method: "POST",
          url: `/_hamur/fn/${idOf("waitForAbort")}`,
        })(runtime, { signal: controller.signal })
        const settled = call.then(
          () => "resolved",
          (error: Error) => error.name,
        )
        for (let i = 0; i < 200 && !(await state(runtime)).started; i++) await Bun.sleep(10)
        const abortedAt = Date.now()
        controller.abort()
        expect(await settled).toBe("AbortError")
        let seen: number | null = null
        for (let i = 0; i < 100 && seen === null; i++) {
          seen = (await state(runtime)).aborted
          if (seen === null) await Bun.sleep(5)
        }
        expect(seen).not.toBeNull()
        expect(seen! - abortedAt).toBeLessThan(50)
      } finally {
        fetchSpy.mockRestore()
      }
    } finally {
      await served.close()
    }
  }, 60_000)
}

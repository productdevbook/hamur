import { expect, test } from "bun:test"
import { createRebuild } from "./rebuild.ts"

function rebuildTo(url: string, send?: (url: string, init: RequestInit) => Promise<Response>) {
  const kept = new Map<string, unknown>()
  const logged: string[] = []
  const rebuild = createRebuild({
    url: () => url,
    storage: () =>
      ({
        getItem: async (key: string) => kept.get(key) ?? null,
        setItem: async (key: string, value: unknown) => void kept.set(key, value),
        removeItem: async (key: string) => void kept.delete(key),
      }) as never,
    log: () => ({ error: (error) => void logged.push(Bun.inspect(error)) }),
    ...(send ? { send } : {}),
  })
  return { rebuild, kept, logged }
}

test("what a failed post logs holds neither the path nor the query of the hook", async () => {
  const failure = Object.assign(new Error("Unable to connect to https://hooks.test/t0ken?key=s3cret"), {
    code: "ConnectionRefused",
    path: "https://hooks.test/t0ken?key=s3cret",
  })
  const { rebuild, kept, logged } = rebuildTo("https://hooks.test/t0ken?key=s3cret", async () => {
    throw failure
  })
  await rebuild.post()
  expect(logged[0]).toContain("hooks.test: the request failed (ConnectionRefused)")
  expect(logged[0]).not.toMatch(/t0ken|s3cret/)
  expect(kept.size).toBe(1)
})

test("a hook from the environment that is not https is not posted, and its value is not logged", async () => {
  for (const url of ["http://hooks.test/t0ken", "t0ken"]) {
    let sent = 0
    const { rebuild, logged } = rebuildTo(url, async () => (sent++, new Response()))
    await rebuild.post()
    expect(sent).toBe(0)
    expect(logged[0]).toContain("cms.rebuildHook must be an https URL")
    expect(logged[0]).not.toContain("t0ken")
  }
})

test("an ask made while the hook is posted stays for the next sweep", async () => {
  const { rebuild, kept } = rebuildTo("https://hooks.test/", async () => {
    await rebuild.ask()
    return new Response()
  })
  await rebuild.ask()
  await rebuild.again({ error: () => {} })
  expect(kept.size).toBe(1)
})

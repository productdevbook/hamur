import { afterAll, describe, expect, test } from "bun:test"
import { createPage, hasBrowser, type TestPage } from "../../packages/hamur/src/test/index.ts"
import { LIBRARIES, pageFile, preview, SERVER_TIMEOUT, TEST_TIMEOUT } from "./runner.ts"

// Only the macOS job of check.yml runs this; on Linux every case is skipped and no fixture is built.
const enabled = process.platform === "darwin" && hasBrowser("webkit")

/** The app behind a server that keeps the client entry to itself until `release`: WebKit has no protocol to hold a request with. */
async function heldApp(library: string) {
  const { origin } = await preview(library)
  let gate = Promise.withResolvers<void>()
  let asked = Promise.withResolvers<void>()
  let entry: string | undefined
  const server = Bun.serve({
    port: 0,
    idleTimeout: 60,
    fetch: async (request) => {
      const { pathname, search } = new URL(request.url)
      if (pathname === "/blank") return new Response("<!doctype html>", { headers: { "content-type": "text/html" } })
      if (pathname === entry) {
        asked.resolve()
        await gate.promise
      }
      const answer = await fetch(new URL(pathname + search, origin), { redirect: "manual", decompress: false })
      const held = new Response(answer.body, answer)
      held.headers.set("cache-control", "no-store")
      return held
    },
  })
  const open = async (page: TestPage, path: string) => {
    gate = Promise.withResolvers()
    asked = Promise.withResolvers()
    const html = await (await fetch(new URL(path, origin))).text()
    entry = new URL(html.match(/<script type="module" src="([^"]+)"/)![1]!, origin).pathname
    await page.evaluate(`void setTimeout(() => (location.href = ${JSON.stringify(path)}))`)
    // An evaluate WebKit is running as the document changes may never answer, and the next one waits for it.
    await Promise.race([
      asked.promise,
      Bun.sleep(15_000).then(() => Promise.reject(new Error(`WebKit never asked for the client entry of ${path}`))),
    ])
    await until(page, `location.pathname === ${JSON.stringify(path)} && document.readyState !== "loading"`)
  }
  return { url: server.url.href, open, release: () => gate.resolve(), stop: () => server.stop(true) }
}

async function until(page: TestPage, condition: string): Promise<void> {
  const end = Date.now() + 15_000
  for (;;) {
    if (await page.evaluate<boolean>(`Boolean(${condition})`).catch(() => false)) return
    if (Date.now() > end)
      throw new Error(`WebKit never came to ${condition}; the page says ${await out(page).catch(String)}`)
    await Bun.sleep(50)
  }
}

const out = (page: TestPage) =>
  page.evaluate<string | null>(`document.getElementById("out")?.textContent.trim() ?? null`)
const says = (page: TestPage, value: string) =>
  until(page, `document.getElementById("out")?.textContent.trim() === ${JSON.stringify(value)}`)
/** A press and its click; `element.click()` alone has no press. */
const tap = (page: TestPage, ...ids: string[]) =>
  page.evaluate(`void ${JSON.stringify(ids)}.forEach((id) => {
    const target = document.getElementById(id);
    const init = { bubbles: true, cancelable: true, composed: true, detail: 1 };
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup", "click"])
      target.dispatchEvent(new (type.startsWith("pointer") ? PointerEvent : MouseEvent)(type, init));
  })`)
const enter = (page: TestPage, id: string, value: string, ...types: string[]) =>
  page.evaluate(`void (() => {
    const field = document.getElementById(${JSON.stringify(id)});
    field.value = ${JSON.stringify(value)};
    for (const type of ${JSON.stringify(types)}) field.dispatchEvent(new Event(type, { bubbles: true }));
  })()`)

for (const library of enabled ? LIBRARIES.filter((name) => pageFile(name, "early-taps")) : [])
  describe(`webkit: taps before hydration · conformance-${library}`, () => {
    let app: Awaited<ReturnType<typeof heldApp>> | undefined
    const start = async () => (app ??= await heldApp(library))
    afterAll(() => app?.stop())

    test(
      "each control is answered once, in order",
      async () => {
        const { url, open, release } = await start()
        const page = await createPage(new URL("/blank", url).href, { backend: "webkit", wait: "load" })
        try {
          await open(page, "/early-taps")
          await tap(page, "count", "count", "press", "check")
          await enter(page, "text", "ab", "input")
          await tap(page, "add")
          await enter(page, "text", "abc", "input")
          await enter(page, "pick", "b", "input", "change")
          await enter(page, "q", "zz", "input")
          await tap(page, "send-button")
          expect(await out(page)).toBe("count: 0, presses: 0, checked: false/0, text: , added: -, pick: a, sent: -/0")
          release()
          const answered = "count: 1, presses: 1, checked: true/1, text: abc, added: ab, pick: b, sent: zz/1"
          await says(page, answered)
          await Bun.sleep(500)
          expect(await out(page)).toBe(answered)
          expect(page.problems()).toEqual([])
        } finally {
          await page.close()
        }
      },
      SERVER_TIMEOUT + TEST_TIMEOUT,
    )

    test(
      "a form with an action does not wait for hydration",
      async () => {
        const { url, open, release } = await start()
        const page = await createPage(new URL("/blank", url).href, { backend: "webkit", wait: "load" })
        try {
          await open(page, "/early-taps")
          await tap(page, "native-button")
          await until(page, `location.pathname === "/about"`)
          release()
        } finally {
          await page.close()
        }
      },
      TEST_TIMEOUT,
    )

    if (pageFile(library, "early-taps-late"))
      test(
        "a button that a streamed document brings late is answered",
        async () => {
          const { url, open, release } = await start()
          const page = await createPage(new URL("/blank", url).href, { backend: "webkit", wait: "load" })
          try {
            await open(page, "/early-taps-late")
            await tap(page, "first")
            release()
            await until(page, `document.getElementById("late")`)
            await tap(page, "late")
            await says(page, "first: 1, late: 1")
            expect(page.problems()).toEqual([])
          } finally {
            await page.close()
          }
        },
        TEST_TIMEOUT,
      )
  })
if (!enabled) test.skip("webkit: taps before hydration", () => {})

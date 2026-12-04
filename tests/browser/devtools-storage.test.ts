import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const MOUNT = `${DOC}.querySelector('button[data-mount="data"]')`
const KEY = `${DOC}.querySelector('button[data-key="c864:greeting"]')`
const EDITOR = `${DOC}.querySelector('section[data-key="c864:greeting"]')`

const STORED = `import { defineHandler, useStorage } from "hamur/server";

export const getApiStored = defineHandler({
  route: "/api/stored",
  method: "GET",
  handler: async () => ({ value: (await useStorage("data").getItem("c864:greeting")) ?? null }),
});

export const postApiStored = defineHandler({
  route: "/api/stored",
  method: "POST",
  raw: true,
  async handler(_, { event }) {
    await useStorage("data").setItem("c864:greeting", await event.request.text());
    return { ok: true };
  },
});
`

const withStored = async (root: string) => {
  await Bun.write(join(root, "server/stored.ts"), STORED)
  const door = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(join(root, "server/index.ts"), `${door}export { getApiStored, postApiStored } from "./stored.ts";\n`)
}

/** The Storage tab on the html playground: a key a server route writes shows up live, and an edit in the tab is what the route reads. */
browserDescribe("devtools Storage tab", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html", withStored)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-devtools-storage", origin: () => server.origin, output: () => server?.output() ?? "" }
    const write = (text: string) =>
      fetch(`${server.origin}/api/stored`, { method: "POST", body: text, headers: { origin: server.origin } }).then(
        (response) => response.json(),
      )
    const read = async () => ((await (await fetch(`${server.origin}/api/stored`)).json()) as { value: unknown }).value

    browserTest(
      "a key a server route writes appears in the open tab, an edit saved in the tab is what the route reads, and a later write reloads the editor",
      target,
      async (page) => {
        await page.goto("/")
        await page.waitFor(
          () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
          (count) => count === 1,
          "the toolbar",
        )
        await page.evaluate(SHORTCUT)
        await page.waitFor(
          () => page.evaluate<number>(`${FRAME}?.contentDocument?.querySelector("[data-tabs]") ? 1 : 0`),
          (found) => found === 1,
          "the panel",
        )
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/storage"`)
        await page.waitFor(
          () => page.evaluate<number>(`${MOUNT} ? 1 : 0`),
          (found) => found === 1,
          "the data mount",
        )
        await page.evaluate(`${MOUNT}.click()`)
        await page.waitFor(
          () => page.evaluate<string>(`${MOUNT}.getAttribute("aria-current") ?? ""`),
          (current) => current === "true",
          "the chosen mount",
        )

        expect(await write("hello")).toEqual({ ok: true })
        await page.waitFor(
          () => page.evaluate<number>(`${KEY} ? 1 : 0`),
          (found) => found === 1,
          "the key the route wrote",
        )
        await page.evaluate(`${KEY}.click()`)
        await page.waitFor(
          () => page.evaluate<string>(`${EDITOR}?.querySelector("textarea").value ?? ""`),
          (value) => value === "hello",
          "the item",
        )
        expect(await page.evaluate<string>(`${EDITOR}.querySelector("select").value`)).toBe("text")

        await page.evaluate(
          `(() => { const area = ${EDITOR}.querySelector("textarea"); area.value = "edited in the tab"; area.dispatchEvent(new Event("input")); ${EDITOR}.querySelector("form").requestSubmit(); })()`,
        )
        await page.waitFor(
          () => page.evaluate<string>(`${EDITOR}.querySelector("output").textContent`),
          (text) => text === "Saved",
          "the save",
        )
        expect(await read()).toBe("edited in the tab")

        await write("written by the route")
        await page.waitFor(
          () => page.evaluate<string>(`${EDITOR}.querySelector("textarea").value`),
          (value) => value === "written by the route",
          "the live item",
        )
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )
  })
})

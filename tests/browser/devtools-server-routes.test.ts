import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const ROUTE = `${DOC}.querySelector('button[data-key="POST /api/greet"]')`
const TESTER = `${DOC}.querySelector('section[data-tester][data-route="POST /api/greet"]')`

const GREET = `import { defineHandler } from "hamur/server";

const body = {
  "~standard": {
    version: 1,
    vendor: "browser",
    validate: (value: unknown) => ({ value: value as { name: string } }),
    jsonSchema: { input: () => ({ type: "object", properties: { name: { type: "string" } }, required: ["name"] }), output: () => ({ type: "object" }) },
  },
};

export const postApiGreet = defineHandler({
  route: "/api/greet",
  method: "POST",
  input: body as never,
  handler(input: { name: string }) {
    return { greeting: \`Hello, \${input.name}\` };
  },
});
`

const withGreet = async (root: string) => {
  await Bun.write(join(root, "server/greet.ts"), GREET)
  const door = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(join(root, "server/index.ts"), `${door}export { postApiGreet } from "./greet.ts";\n`)
}

/** The Server routes tab on the html playground: the route list, the body prefilled from the handler's schema, and a request sent from the panel's origin. */
browserDescribe("devtools Server routes tab", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html", withGreet)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = {
      label: "html-devtools-server-routes",
      origin: () => server.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      "POST /api/greet is listed with its body prefilled from the schema, and Send shows 200 with the handler's answer; another origin is refused",
      target,
      async (page) => {
        const rows = (await (await fetch(`${server.origin}/_hamur/devtools/api/server-routes`)).json()) as Array<{
          method: string
          path: string
          bodySchema?: unknown
        }>
        const greet = rows.find((row) => row.method === "POST" && row.path === "/api/greet")
        expect(greet).toBeDefined()
        expect(greet?.bodySchema).toEqual({
          type: "object",
          properties: { name: { type: "string" } },
          required: ["name"],
        })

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
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/server-routes"`)
        await page.waitFor(
          () => page.evaluate<number>(`${ROUTE} ? 1 : 0`),
          (found) => found === 1,
          "the route list",
        )
        await page.evaluate(`${ROUTE}.click()`)
        await page.waitFor(
          () => page.evaluate<string>(`${TESTER}?.querySelector("textarea").value ?? ""`),
          (value) => value === '{\n  "name": ""\n}',
          "the prefilled body",
        )

        await page.evaluate(`${TESTER}.querySelector("textarea").value = '{ "name": "Ada" }'`)
        await page.evaluate(`${TESTER}.querySelector("form").requestSubmit()`)
        await page.waitFor(
          () => page.evaluate<string>(`${TESTER}.querySelector("[data-status]")?.dataset.status ?? ""`),
          (status) => status === "200",
          "the 200 answer",
        )
        expect(await page.evaluate<string>(`${TESTER}.querySelector('[data-kind="json"]').textContent`)).toContain(
          "Hello, Ada",
        )

        await page.evaluate(
          `(() => { const test = ${TESTER}; test.querySelector('input[name="url"]').value = "http://example.com/api/greet"; test.querySelector("form").requestSubmit(); })()`,
        )
        await page.waitFor(
          () => page.evaluate<string>(`${TESTER}.querySelector("[data-error]")?.textContent ?? ""`),
          (text) => text.startsWith("Only paths of this server can be sent"),
          "the refusal",
        )
        expect(page.problems()).toEqual([])
      },
      SERVER_TIMEOUT,
    )
  })
})

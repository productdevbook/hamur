import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const FRAME = `${TOOLBAR}.shadowRoot.querySelector("iframe")`
const DOC = `${FRAME}.contentDocument`
const SHORTCUT = `window.dispatchEvent(new KeyboardEvent("keydown", { code: "KeyD", key: "D", shiftKey: true, altKey: true, bubbles: true }))`
const POLICY = `${DOC}.querySelector('details[data-id="doc-locked"]')`
const RESULT = `${DOC}.querySelector("[data-result] [data-decision]")`
const DETERMINING = `${DOC}.querySelector('[data-result] [data-policy="doc-locked"]')`
const NOTE = `${DOC}.querySelector("[data-error]")`
const ROWS = `${DOC}.querySelectorAll("li[data-outcome]")`

const SCHEMA = `entity Role;
entity User in [Role] { name: String };
entity Document { owner: User, locked: Bool };

action view, update appliesTo { principal: [User], resource: [Document] };
`
const POLICIES = `@id("doc-owner")
permit (principal is User, action in [Action::"view", Action::"update"], resource is Document)
when { resource.owner == principal };

@id("doc-locked")
forbid (principal, action == Action::"update", resource is Document)
when { resource.locked } unless { principal in Role::"admin" };
`
const ENTITIES = `import { defineEntities } from "hamur/server";

export default defineEntities({
  principal: (event) => {
    const id = event.url.searchParams.get("user");
    return id === null ? null : { type: "User", id };
  },
  sources: {
    User: (ids) => ids.map((id) => ({ id, attrs: { name: id } })),
    Document: (ids) => ids.map((id) => ({ id, attrs: { owner: { type: "User", id: "7" }, locked: true } })),
  },
});
`
const DOC_ROUTE = `import { can, defineHandler } from "hamur/server";

export const getApiDoc = defineHandler({
  route: "/api/doc",
  method: "GET",
  raw: true,
  async handler(_, { event }) {
    return { allowed: await can(event, "update", { type: "Document", id: "42" }) };
  },
});
`

const withPolicies = async (root: string) => {
  await Bun.write(join(root, "server/policies/schema.cedarschema"), SCHEMA)
  await Bun.write(join(root, "server/policies/docs.cedar"), POLICIES)
  await Bun.write(join(root, "server/policies/entities.ts"), ENTITIES)
  await Bun.write(join(root, "server/doc.ts"), DOC_ROUTE)
  const door = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(join(root, "server/index.ts"), `${door}export { getApiDoc } from "./doc.ts";\n`)
}

const LOCKED_LINE = POLICIES.split("\n").findIndex((line) => line.startsWith('@id("doc-locked")')) + 1

const fill = (name: string, value: string) =>
  `(() => { const input = ${DOC}.querySelector('[name="${name}"]'); input.value = ${JSON.stringify(value)}; input.dispatchEvent(new Event("input")); })()`
const submit = `${DOC}.querySelector("form[data-explain]").requestSubmit()`

/** The Authorization tab on the html playground with a policy set: the policies, an explained deny with its policy and file, a bad UID, and the checks the app made. */
browserDescribe("devtools Authorization tab", () => {
  describe("apps/playground/html · dev", () => {
    let server: Awaited<ReturnType<typeof devPlayground>>
    beforeAll(async () => void (server = await devPlayground("html", withPolicies)), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "html-devtools-authz", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "explaining a denied update shows doc-locked with its file and line, a bad UID is refused, and a check the app made is listed",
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
        await page.evaluate(`${FRAME}.contentWindow.location.hash = "#/authz"`)
        await page.waitFor(
          () => page.evaluate<number>(`${POLICY} ? 1 : 0`),
          (found) => found === 1,
          "the policy doc-locked",
        )

        await page.evaluate(`${DOC}.querySelector('button[data-part="explain"]').click()`)
        await page.waitFor(
          () => page.evaluate<number>(`${DOC}.querySelector("form[data-explain]") ? 1 : 0`),
          (found) => found === 1,
          "the explain form",
        )
        await page.evaluate(fill("principal", 'User::"7"'))
        await page.evaluate(fill("action", "update"))
        await page.evaluate(fill("resource", 'Document::"42"'))
        await page.evaluate(submit)
        await page.waitFor(
          () => page.evaluate<number>(`${DETERMINING} ? 1 : 0`),
          (found) => found === 1,
          "the determining policy",
        )
        expect(await page.evaluate<string>(`${RESULT}.dataset.decision`)).toBe("deny")
        expect(await page.evaluate<string>(`${DETERMINING}.querySelector("a[data-file]").textContent`)).toBe(
          `server/policies/docs.cedar:${LOCKED_LINE}`,
        )
        expect(await page.evaluate<string>(`${DETERMINING}.querySelector("pre").textContent`)).toContain("forbid (")

        await page.evaluate(fill("principal", "7"))
        await page.evaluate(submit)
        await page.waitFor(
          () => page.evaluate<string>(`${NOTE}.textContent`),
          (text) => text === 'The principal must be an entity such as User::"7" (got "7")',
          "the bad UID message",
        )

        const answered = await fetch(`${server.origin}/api/doc?user=7`)
        expect(await answered.json()).toEqual({ allowed: false })
        await page.evaluate(`${DOC}.querySelector('button[data-part="decisions"]').click()`)
        await page.waitFor(
          () =>
            page.evaluate<number>(`${DOC}.querySelectorAll('li[data-outcome="deny"][data-action="update"]').length`),
          (count) => count === 1,
          "the check the app made",
        )
        expect(await page.evaluate<number>(`${ROWS}.length`)).toBe(1)
        expect(page.problems((entry) => entry.text.includes("status of 400"))).toEqual([])
      },
      SERVER_TIMEOUT,
    )
  })
})

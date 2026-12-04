import { afterAll, afterEach, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { injectScript } from "./inject-script.ts"

interface FakeScript {
  tagName: string
  nonce: string
  attributes: Array<[string, unknown]>
  setAttribute(name: string, value: unknown): void
}

/** A document whose head holds a `csp-nonce` meta (read as `.nonce`, as a browser hides the attribute) when `nonce` is given. */
function installDocument(nonce?: string, handlers: string[] = []): { appended: FakeScript[] } {
  const appended: FakeScript[] = []
  const head = {
    querySelectorAll: (selector: string) =>
      selector === 'meta[property="csp-nonce"]' && nonce !== undefined ? [{ nonce }] : [],
    append: (child: FakeScript) => appended.push(child),
  }
  const createElement = (tagName: string): FakeScript => ({
    ...Object.fromEntries(handlers.map((name) => [name, null])),
    tagName,
    nonce: "",
    attributes: [],
    setAttribute(name, value) {
      this.attributes.push([name, value])
    },
  })
  Object.assign(globalThis, { document: { head, createElement } })
  return { appended }
}

afterEach(() => {
  delete (globalThis as { document?: unknown }).document
  delete (globalThis as { trustedTypes?: unknown }).trustedTypes
})

test("injectScript appends one <script> to the head with the attributes in order, true as an empty value", () => {
  const { appended } = installDocument()
  const script = injectScript({
    src: "https://x.test/a.js",
    async: true,
    crossorigin: "anonymous",
    referrerpolicy: "no-referrer",
    "data-hamur-script": "a",
  }) as unknown as FakeScript
  expect(appended).toEqual([script])
  expect(script.tagName).toBe("script")
  expect(script.attributes).toEqual([
    ["src", "https://x.test/a.js"],
    ["async", ""],
    ["crossorigin", "anonymous"],
    ["referrerpolicy", "no-referrer"],
    ["data-hamur-script", "a"],
  ])
  expect(script.nonce).toBe("")
})

test("the nonce comes from the csp-nonce meta as .nonce, and a nonce attribute of the caller is not written", () => {
  installDocument("r4nd0m")
  const script = injectScript({ src: "/s.js", nonce: "guess" }) as unknown as FakeScript
  expect(script.nonce).toBe("r4nd0m")
  expect(script.attributes).toEqual([["src", "/s.js"]])
})

const dirs: string[] = []
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true })
})

test("with Trusted Types on, src is a TrustedScriptURL and an on* handler a TrustedScript of the hamur policy", async () => {
  const dir = await mkdtemp(join(tmpdir(), "hamur-inject-script-"))
  dirs.push(dir)
  const result = await Bun.build({
    entrypoints: [join(import.meta.dir, "inject-script.ts")],
    outdir: dir,
    target: "browser",
    define: { "import.meta.trustedTypes": "true" },
  })
  expect(result.success).toBe(true)
  const module = (await import(join(dir, "inject-script.js"))) as typeof import("./inject-script.ts")
  const policies: string[] = []
  Object.assign(globalThis, {
    trustedTypes: {
      createPolicy(
        name: string,
        rules: Record<"createHTML" | "createScript" | "createScriptURL", (value: string) => string>,
      ) {
        policies.push(name)
        return {
          createHTML: (value: string) => ({ kind: "html", value: rules.createHTML(value) }),
          createScript: (value: string) => ({ kind: "script", value: rules.createScript(value) }),
          createScriptURL: (value: string) => ({ kind: "url", value: rules.createScriptURL(value) }),
        }
      },
    },
  })
  installDocument("n", ["onload"])
  const script = module.injectScript({
    src: "https://x.test/a.js",
    type: "module",
    onload: "go()",
  }) as unknown as FakeScript
  expect(script.attributes).toEqual([
    ["src", { kind: "url", value: "https://x.test/a.js" }],
    ["type", "module"],
    ["onload", { kind: "script", value: "go()" }],
  ])
  expect(script.nonce).toBe("n")
  expect(policies).toEqual(["hamur"])
})

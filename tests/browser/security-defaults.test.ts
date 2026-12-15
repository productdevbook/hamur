import { afterAll, beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, doorId, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"
import { writeDoorFiles } from "../utils/app.ts"

const LIBRARIES = ["react", "vue", "preact", "svelte", "solid", "html"]

const SECURITY = {
  "x-content-type-options": "nosniff",
  "referrer-policy": "strict-origin-when-cross-origin",
  "x-frame-options": "SAMEORIGIN",
}

const CSP_MIDDLEWARE = `import { createNonce, setHeader } from "hamur/server";

export default (event) => {
  const nonce = createNonce();
  event.context.nonce = nonce;
  setHeader(event, "content-security-policy", \`script-src 'nonce-\${nonce}' 'strict-dynamic'\`);
};
`

const form = (action: string) =>
  `<!DOCTYPE html><html><body><form method="post" action="${action}"><input name="to" value="mallory"></form><script>document.forms[0].submit()</script></body></html>`

/** Records every `securitypolicyviolation` of the page, from before its first script runs. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__k51 = []; document.addEventListener("securitypolicyviolation", (event) => window.__k51.push(event.violatedDirective + " " + event.blockedURI), true);`,
  })
  return () => page.evaluate<string[]>("window.__k51")
}

/** Navigates to `url` (a form page that submits itself) and resolves with the status and the text of the `/api/echo` document it lands on. */
async function submitForm(page: Page, url: string): Promise<{ status: number; text: string }> {
  const answered = new Promise<number>((resolve) => {
    const off = page.session.on("Network.responseReceived", (params) => {
      if (params.type === "Document" && new URL(params.response.url).pathname === "/api/echo") {
        off()
        resolve(params.response.status)
      }
    })
  })
  const result = await page.session.send("Page.navigate", { url })
  if (result.errorText) throw new Error(`Page.navigate ${url}: ${result.errorText}`)
  const status = await answered
  const text = await page.waitFor(
    () =>
      page.evaluate<string>(
        `location.pathname === "/api/echo" && document.readyState === "complete" ? document.body.innerText : ""`,
      ),
    Boolean,
    "the /api/echo document",
  )
  return { status, text }
}

browserDescribe("K51 · security defaults", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · built with a nonce middleware`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      let other: ReturnType<typeof Bun.serve> | undefined
      const named = () => server!.origin.replace("127.0.0.1", "localhost")
      const target = { label: `${library}-k51`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewChanged(
          library,
          "k51",
          async (root) => {
            await writeDoorFiles(root, { "middleware csp": CSP_MIDDLEWARE })
            await Bun.write(join(root, "public/k51-form.html"), form("/api/echo"))
          },
          ["async", "form"],
        )
        other = Bun.serve({
          port: 0,
          hostname: "127.0.0.1",
          fetch: () =>
            new Response(form(`${named()}/api/echo`), { headers: { "content-type": "text/html; charset=utf-8" } }),
        })
      }, SERVER_TIMEOUT)
      afterAll(() => void other?.stop(true))

      browserTest("every answer carries the three security headers", target, async () => {
        const html = { headers: { accept: "text/html" } }
        const answers = await Promise.all([
          fetch(`${server!.origin}/`, html),
          fetch(`${server!.origin}/about`, html),
          fetch(`${server!.origin}/_hamur/fn/${doorId("loadForm")}`),
          fetch(`${server!.origin}/api/hello`),
          fetch(`${server!.origin}/k51-form.html`),
          fetch(`${server!.origin}/missing`, html),
          fetch(`${server!.origin}/api/missing`),
        ])
        expect(answers.map((response) => response.status)).toEqual([200, 200, 200, 200, 200, 404, 404])
        for (const response of answers) {
          await response.arrayBuffer()
          for (const [name, value] of Object.entries(SECURITY))
            expect(`${response.url} ${name}: ${response.headers.get(name)}`).toBe(`${response.url} ${name}: ${value}`)
        }
      })

      browserTest(
        "with script-src 'nonce-<N>' 'strict-dynamic' the page hydrates and navigates with no securitypolicyviolation",
        target,
        async (page) => {
          const violations = await watchViolations(page)
          const document = await fetch(`${server!.origin}/`, { headers: { accept: "text/html" } })
          const nonce = document.headers.get("content-security-policy")?.match(/'nonce-([^']+)'/)?.[1]
          expect(nonce).toBeDefined()
          expect(await document.text()).toContain(`<meta property="csp-nonce" nonce="${nonce}">`)

          await page.goto("/")
          await page.waitForPage("Home", "/")
          await page.click("About")
          await page.waitForPage("About", "/about")
          expect(page.documents).toHaveLength(1)
          expect(await violations()).toEqual([])
          const meta = await page.evaluate<{ property: number; attribute: string | null; content: string | null }>(
            `(() => { const meta = document.querySelector('meta[property="csp-nonce"]'); return { property: meta.nonce.length, attribute: meta.getAttribute("nonce"), content: meta.getAttribute("content") }; })()`,
          )
          expect(meta).toEqual({ property: 24, attribute: "", content: null })

          await page.goto("/async")
          await page.waitForText("Async: from-api")
          expect(await page.evaluate("window.marker")).toBe(1)
          expect(
            await page.evaluate(
              `[...document.head.querySelectorAll("script")].filter((node) => node.textContent.includes("window.marker=1")).length`,
            ),
          ).toBe(1)
          expect(await violations()).toEqual([])
          expect(page.problems()).toEqual([])

          await page.evaluate(
            `setTimeout(() => { try { window.__k51Eval = eval("1"); } catch { window.__k51Eval = "blocked"; } })`,
          )
          await page.waitFor(violations, (list) => list.length === 1, "the control violation of eval under the policy")
          expect(await violations()).toEqual(["script-src eval"])
          expect(await page.evaluate("window.__k51Eval")).toBe("blocked")
        },
      )

      browserTest(
        "a form on a second origin posting to /api/echo gets 403, the same form on the app's origin 200",
        target,
        async (page) => {
          const crossSite = await submitForm(page, `http://127.0.0.1:${other!.port}/`)
          expect(crossSite.status).toBe(403)
          expect(crossSite.text).toContain("403")
          const sameOrigin = await submitForm(page, `${named()}/k51-form.html`)
          expect(sameOrigin.status).toBe(200)
          expect(sameOrigin.text).toContain('"posted"')
        },
      )
    })
  }
})

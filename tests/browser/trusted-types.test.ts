import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const INLINE = "window.ttInline=1"
const INLINE_HASH = `'sha256-${new Bun.CryptoHasher("sha256").update(INLINE).digest("base64")}'`
const POLICIES: Record<string, string> = {
  react: "hamur",
  preact: "hamur",
  vue: "hamur vue",
  svelte: "hamur svelte-trusted-html",
  html: "hamur",
}

const SCRIPT_PAGES: Record<string, Record<string, string>> = {
  react: {
    "app/pages/tt.tsx": `import { Link } from "@hamur/adapter-react";

export default function Tt() {
  return (
    <main>
      <h1>TT start</h1>
      <Link to="/tt-scripts">TT scripts</Link>
      <Link to="/tt-react-script">TT react script</Link>
    </main>
  );
}
`,
    "app/pages/tt-scripts.tsx": `import { useHead } from "@hamur/adapter-react";

export default function TtScripts() {
  useHead({ script: [{ innerHTML: ${JSON.stringify(INLINE)} }, { src: "/tt.js" }] });
  return (
    <main>
      <h1>TT scripts</h1>
    </main>
  );
}
`,
    "app/pages/tt-react-script.tsx": `export default function TtReactScript() {
  return (
    <main>
      <h1>TT react script</h1>
      <script>{"window.reactScript=1"}</script>
    </main>
  );
}
`,
  },
  html: {
    "app/pages/tt.ts": `import { Link } from "@hamur/adapter-html";

export default function Tt(): string {
  return \`<main><h1>TT start</h1>\${Link({ to: "/tt-scripts", children: "TT scripts" })}</main>\`;
}
`,
    "app/pages/tt-scripts.ts": `import { useHead } from "@hamur/adapter-html";

export default function TtScripts(): string {
  useHead({ script: [{ innerHTML: ${JSON.stringify(INLINE)} }, { src: "/tt.js" }] });
  return "<main><h1>TT scripts</h1></main>";
}
`,
  },
}

/** Records every `securitypolicyviolation` of the page, from before its first script runs. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__csp = []; document.addEventListener("securitypolicyviolation", (event) => window.__csp.push(event.violatedDirective + " " + event.blockedURI + " " + event.sample), true);`,
  })
  return () => page.evaluate<string[]>("window.__csp")
}

browserDescribe("server.csp.trustedTypes", () => {
  for (const library of ["react", "preact", "vue", "svelte", "html"]) {
    describe(`conformance-${library} · require-trusted-types-for 'script'`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      const target = {
        label: `${library}-trusted-types`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      beforeAll(async () => {
        server = await previewChanged(library, "trusted-types", async (root) => {
          await editFile(root, "hamur.config.ts", (source) =>
            source.replace(
              "export default defineConfig(() => ({",
              `export default defineConfig(() => ({\n  server: { csp: { trustedTypes: true, directives: { "script-src": ["'self'", ${JSON.stringify(INLINE_HASH)}] } } },`,
            ),
          )
          for (const [file, content] of Object.entries(SCRIPT_PAGES[library] ?? {}))
            await Bun.write(join(root, file), content)
          if (SCRIPT_PAGES[library]) await Bun.write(join(root, "public/tt.js"), "window.ttSrc = 1;\n")
        })
      }, SERVER_TIMEOUT)

      browserTest(
        "the document's policy requires Trusted Types and lists hamur and the library's policies",
        target,
        async () => {
          const answer = await fetch(`${server!.origin}/`, { headers: { accept: "text/html" } })
          await answer.text()
          expect(answer.headers.get("content-security-policy")).toEndWith(
            `; require-trusted-types-for 'script'; trusted-types ${POLICIES[library]}`,
          )
        },
      )

      browserTest(
        "/ loads, hydrates and navigates to /about and back with no securitypolicyviolation",
        target,
        async (page) => {
          const violations = await watchViolations(page)
          await page.goto("/")
          await page.waitForPage("Home", "/")
          await page.click("About")
          await page.waitForPage("About", "/about")
          await page.click("Home")
          await page.waitForPage("Home", "/")
          expect(page.documents).toHaveLength(1)
          expect(await violations()).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

      if (SCRIPT_PAGES[library]) {
        browserTest(
          "a client navigation to a page whose useHead adds an inline and a src script runs both with no violation",
          target,
          async (page) => {
            const violations = await watchViolations(page)
            await page.goto("/tt")
            await page.waitForPage("TT start", "/tt")
            await page.click("TT scripts")
            await page.waitForPage("TT scripts", "/tt-scripts")
            await page.waitFor(
              () => page.evaluate<number[]>("[window.ttInline, window.ttSrc]"),
              (ran) => ran[0] === 1 && ran[1] === 1,
              "both useHead scripts to run",
            )
            expect(page.documents).toHaveLength(1)
            expect(await violations()).toEqual([])
            expect(page.problems()).toEqual([])
          },
        )
      }

      if (library === "react") {
        browserTest(
          "a <script> element React renders on the client is blocked: react-dom writes its markup to innerHTML as a string",
          target,
          async (page) => {
            const violations = await watchViolations(page)
            await page.goto("/tt")
            await page.waitForPage("TT start", "/tt")
            await page.click("TT react script")
            const seen = await page.waitFor(violations, (list) => list.length > 0, "a Trusted Types violation")
            expect(seen.join("\n")).toMatch(/^require-trusted-types-for .*Element innerHTML\|<script>/m)
            expect(await page.evaluate("window.reactScript")).toBeUndefined()
          },
        )
      }
    })
  }
})

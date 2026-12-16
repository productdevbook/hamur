import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  editFile,
  previewChanged,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../packages/hamur/src/config/use.ts"))

const INJECT_PAGE = `export default function Inject() {
  return (
    <main>
      <h1>Inject</h1>
      <div dangerouslySetInnerHTML={{ __html: "<script>window.injected = 1</script>" }} />
    </main>
  );
}
`

/** Records every `securitypolicyviolation` of the page, from before its first script runs. */
async function watchViolations(page: Page): Promise<() => Promise<string[]>> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
    source: `window.__csp = []; document.addEventListener("securitypolicyviolation", (event) => window.__csp.push(event.violatedDirective + " " + event.blockedURI), true);`,
  })
  return () => page.evaluate<string[]>("window.__csp")
}

browserDescribe("server.csp in auto mode", () => {
  for (const library of ["react", "html"]) {
    describe(`conformance-${library} · script-src 'self', /about prerendered`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      const target = { label: `${library}-csp`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      beforeAll(async () => {
        server = await previewChanged(library, "csp", async (root) => {
          await editFile(root, "hamur.config.ts", (source) =>
            source
              .replace(
                "export default defineConfig(() => ({",
                "export default defineConfig(() => ({\n  server: { csp: {} },",
              )
              .replace("routeRules: {", `routeRules: { "/about": { prerender: true }, "/csp-inject": { swr: 60 },`),
          )
          if (library === "react") await Bun.write(join(root, "app/pages/csp-inject.tsx"), INJECT_PAGE)
        })
      }, SERVER_TIMEOUT)

      browserTest(
        "an SSR page has a nonce header, the prerendered page a meta of hashes and frame-ancestors in its header",
        target,
        async () => {
          const html = { headers: { accept: "text/html" } }
          const home = await fetch(`${server!.origin}/`, html)
          const policy = home.headers.get("content-security-policy")!
          const nonce = policy.match(/script-src 'self' 'nonce-([^']+)' 'strict-dynamic'/)![1]
          expect(await home.text()).toContain(`<meta property="csp-nonce" nonce="${nonce}">`)
          expect(policy).toContain("frame-ancestors 'self'")

          const about = await fetch(`${server!.origin}/about`, html)
          expect(about.headers.get("content-security-policy")).toBe("frame-ancestors 'self'")
          const text = await about.text()
          const meta = text
            .match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/)![1]!
            .replaceAll("&#39;", "'")
          expect(meta).toMatch(
            /^default-src 'self'; script-src 'self' 'sha256-[^;]*; style-src 'self' 'unsafe-inline'; img-src 'self' data:; object-src 'none'; base-uri 'self'$/,
          )
          expect(text).not.toContain("nonce")
        },
      )

      browserTest(
        "the SSR page and the prerendered page hydrate and navigate with no securitypolicyviolation",
        target,
        async (page) => {
          const violations = await watchViolations(page)
          await page.goto("/")
          await page.waitForPage("Home", "/")
          await page.click("About")
          await page.waitForPage("About", "/about")
          expect(page.documents).toHaveLength(1)
          await page.goto("/about")
          await page.waitForPage("About", "/about")
          await page.click("Home")
          await page.waitForPage("Home", "/")
          expect(page.documents).toHaveLength(2)
          expect(await violations()).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )

      if (library === "react") {
        browserTest(
          "a script written through dangerouslySetInnerHTML on a hash page gets no hash and is blocked",
          target,
          async (page) => {
            const answer = await fetch(`${server!.origin}/csp-inject`, { headers: { accept: "text/html" } })
            expect(answer.headers.get("content-security-policy")).toContain("'sha256-")
            await answer.text()
            const violations = await watchViolations(page)
            await page.goto("/csp-inject")
            await page.waitForPage("Inject", "/csp-inject")
            expect(await page.evaluate("window.injected")).toBeUndefined()
            expect(await violations()).toEqual(["script-src-elem inline"])
          },
        )
      }
    })
  }
})

const STYLE_FILES: Record<string, string> = {
  "app/assets/global.css": `body { margin: 3px; }\n`,
  "app/assets/about.css": `.about-only { color: rgb(1, 2, 3); }\n`,
  "app/plugins/css-global.ts": `import "../assets/global.css";\nimport { definePlugin } from "hamur/app";\n\nexport default definePlugin(() => {});\n`,
}

const STYLE_PAGES: Record<string, Record<string, string>> = {
  react: {
    "app/pages/css-about.tsx": `import "../assets/about.css";\n\nexport default function CssAbout() {\n  return <main><h1>CSS about</h1><p className="about-only">Only about</p></main>;\n}\n`,
    "app/pages/css-alt.tsx": `export default function CssAlt() {\n  return <main><h1>CSS alt</h1></main>;\n}\n`,
  },
  vue: {
    "app/pages/css-about.vue": `<script setup lang="ts">\nimport "../assets/about.css";\n</script>\n\n<template>\n  <main><h1>CSS about</h1><p class="about-only">Only about</p></main>\n</template>\n`,
    "app/pages/css-alt.vue": `<template>\n  <main><h1>CSS alt</h1></main>\n</template>\n`,
  },
}

const STYLED = `(() => {
  const only = document.querySelector("#__hamur .about-only");
  return { margin: getComputedStyle(document.body).marginTop, only: only && getComputedStyle(only).color };
})()`

browserDescribe("style nonces", () => {
  for (const library of ["react", "vue"]) {
    describe(`conformance-${library} · style-src with the nonce only`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      const target = {
        label: `${library}-csp-style`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      beforeAll(async () => {
        server = await previewChanged(library, "csp-style", async (root) => {
          await editFile(root, "hamur.config.ts", (source) =>
            source.replace(
              "export default defineConfig(() => ({",
              `export default defineConfig(() => ({\n  server: { csp: { mode: "nonce", directives: { "style-src": [] } } },`,
            ),
          )
          for (const [file, source] of Object.entries({ ...STYLE_FILES, ...STYLE_PAGES[library] }))
            await Bun.write(join(root, file), source)
        })
      }, SERVER_TIMEOUT)

      browserTest("style-src is the nonce alone and every stylesheet link carries it", target, async () => {
        const answer = await fetch(`${server!.origin}/css-about`, { headers: { accept: "text/html" } })
        const nonce = answer.headers.get("content-security-policy")!.match(/style-src 'nonce-([^']+)'(;|$)/)![1]
        const links = (await answer.text()).match(/<link rel="stylesheet"[^>]*>/g)!
        expect(links.length).toBeGreaterThanOrEqual(2)
        for (const link of links) expect(link).toContain(` nonce="${nonce}"`)
      })

      browserTest(
        "a client navigation that adds route CSS shows the styled page with no securitypolicyviolation",
        target,
        async (page) => {
          const violations = await watchViolations(page)
          await page.goto("/css-alt")
          await page.waitForPage("CSS alt", "/css-alt")
          expect(await page.evaluate(STYLED)).toEqual({ margin: "3px", only: null })
          await page.evaluate(`(() => {
          const link = document.createElement("a");
          link.href = "/css-about";
          document.body.append(link);
          link.click();
          link.remove();
        })()`)
          await page.waitForPage("CSS about", "/css-about")
          expect(await page.evaluate(STYLED)).toEqual({ margin: "3px", only: "rgb(1, 2, 3)" })
          expect(page.documents).toHaveLength(1)
          expect(await violations()).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})

const integrityOf = (tag: string) => tag.match(/ integrity="([^"]+)"/)?.[1]

browserDescribe("build.sri", () => {
  describe("conformance-react · server.csp in hash mode, build.sri implied", () => {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    const target = { label: "react-sri-hash", origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      server = await previewChanged("react", "sri-hash", async (root) => {
        await editFile(root, "hamur.config.ts", (source) =>
          source.replace(
            "export default defineConfig(() => ({",
            `export default defineConfig(() => ({\n  server: { csp: { mode: "hash" } },`,
          ),
        )
      })
    }, SERVER_TIMEOUT)

    browserTest(
      "the policy lists the entry's digest with 'strict-dynamic', and the page hydrates and navigates in Chromium with no securitypolicyviolation",
      target,
      async (page) => {
        const answer = await fetch(`${server!.origin}/`, { headers: { accept: "text/html" } })
        const scriptSrc = answer.headers
          .get("content-security-policy")!
          .split("; ")
          .find((directive) => directive.startsWith("script-src "))!
          .split(" ")
        const html = await answer.text()
        const entry = integrityOf(html.match(/<script type="module"[^>]*>/)![0])!
        expect(entry).toStartWith("sha384-")
        expect(scriptSrc).toContain(`'${entry}'`)
        expect(scriptSrc).toContain("'strict-dynamic'")
        for (const [tag] of html.matchAll(/<link rel="modulepreload"[^>]*>/g))
          expect(scriptSrc).toContain(`'${integrityOf(tag)}'`)

        const violations = await watchViolations(page)
        await page.goto("/")
        await page.waitForPage("Home", "/")
        await page.click("About")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
        expect(await violations()).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })

  describe("tests/fixtures/basic-react · build.sri", () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const target = { label: "basic-react-sri", origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      server = await previewFixture("basic-react", "sri", async (root) => {
        await Bun.write(
          join(root, "hamur.config.ts"),
          `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react", build: { sri: "sha384" } }));\n`,
        )
      })
    }, SERVER_TIMEOUT)

    browserTest(
      "the import map's integrity covers the About chunk it does not map, and the page hydrates and navigates with no integrity error",
      target,
      async (page) => {
        const manifest = (await Bun.file(join(server!.root, ".output/server/manifest.json")).json()) as {
          importMap: Record<string, string>
          integrity: Record<string, string>
          routes: Record<string, { js: string[] }>
        }
        const about = manifest.routes.about!.js.at(-1)!
        expect(Object.values(manifest.importMap)).not.toContain(about)
        const html = await (await fetch(`${server!.origin}/`, { headers: { accept: "text/html" } })).text()
        const map = JSON.parse(/<script type="importmap"[^>]*>(.*?)<\/script>/s.exec(html)![1]!) as {
          integrity: Record<string, string>
        }
        expect(map.integrity[about]).toBe(manifest.integrity[about]!)

        await page.goto("/")
        await page.waitForPage("Home", "/")
        await page.click("About")
        await page.waitForPage("About", "/about")
        expect(page.documents).toHaveLength(1)
        expect(page.console.filter((entry) => entry.text.includes("integrity"))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })

  describe("conformance-react · one byte changed in a served chunk", () => {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    let chunk = ""
    const target = { label: "react-sri-tamper", origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      server = await previewChanged("react", "sri-tamper", async (root) => {
        // the chunk is changed after start, and a static route serves the bytes it read then
        await editFile(root, "hamur.config.ts", (source) =>
          source.replace(
            "export default defineConfig(() => ({",
            `export default defineConfig(() => ({\n  build: { sri: "sha384" },\n  server: { staticRoutesMax: 0 },`,
          ),
        )
      })
      const manifest = (await Bun.file(join(server.root, ".output/server/manifest.json")).json()) as {
        routes: Record<string, { js: string[] }>
      }
      chunk = manifest.routes.about!.js.at(-1)!
      await editFile(server.root, join(".output/public", chunk), (source) => source.replace("About", "Abort"))
    }, SERVER_TIMEOUT)

    browserTest("the browser refuses the chunk and never runs its code", target, async (page) => {
      await page.goto("/")
      await page.waitForPage("Home", "/")
      await page.click("About")
      const file = chunk.split("/").at(-1)!
      await page.waitFor(
        async () => page.console.filter((entry) => entry.text.includes("integrity") && entry.text.includes(file)),
        (found) => found.length > 0,
        `a console error refusing ${file} for its integrity`,
      )
      await page.waitFor(
        () => page.heading(),
        (heading) => heading === "About",
        "the server-rendered About heading",
      )
      expect(await page.evaluate<string>("document.title")).not.toContain("Abort")
      expect(await page.text()).not.toContain("Abort")
    })
  })
})

/** Clicks the button `id` until its count leaves 0, which only a hydrated island does. */
const waitIslandHydrated = (page: Page, id: string) =>
  page.waitFor(
    () =>
      page.evaluate<string | null>(
        `(() => { const button = document.getElementById(${JSON.stringify(id)}); if (!button) return null; button.click(); return button.textContent; })()`,
      ),
    (text) => text !== null && !text.endsWith(" 0"),
    `the ${id} island to hydrate`,
  )

browserDescribe("islands · build.sri", () => {
  describe("tests/fixtures/islands-react · server.csp in hash mode, build.sri implied", () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const target = { label: "islands-sri-hash", origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      server = await previewFixture("islands-react", "islands-sri-hash", async (root) => {
        await editFile(root, "hamur.config.ts", (source) =>
          source.replace(
            "export default defineConfig(() => ({",
            `export default defineConfig(() => ({\n  server: { csp: { mode: "hash" } },`,
          ),
        )
      })
    }, SERVER_TIMEOUT)

    browserTest(
      "the map's integrity names every island file, and an island page whose policy allows the map by its hash hydrates with no securitypolicyviolation",
      target,
      async (page) => {
        const manifest = (await Bun.file(join(server!.root, ".output/server/manifest.json")).json()) as {
          islands: { chunks: Record<string, { js: string[] }> }
        }
        const answer = await fetch(`${server!.origin}/directives`, { headers: { accept: "text/html" } })
        expect(answer.headers.get("content-security-policy")).toContain("'sha256-")
        const map = JSON.parse(/<script type="importmap"[^>]*>(.*?)<\/script>/s.exec(await answer.text())![1]!) as {
          imports: Record<string, string>
          integrity: Record<string, string>
        }
        for (const [key, chunk] of Object.entries(manifest.islands.chunks)) {
          expect(map.imports[`#hamur-chunk/${key}`], key).toBeUndefined()
          expect(map.integrity[chunk.js[0]!], key).toStartWith("sha384-")
        }

        const violations = await watchViolations(page)
        await page.gotoScriptFree("/directives")
        await waitIslandHydrated(page, "eager")
        await waitIslandHydrated(page, "idle")
        expect(await violations()).toEqual([])
        expect(page.console.filter((entry) => entry.text.includes("integrity"))).toEqual([])
        expect(page.problems()).toEqual([])
      },
    )
  })

  describe("tests/fixtures/islands-react · one byte changed in an island chunk", () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    let chunk = ""
    const target = { label: "islands-sri-tamper", origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      server = await previewFixture("islands-react", "islands-sri-tamper", async (root) => {
        // the chunk is changed after start, and a static route serves the bytes it read then
        await editFile(root, "hamur.config.ts", (source) =>
          source.replace(
            "export default defineConfig(() => ({",
            `export default defineConfig(() => ({\n  build: { sri: "sha384" },\n  server: { staticRoutesMax: 0 },`,
          ),
        )
      })
      const manifest = (await Bun.file(join(server.root, ".output/server/manifest.json")).json()) as {
        islands: { chunks: Record<string, { js: string[] }> }
      }
      chunk = manifest.islands.chunks["islands/Eager"]!.js[0]!
      await editFile(server.root, join(".output/public", chunk), (source) => source.replace('"eager"', '"eagre"'))
    }, SERVER_TIMEOUT)

    browserTest(
      "the browser refuses the tampered island's chunk, the island keeps its server HTML, and an untampered island hydrates",
      target,
      async (page) => {
        await page.gotoScriptFree("/directives")
        const file = chunk.split("/").at(-1)!
        await page.waitFor(
          async () => page.console.filter((entry) => entry.text.includes("integrity") && entry.text.includes(file)),
          (found) => found.length > 0,
          `a console error refusing ${file} for its integrity`,
        )
        await waitIslandHydrated(page, "idle")
        expect(await page.evaluate<boolean>(`document.getElementById("eagre") === null`)).toBe(true)
        await page.evaluate(`document.getElementById("eager").click()`)
        await Bun.sleep(200)
        expect(await page.evaluate<string>(`document.getElementById("eager").textContent`)).toBe("eager 0")
      },
    )
  })
})

browserDescribe("conformance-angular · server.csp.trustedTypes", () => {
  let server: Awaited<ReturnType<typeof previewChanged>> | undefined
  const target = { label: "angular-csp", origin: () => server!.origin, output: () => server?.output() ?? "" }

  beforeAll(async () => {
    server = await previewChanged(
      "angular",
      "csp",
      async (root) => {
        await editFile(root, "hamur.config.ts", (source) =>
          source.replace(
            "export default defineConfig(() => ({",
            "export default defineConfig(() => ({\n  server: { csp: { trustedTypes: true } },",
          ),
        )
      },
      ["nested"],
    )
  }, SERVER_TIMEOUT)

  browserTest("every inline <style> and <script> Angular writes carries the request's nonce", target, async () => {
    const answer = await fetch(`${server!.origin}/nested`, { headers: { accept: "text/html" } })
    const policy = answer.headers.get("content-security-policy")!
    expect(policy).toEndWith("; require-trusted-types-for 'script'; trusted-types hamur angular angular#unsafe-bypass")
    const nonce = policy.match(/script-src 'self' 'nonce-([^']+)' 'strict-dynamic'/)![1]
    const html = await answer.text()
    const root = html.match(/<div id="__hamur">([\s\S]*?)<\/div><script/)![1]!
    const tags = [...html.matchAll(/<style ng-app-id="hamur"[^>]*>/g), ...root.matchAll(/<script\b[^>]*>/g)].map(
      ([tag]) => tag,
    )
    expect(tags.length).toBeGreaterThanOrEqual(3)
    for (const tag of tags) expect(tag).toContain(` nonce="${nonce}"`)
  })

  browserTest(
    "/nested hydrates with CSP_NONCE from the DOM, writes no ngCspNonce and navigates to /nested/child with no securitypolicyviolation",
    target,
    async (page) => {
      const violations = await watchViolations(page)
      await page.goto("/nested")
      await page.waitForText("Parent")
      await page.click("Child")
      await page.waitFor(
        async () => [(await page.text()).split("\n").filter((line) => line === "Child").length, await page.path()],
        ([children, path]) => children === 2 && path === "/nested/child",
        "the child page",
      )
      expect(await page.evaluate(`document.querySelectorAll("[ngCspNonce], [ngcspnonce]").length`)).toBe(0)
      expect(page.documents).toHaveLength(1)
      expect(await violations()).toEqual([])
      expect(page.problems()).toEqual([])
    },
  )
})

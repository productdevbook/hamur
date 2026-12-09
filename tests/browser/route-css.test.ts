import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, LIBRARIES, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"

const GLOBAL_CSS = `body { margin: 3px; }\n`
const MAIN_CSS = `h1 { color: rgb(102, 51, 153); }\nbody { font-family: monospace; }\n`
const ABOUT_CSS = `.about-only { color: rgb(1, 2, 3); }\n`
const PLUGIN = `import "../assets/global.css";\nimport { definePlugin } from "hamur/app";\n\nexport default definePlugin(() => {});\n`

const body = (title: string, klass: "class" | "className") =>
  `<main><h1>${title}</h1><p ${klass}="about-only">Only about</p></main>`

function jsxFiles(klass: "class" | "className", children: string, childrenType: string): Record<string, string> {
  return {
    "app/layouts/styled.tsx": `import "../assets/main.css";\n\nexport default function Styled(props: { children?: ${childrenType} }) {\n  return <div>{${children}}</div>;\n}\n`,
    "app/pages/css-about.tsx": `import "../assets/about.css";\n\nexport const meta = { layout: "styled" };\n\nexport default function CssAbout() {\n  return ${body("CSS about", klass)};\n}\n`,
    "app/pages/css-alt.tsx": `export default function CssAlt() {\n  return ${body("CSS alt", klass)};\n}\n`,
  }
}

const FILES: Record<string, Record<string, string>> = {
  react: jsxFiles("className", "props.children", `import("react").ReactNode`),
  preact: jsxFiles("class", "props.children", `import("preact").ComponentChildren`),
  solid: jsxFiles("class", "props.children", `import("@solidjs/web").JSX.Element`),
  vue: {
    "app/layouts/styled.vue": `<script setup lang="ts">\nimport "../assets/main.css";\n</script>\n\n<template>\n  <div><slot /></div>\n</template>\n`,
    "app/pages/css-about.vue": `<script lang="ts">\nexport const meta = { layout: "styled" };\n</script>\n\n<script setup lang="ts">\nimport "../assets/about.css";\n</script>\n\n<template>\n  ${body("CSS about", "class")}\n</template>\n`,
    "app/pages/css-alt.vue": `<template>\n  ${body("CSS alt", "class")}\n</template>\n`,
  },
  svelte: {
    "app/layouts/styled.svelte": `<script lang="ts">\n  import type { Snippet } from "svelte";\n  import "../assets/main.css";\n\n  let { children }: { children?: Snippet } = $props();\n</script>\n\n<div>{@render children?.()}</div>\n`,
    "app/pages/css-about.svelte": `<script module>\n  export const meta = { layout: "styled" };\n</script>\n\n<script lang="ts">\n  import "../assets/about.css";\n</script>\n\n${body("CSS about", "class")}\n`,
    "app/pages/css-alt.svelte": `${body("CSS alt", "class")}\n`,
  },
  angular: {
    "app/layouts/styled.ts": `import "../assets/main.css";\nimport { Component } from "@angular/core";\nimport { Outlet } from "@hamur/adapter-angular";\n\n@Component({ imports: [Outlet], template: "<div><hamur-outlet /></div>" })\nexport default class Styled {}\n`,
    "app/pages/css-about.ts": `import "../assets/about.css";\nimport { Component } from "@angular/core";\n\nexport const meta = { layout: "styled" };\n\n@Component({ template: ${JSON.stringify(body("CSS about", "class"))} })\nexport default class CssAbout {}\n`,
    "app/pages/css-alt.ts": `import { Component } from "@angular/core";\n\n@Component({ template: ${JSON.stringify(body("CSS alt", "class"))} })\nexport default class CssAlt {}\n`,
  },
  qwik: {
    "app/layouts/styled.tsx": `import { component$ } from "@qwik.dev/core";\nimport { Outlet } from "@hamur/adapter-qwik";\nimport "../assets/main.css";\n\nexport default component$(() => <div><Outlet /></div>);\n`,
    "app/pages/css-about.tsx": `import { component$ } from "@qwik.dev/core";\nimport "../assets/about.css";\n\nexport const meta = { layout: "styled" };\n\nexport default component$(() => ${body("CSS about", "class")});\n`,
    "app/pages/css-alt.tsx": `import { component$ } from "@qwik.dev/core";\n\nexport default component$(() => ${body("CSS alt", "class")});\n`,
  },
  html: {
    "app/layouts/styled.ts": `import "../assets/main.css";\nimport type { HtmlProps } from "@hamur/adapter-html";\n\nexport default function Styled({ children }: HtmlProps): string {\n  return \`<div>\${children ?? ""}</div>\`;\n}\n`,
    "app/pages/css-about.ts": `import "../assets/about.css";\n\nexport const meta = { layout: "styled" };\n\nexport default function CssAbout(): string {\n  return \`${body("CSS about", "class")}\`;\n}\n`,
    "app/pages/css-alt.ts": `export default function CssAlt(): string {\n  return \`${body("CSS alt", "class")}\`;\n}\n`,
  },
}

async function addCssPages(library: string, root: string): Promise<void> {
  const files: Record<string, string> = {
    "app/assets/global.css": GLOBAL_CSS,
    "app/assets/main.css": MAIN_CSS,
    "app/assets/about.css": ABOUT_CSS,
    "app/plugins/css-global.ts": PLUGIN,
    ...FILES[library],
  }
  for (const [file, source] of Object.entries(files)) await Bun.write(join(root, file), source)
}

const STYLES = `(() => {
  const h1 = document.querySelector("#__hamur main h1");
  const only = document.querySelector("#__hamur .about-only");
  const body = getComputedStyle(document.body);
  return { heading: h1?.textContent, h1: h1 && getComputedStyle(h1).color, only: only && getComputedStyle(only).color, font: body.fontFamily, margin: body.marginTop };
})()`

type Styles = { heading: string; h1: string; only: string; font: string; margin: string }

const stylesheets = (page: Page) =>
  page.evaluate<Array<{ href: string; scoped: boolean }>>(
    `[...document.querySelectorAll('link[rel="stylesheet"]')].map((link) => ({ href: link.getAttribute("href"), scoped: link.hasAttribute("data-hamur-css") }))`,
  )

async function direct(page: Page, path: string, heading: string): Promise<Styles> {
  await page.goto(path)
  await page.waitForPage(heading, path)
  return page.evaluate<Styles>(STYLES)
}

/**
 * Navigates on the client and returns the styles at the first DOM change that shows `heading` (before that frame paints) and once the page settled.
 * The old page's stylesheets go only after `update` resolves, so only a navigation that adds CSS compares `first`.
 */
async function navigate(page: Page, path: string, heading: string): Promise<{ first: Styles; settled: Styles }> {
  await page.evaluate(`(() => {
    window.__firstStyles = undefined;
    const observer = new MutationObserver(() => {
      if (document.querySelector("#__hamur main h1")?.textContent !== ${JSON.stringify(heading)}) return;
      window.__firstStyles = ${STYLES};
      observer.disconnect();
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true });
    const link = document.createElement("a");
    link.href = ${JSON.stringify(path)};
    document.body.append(link);
    link.click();
    link.remove();
  })()`)
  await page.waitForPage(heading, path)
  await page.waitFor(
    () => page.evaluate<string>(`document.readyState`),
    (state) => state === "complete",
    "the document to settle",
  )
  const first = await page.waitFor(
    () => page.evaluate<Styles | null>(`window.__firstStyles ?? null`),
    (value) => value !== null,
    `the first paint of ${path}`,
  )
  return { first: first!, settled: await page.evaluate<Styles>(STYLES) }
}

browserDescribe("CSS per route chunk", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · preview with route CSS`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(
        async () => void (server = await previewChanged(library, "route-css", (root) => addCssPages(library, root))),
        SERVER_TIMEOUT,
      )
      const target = {
        label: `${library}-route-css`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "/css-alt links only the global CSS and its h1 has the browser default colour",
        target,
        async (page) => {
          const styles = await direct(page, "/css-alt", "CSS alt")
          const links = await stylesheets(page)
          expect(links.filter((link) => link.scoped)).toEqual([])
          expect(links.filter((link) => !link.scoped)).toHaveLength(1)
          expect(styles).toMatchObject({ h1: "rgb(0, 0, 0)", only: "rgb(0, 0, 0)", margin: "3px" })
          expect(styles.font).not.toBe("monospace")
          expect(page.problems()).toEqual([])
        },
      )

      browserTest("/css-about links each stylesheet once and applies the layout and page CSS", target, async (page) => {
        const styles = await direct(page, "/css-about", "CSS about")
        const hrefs = (await stylesheets(page)).map((link) => link.href)
        expect(hrefs).toHaveLength(3)
        expect(new Set(hrefs).size).toBe(hrefs.length)
        expect(styles).toMatchObject({
          h1: "rgb(102, 51, 153)",
          only: "rgb(1, 2, 3)",
          font: "monospace",
          margin: "3px",
        })
        expect(page.problems()).toEqual([])
      })

      browserTest(
        "client navigations /css-about → /css-alt → /css-about end with the styles of a direct load, and /css-about has them from its first paint",
        target,
        async (page) => {
          const alt = await direct(page, "/css-alt", "CSS alt")
          const altLinks = await stylesheets(page)
          const about = await direct(page, "/css-about", "CSS about")
          const aboutLinks = await stylesheets(page)
          const documents = page.documents.length

          const toAlt = await navigate(page, "/css-alt", "CSS alt")
          expect(toAlt.settled).toEqual(alt)
          expect(await stylesheets(page)).toEqual(altLinks)

          const toAbout = await navigate(page, "/css-about", "CSS about")
          expect(toAbout.first).toEqual(about)
          expect(toAbout.settled).toEqual(about)
          expect(await stylesheets(page)).toEqual(aboutLinks)

          expect(page.documents).toHaveLength(documents)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})

const inlinedSheets = (page: Page) =>
  page.evaluate<Array<{ href: string; scoped: boolean }>>(
    `[...document.querySelectorAll('style[data-hamur-href]')].map((style) => ({ href: style.getAttribute("data-hamur-href"), scoped: style.hasAttribute("data-hamur-css") }))`,
  )

async function inlineConfig(root: string): Promise<void> {
  const file = join(root, "hamur.config.ts")
  const source = await Bun.file(file).text()
  await Bun.write(file, source.replace("  experimental:", "  build: { inlineStyles: 100000 },\n  experimental:"))
}

browserDescribe("inlined route CSS", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · preview with build.inlineStyles`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(
        async () =>
          void (server = await previewChanged(library, "route-css-inline", async (root) => {
            await addCssPages(library, root)
            await inlineConfig(root)
          })),
        SERVER_TIMEOUT,
      )
      const target = {
        label: `${library}-route-css-inline`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "/css-about writes every sheet as a <style>, and a navigation away adds no <link> and removes the route's <style> but not the global one",
        target,
        async (page) => {
          const about = await direct(page, "/css-about", "CSS about")
          expect(await stylesheets(page)).toEqual([])
          const sheets = await inlinedSheets(page)
          expect(sheets.filter((sheet) => sheet.scoped)).toHaveLength(2)
          expect(sheets.filter((sheet) => !sheet.scoped)).toHaveLength(1)
          expect(about).toMatchObject({
            h1: "rgb(102, 51, 153)",
            only: "rgb(1, 2, 3)",
            font: "monospace",
            margin: "3px",
          })
          const documents = page.documents.length

          const toAlt = await navigate(page, "/css-alt", "CSS alt")
          expect(toAlt.settled).toMatchObject({ h1: "rgb(0, 0, 0)", only: "rgb(0, 0, 0)", margin: "3px" })
          expect(await stylesheets(page)).toEqual([])
          expect(await inlinedSheets(page)).toEqual(sheets.filter((sheet) => !sheet.scoped))

          const back = await navigate(page, "/css-about", "CSS about")
          expect(back.settled).toEqual(about)
          expect(page.documents).toHaveLength(documents)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})

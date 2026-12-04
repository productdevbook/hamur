import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFile, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>`

const PAGES: Record<string, [string, string]> = {
  react: [
    "asset-url.tsx",
    `export default function Page() {\n  const href = new URL("../logo.svg", import.meta.url).href;\n  return (\n    <main>\n      <h1>Asset URL</h1>\n      <p id="href">{href}</p>\n    </main>\n  );\n}\n`,
  ],
  vue: [
    "asset-url.vue",
    `<script setup lang="ts">\nconst href = new URL("../logo.svg", import.meta.url).href;\n</script>\n\n<template>\n  <main>\n    <h1>Asset URL</h1>\n    <p id="href">{{ href }}</p>\n  </main>\n</template>\n`,
  ],
}

async function addPage(library: string, root: string): Promise<void> {
  const [file, source] = PAGES[library]!
  await Bun.write(join(root, "app/logo.svg"), SVG)
  await Bun.write(join(root, "app/pages", file), source)
  await editFile(root, "hamur.config.ts", (config) =>
    config.replace("routeRules: {", 'routeRules: { "/asset-url": { prerender: false },'),
  )
}

browserDescribe("new URL(…, import.meta.url)", () => {
  for (const library of Object.keys(PAGES)) {
    for (const mode of ["dev", "preview"] as const) {
      describe(`conformance-${library} · ${mode}`, () => {
        let server: Awaited<ReturnType<typeof dev>> | undefined
        beforeAll(async () => {
          const prepare = (root: string) => addPage(library, root)
          server = mode === "dev" ? await dev(library, prepare) : await previewChanged(library, "asset-url", prepare)
        }, SERVER_TIMEOUT)
        const target = {
          label: `${library}-${mode}-asset-url`,
          origin: () => server!.origin,
          output: () => server?.output() ?? "",
        }

        browserTest(
          ".href is the same in the server HTML and after hydration, without a mismatch",
          target,
          async (page) => {
            const served = await (await fetch(`${server!.origin}/asset-url`)).text()
            const fromServer = /<p id="href">([^<]+)<\/p>/.exec(served)?.[1]
            expect(fromServer).toMatch(
              new RegExp(`^${server!.origin.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}/_hamur/logo-[0-9a-z]+\\.svg$`),
            )
            await page.goto("/asset-url")
            expect(await page.heading()).toBe("Asset URL")
            expect(await page.evaluate<string>(`document.getElementById("href").textContent`)).toBe(fromServer!)
            expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
            expect(page.problems()).toEqual([])
          },
        )
      })
    }
  }
})

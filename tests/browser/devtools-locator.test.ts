import { afterAll, beforeAll, describe, expect } from "bun:test"
import { chmod, mkdir, mkdtemp, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { browserDescribe, browserTest, devPlayground, SERVER_TIMEOUT } from "./runner.ts"

const TOOLBAR = `document.querySelector("hamur-devtools")`
const BUTTON = `${TOOLBAR}.shadowRoot.querySelector('button[data-app="locator"]')`
const CANVAS = `${TOOLBAR}.shadowRoot.querySelector('div[data-app="locator"]')`
const PATH = "/locator"
const H1 = `[...document.querySelectorAll("h1")].find((heading) => heading.textContent === "Locator")`

const JSX_PAGE = `export default function Locator() {
  return (
    <main>
      <h1>Locator</h1>
    </main>
  );
}
`

/** One page per playground whose root element sits at a known line and column. */
const PAGES: Record<string, { file: string; source: string; line: number; column: number }> = {
  react: { file: "locator.tsx", source: JSX_PAGE, line: 3, column: 5 },
  preact: { file: "locator.tsx", source: JSX_PAGE, line: 3, column: 5 },
  solid: { file: "locator.tsx", source: JSX_PAGE, line: 3, column: 5 },
  vue: {
    file: "locator.vue",
    source: `<template>\n  <main>\n    <h1>Locator</h1>\n  </main>\n</template>\n`,
    line: 2,
    column: 3,
  },
  svelte: { file: "locator.svelte", source: `<main>\n  <h1>Locator</h1>\n</main>\n`, line: 1, column: 1 },
}

/** An editor named `code` that appends its arguments to a log, standing in for the spawn the route makes. */
async function fakeEditor(library: string): Promise<{ command: string; log: string; dir: string }> {
  const dir = await mkdtemp(join(tmpdir(), `hamur-locator-${library}-`))
  const log = join(dir, "opened.log")
  const command = join(dir, "bin", "code")
  await mkdir(join(dir, "bin"))
  await writeFile(command, `#!/bin/sh\nprintf '%s\\n' "$*" >> "${log}"\n`)
  await chmod(command, 0o755)
  return { command, log, dir }
}

const withLocatorPage = (library: string) => async (root: string) => {
  const page = PAGES[library]!
  await Bun.write(join(root, "app/pages", page.file), page.source)
}

/** The locator app outlines the element under the pointer with its component file, opens it on click, and outlines islands. */
browserDescribe("devtools locator", () => {
  for (const library of Object.keys(PAGES)) {
    describe(`apps/playground/${library} · dev`, () => {
      const expected = PAGES[library]!
      const location = `app/pages/${expected.file}`
      let server: Awaited<ReturnType<typeof devPlayground>>
      let editor: Awaited<ReturnType<typeof fakeEditor>>
      beforeAll(async () => {
        editor = await fakeEditor(library)
        const previous = process.env.HAMUR_EDITOR
        process.env.HAMUR_EDITOR = editor.command
        try {
          server = await devPlayground(library, withLocatorPage(library))
        } finally {
          if (previous === undefined) delete process.env.HAMUR_EDITOR
          else process.env.HAMUR_EDITOR = previous
        }
      }, SERVER_TIMEOUT)
      afterAll(async () => {
        await server?.stop()
        if (editor) await rm(editor.dir, { recursive: true, force: true })
      })
      const target = {
        label: `${library}-devtools-locator`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "the dev server HTML carries the attribute, the page hydrates without a mismatch, a pointer outlines the root with its file and a click opens it at the line and column",
        target,
        async (page) => {
          const html = await (await fetch(`${server.origin}${PATH}`)).text()
          expect(html).toContain(`data-hamur-src="${location}:${expected.line}:${expected.column}"`)

          await page.goto(PATH)
          await page.waitFor(
            () => page.heading(),
            (heading) => heading === "Locator",
            "the page",
          )
          await page.waitFor(
            () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
            (count) => count === 1,
            "the toolbar",
          )
          await page.settle()
          expect(await page.evaluate<string>(`${H1}.parentElement.getAttribute("data-hamur-src")`)).toBe(
            `${location}:${expected.line}:${expected.column}`,
          )

          await page.evaluate(`${BUTTON}.click()`)
          await page.waitFor(
            () => page.evaluate<number>(`${CANVAS}.querySelectorAll("button[data-mode]").length`),
            (count) => count === 2,
            "the inspect bar",
          )
          await page.evaluate(`${H1}.dispatchEvent(new PointerEvent("pointermove", { bubbles: true }))`)
          const outlined = await page.waitFor(
            () => page.evaluate<string>(`${CANVAS}.querySelector("[data-file]")?.dataset.file ?? ""`),
            (file) => file === location,
            "the outline",
          )
          expect(outlined).toBe(location)
          expect(await page.evaluate<string>(`${CANVAS}.querySelector("[data-file]").textContent`)).toBe(
            `${location}:${expected.line}`,
          )
          expect(await page.evaluate<string>(`${CANVAS}.querySelector("[data-file]").dataset.column`)).toBe(
            String(expected.column),
          )

          await page.evaluate(`${H1}.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }))`)
          const opened = await page.waitFor(
            () =>
              Bun.file(editor.log)
                .text()
                .catch(() => ""),
            (text) => text.includes(`${location}:${expected.line}:${expected.column}`),
            "the editor spawn",
          )
          expect(opened.trim().split("\n")).toEqual([
            expect.stringMatching(
              new RegExp(`^-g .*/${location.replace(".", "\\.")}:${expected.line}:${expected.column}$`),
            ),
          ])
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "the island view outlines each island with its component name and hydration directive",
        target,
        async (page) => {
          await page.goto(PATH)
          await page.waitFor(
            () => page.heading(),
            (heading) => heading === "Locator",
            "the page",
          )
          await page.waitFor(
            () => page.evaluate<number>(`document.querySelectorAll("hamur-devtools").length`),
            (count) => count === 1,
            "the toolbar",
          )
          await page.settle()
          await page.evaluate(`(() => {
          for (const [component, on] of [["#hamur-chunk/islands/Counter", "visible"], ["#hamur-chunk/islands/Eager", null]]) {
            const island = document.createElement("hamur-island");
            island.setAttribute("component", component);
            if (on) island.setAttribute("on", on);
            island.append(Object.assign(document.createElement("button"), { textContent: "island" }));
            document.body.append(island);
          }
        })()`)
          await page.evaluate(`${BUTTON}.click()`)
          await page.waitFor(
            () => page.evaluate<number>(`${CANVAS}.querySelectorAll("button[data-mode]").length`),
            (count) => count === 2,
            "the inspect bar",
          )
          await page.evaluate(`${CANVAS}.querySelector('button[data-mode="islands"]').click()`)
          const read = (name: string) =>
            page.evaluate<string>(`${CANVAS}.querySelector('[data-island="${name}"]')?.dataset.directive ?? ""`)
          await page.waitFor(
            () => read("Counter"),
            (directive) => directive === "visible",
            "the Counter outline",
          )
          expect(await read("Eager")).toBe("load")
          expect(await page.evaluate<string>(`${CANVAS}.querySelector('[data-island="Counter"]').textContent`)).toBe(
            "Counter · visible",
          )
          expect(await page.evaluate<number>(`${CANVAS}.querySelectorAll("[data-file]").length`)).toBe(0)
        },
      )
    })
  }
})

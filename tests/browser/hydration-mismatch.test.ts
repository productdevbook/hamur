import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, LIBRARIES, SERVER_TIMEOUT, type Page } from "./runner.ts"
import { diagnostic } from "../../packages/hamur/src/shared/diagnostics/index.ts"

const JSX_CLOCK = `export const meta = { layout: false };

export default function Clock() {
  return (
    <main>
      <h1>Clock</h1>
      <p>{Date.now()}</p>
    </main>
  );
}
`

// Solid keeps the server's text while it hydrates and reports only a node it cannot find, so its page differs in structure.
const SOLID_CLOCK = `export const meta = { layout: false };

export default function Clock() {
  return (
    <main>
      <h1>Clock</h1>
      {typeof window !== "undefined" ? <p>{Date.now()}</p> : null}
    </main>
  );
}
`

/** One page per library whose first render differs between the server and the browser. */
const CLOCK: Record<string, { file: string; source: string }> = {
  react: { file: "app/pages/clock.tsx", source: JSX_CLOCK },
  preact: { file: "app/pages/clock.tsx", source: JSX_CLOCK },
  solid: { file: "app/pages/clock.tsx", source: SOLID_CLOCK },
  vue: {
    file: "app/pages/clock.vue",
    source: `<script lang="ts">\nexport const meta = { layout: false };\n</script>\n\n<template>\n  <main>\n    <h1>Clock</h1>\n    <p>{{ Date.now() }}</p>\n  </main>\n</template>\n`,
  },
  svelte: {
    file: "app/pages/clock.svelte",
    source: `<script module>\n  export const meta = { layout: false };\n</script>\n\n<main>\n  <h1>Clock</h1>\n  <p>{Date.now()}</p>\n</main>\n`,
  },
  html: {
    file: "app/pages/clock.ts",
    source:
      "export const meta = { layout: false };\n\nexport default function Clock(): string {\n  return `<main><h1>Clock</h1><p>${Date.now()}</p></main>`;\n}\n",
  },
}

const LINE = /^\[hamur\] hydration mismatch in (\S+) at (#__hamur(?: > [\w:()-]+)*)$/

const reportLines = (page: Page) =>
  page.console.filter((entry) => entry.text.startsWith("[hamur] hydration mismatch in ")).map((entry) => entry.text)
const counter = (page: Page) => page.evaluate<number | undefined>("window.__hamur_hydration")

/** `/client-parts` of the conformance app under `hamur dev`: the browser reads `import.meta.dev` as the server does. */
async function devOnlyStays(page: Page): Promise<void> {
  await page.goto("/client-parts")
  await page.waitForText("client-children")
  await Bun.sleep(500)
  const text = await page.text()
  expect(text).toContain("DEVONLY_MARKER_C610")
  expect(text).not.toContain("dev-fallback")
  expect(await counter(page)).toBe(0)
  expect(reportLines(page)).toEqual([])
}

/** The six adapters whose first render differs by Date.now(); the angular adapter reports what Angular itself detects, below. */
for (const library of LIBRARIES.filter((name) => name !== "angular")) {
  browserDescribe(
    `hydration mismatch report · ${library}`,
    () => {
      let server: Awaited<ReturnType<typeof dev>> | undefined
      beforeAll(
        async () =>
          void (server = await dev(library, async (root) => {
            await Bun.write(join(root, CLOCK[library]!.file), CLOCK[library]!.source)
          })),
        SERVER_TIMEOUT,
      )
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-hydration-mismatch`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "a page that renders Date.now() gives exactly one report, in the console, the terminal, the counter, the page hook and the overlay",
        target,
        async (page) => {
          await page.goto("/clock")
          await page.waitFor(
            () => counter(page),
            (count) => count === 1,
            "window.__hamur_hydration to reach 1",
          )
          await page.waitFor(
            async () => server!.output(),
            (text) =>
              /\[hamur\] HAMUR_W1241 hydration mismatch in \S+ at #__hamur.* \(clock\); see \S+\/errors\/HAMUR_W1241/.test(
                text,
              ),
            "the terminal line",
          )
          await Bun.sleep(500)
          expect(await counter(page)).toBe(1)

          const lines = reportLines(page)
          expect(lines).toHaveLength(1)
          const [, component, path] = lines[0]!.match(LINE) ?? []
          expect(component).toBeDefined()
          if (library !== "solid") expect(path!.endsWith(" > main > p")).toBe(true)

          const printed = server!.output()
          expect(printed.match(/\[hamur\] HAMUR_W1241 hydration mismatch in /g)).toHaveLength(1)
          expect(printed).toContain(
            "[hamur] " + diagnostic("HAMUR_W1241", `hydration mismatch in ${component} at ${path} (clock)`),
          )
          expect(printed).not.toContain("[browser] warn [hamur] hydration mismatch")

          const reports = await page.evaluate<
            Array<{ component: string; path: string; route?: string; server: string; client: string }>
          >("window.__hamur_devtools.hydration()")
          expect(reports.map(({ component, path, route }) => ({ component, path, route }))).toEqual([
            { component: component!, path: path!, route: "clock" },
          ])
          if (library !== "solid")
            for (const side of [reports[0]!.server, reports[0]!.client])
              expect(side).toMatch(/^<p[^>]*>.*\d{13}.*<\/p>$/)
          expect(reports[0]!.server).not.toBe(reports[0]!.client)

          const panel = await page.evaluate<{
            server: string
            client: string
            marked: number
            title: string
          } | null>(`(() => {
        const panel = document.getElementById("__hamur_hydration_panel");
        if (!panel) return null;
        return {
          server: panel.querySelector("[data-hamur-hydration-server]").textContent,
          client: panel.querySelector("[data-hamur-hydration-client]").textContent,
          marked: panel.querySelectorAll("mark").length,
          title: panel.querySelector("h2").textContent,
        };
      })()`)
          expect(panel).toEqual({
            server: reports[0]!.server,
            client: reports[0]!.client,
            marked: 2,
            title: `Hydration mismatch in ${component}`,
          })
          // One report, one panel: React's recoverable mismatch error no longer opens the error overlay as well.
          if (library === "react")
            expect(await page.evaluate<boolean>(`!document.getElementById("__hamur_overlay")`)).toBe(true)
          await page.evaluate(`document.querySelector("#__hamur_hydration_panel [data-hamur-hydration-close]").click()`)
          await page.waitFor(
            () => page.evaluate<boolean>(`!document.getElementById("__hamur_hydration_panel")`),
            Boolean,
            "the panel to close",
          )
        },
      )

      browserTest("a page without a mismatch gives no report", target, async (page) => {
        await page.goto("/bare")
        await Bun.sleep(500)
        expect(await counter(page)).toBe(0)
        expect(reportLines(page)).toEqual([])
        expect(await page.evaluate<boolean>(`!document.getElementById("__hamur_hydration_panel")`)).toBe(true)
        expect(await page.evaluate<unknown[]>("window.__hamur_devtools.hydration()")).toEqual([])
      })

      browserTest(
        "DevOnly renders its children on both sides, keeps them after hydration and gives no report",
        target,
        devOnlyStays,
      )
    },
    library,
  )
}

/**
 * Angular reuses the server's text and reports an element it cannot find. The server renders `<section>`; the script
 * `onPrehydrate` writes runs before hydration and swaps it for a `<p>`, so the browser's template expects `<section>` where the
 * DOM has `<p>` (NG0500).
 */
const ANGULAR_MISMATCH = `import { Component } from "@angular/core";
import { onPrehydrate } from "@hamur/adapter-angular";

export const meta = { layout: false };

@Component({
  template: \`<main>
    <h1>Mismatch</h1>
    <div [attr.data-hamur-p]="id"><section>mismatch-target</section></div>
  </main>\`,
})
export default class Mismatch {
  readonly id = onPrehydrate((el) => {
    el.innerHTML = "<p>mismatch-target</p>";
  });
}
`

const ANGULAR_LINE =
  /^\[hamur\] hydration mismatch in \S+ at #__hamur > hamur-app( > [\w:()-]+)* · NG0500: During hydration Angular expected <section> but found <p>\.$/

const OVERLAY = `document.getElementById("__hamur_overlay")?.innerText ?? ""`

for (const mode of ["reported", "off"] as const)
  browserDescribe(`hydration mismatch report · angular · ${mode}`, () => {
    let server: Awaited<ReturnType<typeof dev>> | undefined
    beforeAll(
      async () =>
        void (server = await dev("angular", async (root) => {
          await Bun.write(join(root, "app/pages/mismatch.ts"), ANGULAR_MISMATCH)
          if (mode === "off") {
            const config = join(root, "hamur.config.ts")
            await Bun.write(
              config,
              (await Bun.file(config).text()).replace(
                'framework: "angular",',
                'framework: "angular", devServer: { hydrationMismatch: false },',
              ),
            )
          }
        })),
      SERVER_TIMEOUT,
    )
    afterAll(() => server?.stop())
    const target = {
      label: `angular-hydration-mismatch-${mode}`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    if (mode === "reported") {
      browserTest(
        "a template that expects <section> where the DOM has <p> gives exactly one report, in the console, the terminal, the counter, the page hook and the panel, and no error overlay",
        target,
        async (page) => {
          await page.goto("/mismatch")
          await page.waitFor(
            () => counter(page),
            (count) => count === 1,
            "window.__hamur_hydration to reach 1",
          )
          await page.waitFor(
            async () => server!.output(),
            (text) => /\[hamur\] HAMUR_W1241 hydration mismatch in \S+ at #__hamur.* \(mismatch\); see /.test(text),
            "the terminal line",
          )
          await Bun.sleep(500)
          expect(await counter(page)).toBe(1)

          const lines = reportLines(page)
          expect(lines).toHaveLength(1)
          expect(lines[0]).toMatch(ANGULAR_LINE)
          expect(server!.output().match(/\[hamur\] HAMUR_W1241 hydration mismatch in /g)).toHaveLength(1)
          expect(server!.output()).toContain(
            " · NG0500: During hydration Angular expected <section> but found <p>. (mismatch)",
          )

          const reports = await page.evaluate<
            Array<{ component: string; path: string; reason?: string; server: string; client: string }>
          >("window.__hamur_devtools.hydration()")
          expect(reports).toHaveLength(1)
          expect(reports[0]!.reason).toBe("NG0500: During hydration Angular expected <section> but found <p>.")
          expect(reports[0]!.server).toContain("<p>")
          expect(reports[0]!.client).toContain("<section>")

          expect(
            await page.evaluate<string | null>(
              `document.querySelector("#__hamur_hydration_panel [data-hamur-hydration-reason]")?.textContent ?? null`,
            ),
          ).toBe(reports[0]!.reason!)
          expect(await page.evaluate<string>(OVERLAY)).toBe("")
          expect(page.problems((entry) => entry.text.startsWith("[hamur] hydration mismatch in "))).toEqual([])
        },
      )

      browserTest("a page without a mismatch gives no report", target, async (page) => {
        await page.goto("/bare")
        await Bun.sleep(500)
        expect(await counter(page)).toBe(0)
        expect(reportLines(page)).toEqual([])
        expect(await page.evaluate<unknown[]>("window.__hamur_devtools.hydration()")).toEqual([])
      })

      browserTest(
        "*hamurDevOnly renders its template on both sides, keeps it after hydration and gives no report",
        target,
        devOnlyStays,
      )
    } else
      browserTest(
        "with hydrationMismatch: false there is no report and the error overlay shows the NG0500 error",
        target,
        async (page) => {
          await page.goto("/mismatch")
          await page.waitFor(
            () => page.evaluate<string>(OVERLAY),
            (text) => text.includes("NG0500"),
            "the error overlay to show NG0500",
          )
          expect(reportLines(page)).toEqual([])
          expect(await counter(page)).toBeUndefined()
          expect(server!.output()).not.toContain("hydration mismatch in")
        },
      )
  })

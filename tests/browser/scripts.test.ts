import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { files } from "../conformance/modules/scripts.ts"
import { pagePath, type ConformanceLibrary } from "../conformance/module-runner.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  entryLibraries,
  previewChanged,
  SERVER_TIMEOUT,
  STATEFUL,
  type Page,
} from "./runner.ts"
import { withUse } from "../utils/config.ts"

const prepared = (library: string) => async (root: string) => {
  await editFile(
    root,
    "hamur.config.ts",
    (config) => 'import scripts from "@hamur/scripts";\n' + withUse(config, "scripts()"),
  )
  for (const [path, content] of Object.entries(files(library as ConformanceLibrary))) {
    await mkdir(dirname(join(root, path)), { recursive: true })
    await writeFile(join(root, path), content)
  }
}

const read = <T>(page: Page, name: string) => page.evaluate<T>(`window.${name}`)
const scriptTags = (page: Page) => page.evaluate<number>(`document.querySelectorAll('script[src$="/s.js"]').length`)

const open = async (page: Page, label: string, heading: string, path: string) => {
  await page.click(label)
  await page.waitForPage(heading, path)
}

const startAtNav = async (page: Page) => {
  await page.goto("/scripts-nav")
  await page.waitForPage("Scripts nav", "/scripts-nav")
  await page.settle()
}

browserDescribe("@hamur/scripts", () => {
  for (const library of entryLibraries("scripts")) {
    describe(`conformance-${library} · preview with @hamur/scripts`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "scripts", prepared(library))
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `${library}-scripts`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      browserTest(
        'two components calling useScript("/s.js") insert one <script>, and status goes awaitingLoad → loading → loaded',
        target,
        async (page) => {
          await startAtNav(page)
          expect(await scriptTags(page)).toBe(0)
          await open(page, "Two callers", "Scripts module", "/scripts-two")
          await page.waitFor(
            () => read<string[] | undefined>(page, "__scriptStatuses"),
            (seen) => seen?.at(-1) === "loaded",
            "status loaded",
          )
          expect(await read<string[]>(page, "__scriptStatuses")).toEqual(["awaitingLoad", "loading", "loaded"])
          expect(await scriptTags(page)).toBe(1)
          expect(await read<number>(page, "__scriptRuns")).toBe(1)
          if (STATEFUL.includes(library)) await page.waitForLines(["first: loaded", "second: loaded"])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "away and back loads the file once and calls onReady twice; an unmounted Script's callbacks are gone; remove() removes it for all",
        target,
        async (page) => {
          await startAtNav(page)
          await open(page, "Script component", "Script component", "/scripts-component")
          await page.waitFor(
            () => read<number | undefined>(page, "__scriptReady"),
            (count) => count === 1,
            "the first onReady",
          )
          expect(await read<number>(page, "__scriptLoads")).toBe(1)
          await open(page, "Scripts nav", "Scripts nav", "/scripts-nav")
          expect(await scriptTags(page)).toBe(1)
          await open(page, "Script component", "Script component", "/scripts-component")
          await page.waitFor(
            () => read<number | undefined>(page, "__scriptReady"),
            (count) => count === 2,
            "the second onReady",
          )
          expect(await read<number>(page, "__scriptRuns")).toBe(1)
          expect(await read<number>(page, "__scriptLoads")).toBe(1)
          expect(await scriptTags(page)).toBe(1)

          await open(page, "Scripts nav", "Scripts nav", "/scripts-nav")
          await open(page, "Two callers", "Scripts module", "/scripts-two")
          await page.waitFor(
            () => page.evaluate<boolean>("window.__second !== undefined"),
            (ready) => ready,
            "the second caller",
          )
          expect(await page.evaluate<number>("window.__second.reload().then(() => window.__scriptRuns)")).toBe(2)
          expect(await read<number>(page, "__scriptReady")).toBe(2)
          expect(await read<number>(page, "__scriptLoads")).toBe(1)

          expect(await page.evaluate<boolean>("window.__second.remove()")).toBe(true)
          expect(await scriptTags(page)).toBe(0)
          await page.waitFor(
            () => read<string[]>(page, "__scriptStatuses"),
            (seen) => seen.at(-1) === "removed",
            "status removed",
          )
          if (STATEFUL.includes(library)) await page.waitForLines(["first: removed", "second: removed"])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        'a "server" script is in the document\'s head with data-hamur-script, adopted without a second tag, and stays after a client navigation',
        target,
        async (page) => {
          await page.goto("/scripts-server")
          await page.waitForPage("Server script", "/scripts-server")
          await page.settle()
          const serverTags = () =>
            page.evaluate<number>(`document.head.querySelectorAll('script[data-hamur-script="/s.js"]').length`)
          expect(await serverTags()).toBe(1)
          if (STATEFUL.includes(library)) await page.waitForLines(["server: loaded"])
          await open(page, "Scripts nav", "Scripts nav", "/scripts-nav")
          expect(await serverTags()).toBe(1)
          expect(await scriptTags(page)).toBe(1)
          expect(await read<number>(page, "__scriptRuns")).toBe(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})

const counter = (name: string) => `window.${name} = (window.${name} || 0) + 1;\n`

/** One page with an interaction-triggered and a visible-triggered script, one with a facade; each script counts its runs. */
function triggerFiles(library: "react" | "html"): Record<string, string> {
  const entry = `@hamur/scripts/${library}`
  const body = {
    triggers: `<main><h1>Script triggers</h1><button>Press</button><div style="height:3000px"></div><p id="far">Far</p></main>`,
    facade: `<main><h1>Script facade</h1><button id="play" data-hamur-facade="">Play</button></main>`,
  }
  const pages =
    library === "react"
      ? {
          triggers: `import { useRef } from "react";
import { useScript, useScriptTriggerElement, useScriptTriggerInteraction } from "${entry}";

export default function Page() {
  const far = useRef<HTMLParagraphElement>(null);
  useScript("/interaction.js", { trigger: useScriptTriggerInteraction({ events: ["pointerdown"] }) });
  useScript("/visible.js", { trigger: useScriptTriggerElement({ trigger: "visible", el: far }) });
  return <main><h1>Script triggers</h1><button>Press</button><div style={{ height: 3000 }}></div><p id="far" ref={far}>Far</p></main>;
}
`,
          facade: `import { useRef } from "react";
import { useScript, useScriptTriggerElement } from "${entry}";

export default function Page() {
  const play = useRef<HTMLButtonElement>(null);
  useScript("/facade.js", { trigger: useScriptTriggerElement({ trigger: ["click"], el: play }) });
  return <main><h1>Script facade</h1><button ref={play} data-hamur-facade="">Play</button></main>;
}
`,
        }
      : {
          triggers: `import { useScript, useScriptTriggerElement, useScriptTriggerInteraction } from "${entry}";

export default function Page(): string {
  useScript("/interaction.js", { trigger: useScriptTriggerInteraction({ events: ["pointerdown"] }) });
  useScript("/visible.js", { trigger: useScriptTriggerElement({ trigger: "visible", el: "#far" }) });
  return \`${body.triggers}\`;
}
`,
          facade: `import { useScript, useScriptTriggerElement } from "${entry}";

export default function Page(): string {
  useScript("/facade.js", { trigger: useScriptTriggerElement({ trigger: ["click"], el: "#play" }) });
  return \`${body.facade}\`;
}
`,
        }
  return {
    "public/interaction.js": counter("__interactionRuns"),
    "public/visible.js": counter("__visibleRuns"),
    "public/facade.js": counter("__facadeRuns"),
    [pagePath(library, "scripts-triggers")]: pages.triggers,
    [pagePath(library, "scripts-facade")]: pages.facade,
  }
}

const requested = (page: Page, file: string) => page.requests.some((url) => new URL(url).pathname === file)

browserDescribe("@hamur/scripts triggers", () => {
  for (const library of LIBRARIES.filter((name): name is "react" | "html" => name === "react" || name === "html")) {
    describe(`conformance-${library} · preview with @hamur/scripts triggers`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "scripts-triggers", async (root) => {
          await prepared(library)(root)
          for (const [path, content] of Object.entries(triggerFiles(library))) {
            await mkdir(dirname(join(root, path)), { recursive: true })
            await writeFile(join(root, path), content)
          }
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-scripts-triggers`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "an interaction-triggered script is not requested before the first pointerdown, a visible-triggered one loads when scrolled into view",
        target,
        async (page) => {
          await page.goto("/scripts-triggers")
          await page.waitForPage("Script triggers", "/scripts-triggers")
          await Bun.sleep(300)
          expect(requested(page, "/interaction.js")).toBe(false)
          expect(requested(page, "/visible.js")).toBe(false)
          await page.click("Press")
          await page.waitFor(
            () => read<number | undefined>(page, "__interactionRuns"),
            (runs) => runs === 1,
            "the interaction script",
          )
          expect(requested(page, "/visible.js")).toBe(false)
          await page.evaluate(`document.getElementById("far").scrollIntoView()`)
          await page.waitFor(
            () => read<number | undefined>(page, "__visibleRuns"),
            (runs) => runs === 1,
            "the visible script",
          )
          expect(page.problems()).toEqual([])
        },
      )

      browserTest(
        "a click on a facade before hydration still loads its script once the app hydrates",
        target,
        async (page) => {
          const held: string[] = []
          let released = false
          page.session.on("Fetch.requestPaused", (params) => {
            if (released)
              return void page.session.send("Fetch.continueRequest", { requestId: params.requestId }).catch(() => {})
            held.push(params.requestId)
          })
          await page.session.send("Fetch.enable", { patterns: [{ urlPattern: "*", resourceType: "Script" }] })
          await page.session.send("Page.navigate", { url: new URL("/scripts-facade", page.origin).href })
          await page.waitFor(
            () => page.evaluate<boolean>(`document.querySelector("[data-hamur-facade]") !== null`),
            Boolean,
            "the facade in the server HTML",
          )
          await page.click("Play")
          expect(
            await page.evaluate<boolean>(`document.querySelector("[data-hamur-facade]").__hamurClicked === true`),
          ).toBe(true)
          expect(requested(page, "/facade.js")).toBe(false)
          released = true
          await Promise.all(held.map((requestId) => page.session.send("Fetch.continueRequest", { requestId })))
          await page.waitFor(
            () => read<number | undefined>(page, "__facadeRuns"),
            (runs) => runs === 1,
            "the facade script",
          )
          expect(await read<number>(page, "__facadeRuns")).toBe(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})

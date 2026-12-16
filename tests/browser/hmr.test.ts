import { afterAll, beforeAll, describe, expect } from "bun:test"
import { rm } from "node:fs/promises"
import { join } from "node:path"
import {
  appFile,
  browserDescribe,
  browserTest,
  dev,
  editFile,
  editFileAtomically,
  LIBRARIES,
  openPage,
  type Page,
  pageFile,
  SERVER_TIMEOUT,
  STATEFUL,
} from "./runner.ts"
import { withUse } from "../utils/config.ts"

/** React Fast Refresh, a Vue template rerender, the preact and solid hot runtimes and the svelte one keep the root's state; html re-renders the root without state. */
const KEEPS_STATE = ["preact", "react", "solid", "svelte", "vue"]
/** An inline template is a `.ts` edit, which Angular has no update module for, so the document reloads. */
const RELOADS_ON_EDIT = ["angular", "qwik"]
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x30, 0x30, 0x30, 0x30])

const BUNDLE_MS = 800
const START_MS = 1_500
const HOT_MS = 2_000

/** Logs each change it is called for: the watcher's queue runs one batch at a time, so the line of a later batch proves every earlier batch is handled. */
const SLOW = `import { addTransform, defineModule } from "hamur/kit";\n\nexport default defineModule({\n  meta: { name: "slow" },\n  hooks: {\n    "dev:change": (change) => console.log("changed " + change.type + " " + change.relative),\n  },\n  setup() {\n    addTransform({ name: "slow", target: "client", filter: { id: /slow\\.ts$/, code: /edited/ }, transform: () => Bun.sleep(${BUNDLE_MS}).then(() => undefined) });\n  },\n});\n`
const IMPORTS = `import { label } from "../utils/label";\nimport { slow } from "../utils/slow";\n`
const constant = (name: string, value: string) => `export const ${name} = "${value}";\n`

const LABEL_PAGE = `<script setup lang="ts">\nimport { ref } from "vue";\nimport { label } from "../utils/format";\n\nconst count = ref(0);\n</script>\n\n<template>\n  <main>\n    <h1>Label</h1>\n    <p>Label: {{ label }}</p>\n    <button type="button" @click="count++">Count {{ count }}</button>\n  </main>\n</template>\n`
const util = (value: string) => `export const label = "${value}";\n`

const plugin = (value: string) =>
  `import { definePlugin } from "hamur/app";\n\nexport default definePlugin(() => {\n  Object.assign(window, { __cp: "${value}" });\n});\n`

/** Where each library's page throws from a client-only hook, by the anchor and imports its index page has. */
const THROWS = {
  vue: {
    anchor: 'useHead({ title: "Home" })',
    imports: 'import { onMounted } from "vue";\nimport { Link',
    mount: "onMounted",
  },
  svelte: {
    anchor: 'useHead({ title: "Home", titleTemplate: "%s · Conformance" })',
    imports: 'import { onMount } from "svelte";\n  import { Link',
    mount: "onMount",
  },
} as const

const savedPage = (library: string, heading: string) => {
  const body = `<main><h1>${heading}</h1><p>{label + slow}</p></main>`
  if (library === "vue")
    return `<script setup lang="ts">\n${IMPORTS}</script>\n\n<template>\n  <main><h1>${heading}</h1><p>{{ label + slow }}</p></main>\n</template>\n`
  if (library === "svelte") return `<script lang="ts">\n${IMPORTS}</script>\n\n${body}\n`
  if (library === "html")
    return `${IMPORTS}\nexport default (): string => \`<main><h1>${heading}</h1><p>\${label + slow}</p></main>\`;\n`
  if (library === "qwik")
    return `import { component$ } from "@qwik.dev/core";\n${IMPORTS}\nexport default component$(() => ${body});\n`
  if (library === "angular")
    return `import { Component } from "@angular/core";\n${IMPORTS}\n@Component({ template: "<main><h1>${heading}</h1><p>{{ text }}</p></main>" })\nexport default class Saved {\n  text = label + slow;\n}\n`
  return `${IMPORTS}\nexport default function Saved() {\n  return ${body};\n}\n`
}

const catchAllPage = (library: string) =>
  ({
    html: `export default function CatchAll(): string {\n  return "<main><h1>Catch-all</h1></main>";\n}\n`,
    vue: `<template>\n  <main><h1>Catch-all</h1></main>\n</template>\n`,
    svelte: `<main><h1>Catch-all</h1></main>\n`,
    angular: `import { Component } from "@angular/core";\n\n@Component({ template: "<main><h1>Catch-all</h1></main>" })\nexport default class CatchAll {}\n`,
    qwik: `import { component$ } from "@qwik.dev/core";\n\nexport default component$(() => <main><h1>Catch-all</h1></main>);\n`,
  })[library as "html"] ?? `export default function CatchAll() {\n  return <main><h1>Catch-all</h1></main>;\n}\n`

const linkToPng = (library: string, source: string) =>
  library === "angular"
    ? source.replace(
        '<a hamurLink="/client-error">Client error</a>',
        '<a hamurLink="/client-error">Client error</a>\n    <a hamurLink="/added.png">Added image</a>\n    <a hamurLink="/added">Added file</a>',
      )
    : library === "html"
      ? source.replace(
          '${Link({ to: "/client-error", children: "Client error" })}',
          '${Link({ to: "/client-error", children: "Client error" })}${Link({ to: "/added.png", children: "Added image" })}${Link({ to: "/added", children: "Added file" })}',
        )
      : source.replace(
          '<Link to="/client-error">Client error</Link>',
          '<Link to="/client-error">Client error</Link>\n<Link to="/added.png">Added image</Link>\n<Link to="/added">Added file</Link>',
        )

const STARTING_PAGE = `import { label } from "../utils/starting-label";\n\nexport default function Starting() {\n  return <main><h1>Starting</h1><p suppressHydrationWarning>{label}</p></main>;\n}\n`
const BUSY_PLUGIN = `const end = Date.now() + ${START_MS};\nif (location.pathname === "/starting") while (Date.now() < end);\nexport default () => {};\n`

browserDescribe("dev", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · dev`, () => {
      const extension = pageFile(library, "index")!.replace("index", "")
      const pages = (name: string) => join("app/pages", `${name}${extension}`)
      let server: Awaited<ReturnType<typeof dev>>
      let barriers = 0
      beforeAll(async () => {
        server = await dev(library, async (root) => {
          const write = (file: string, text: string) => Bun.write(join(root, file), text)
          const config = join(root, "hamur.config.ts")
          const index = join(root, pages("index"))
          const original = await Bun.file(index).text()

          await write("barrier/0.txt", "0")
          await write("slow-module.ts", SLOW)
          await Bun.write(
            config,
            `import slow from "./slow-module.ts";\n${withUse(await Bun.file(config).text(), "slow()")}`,
          )

          // Each test edits files of its own: a copy of the index page for the ones that edit a page, so no test has to put one back.
          await write(pages("hot-edit"), original)
          if (library in THROWS || library === "react") await write(pages("located"), original)
          await write(pages("[...slug]"), catchAllPage(library))
          await write(pages("index"), linkToPng(library, original))

          await write("app/utils/label.ts", constant("label", "one"))
          await write("app/utils/slow.ts", constant("slow", " first"))
          await write(pages("saved"), savedPage(library, "Saved"))
          await write("app/plugins/probe.client.ts", plugin("cp v1"))

          if (library === "vue") {
            await write("app/utils/format.ts", util("v1"))
            await write("app/pages/label.vue", LABEL_PAGE)
            await write("app/pages/aliased.vue", LABEL_PAGE.replace("../utils/format", "#format"))
            await write(
              "package.json",
              JSON.stringify({ type: "module", imports: { "#format": "./app/utils/format.ts" } }),
            )
          }
          if (library === "react") {
            await write("app/utils/starting-label.ts", util("one"))
            await write("app/plugins/busy.client.ts", BUSY_PLUGIN)
            await write("app/pages/starting.tsx", STARTING_PAGE)
          }
        })
        // The first hot update of a server can carry modules no file changed, which restarts the entry and reloads the open page; one save before the tests takes it.
        const page = await openPage(server.origin)
        try {
          await page.goto("/")
          await editFileAtomically(server.root, join("app", appFile(library)), (source) => `${source}\n`)
          await handled(page)
        } finally {
          await page.close()
        }
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `${library}-dev`, origin: () => server.origin, output: () => server?.output() ?? "" }

      /** Waits until the watcher has handled every change made so far; returns what the server printed before that. */
      const handled = async (page: Page) => {
        const name = `barrier/${++barriers}.txt`
        await Bun.write(join(server.root, name), String(barriers))
        const output = await page.waitFor(
          async () => server.output(),
          (text) => text.includes(` ${name}`),
          `the watcher to handle ${name}`,
        )
        return output.slice(0, output.indexOf(` ${name}`))
      }

      browserTest(
        "K13 · / hydrates with a clean console and Link navigates without a document request",
        target,
        async (page) => {
          await page.goto("/")
          await page.click("About")
          await page.waitForPage("About", "/about")
          await page.click("Home")
          await page.waitForPage("Home", "/")
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )

      const reloads = RELOADS_ON_EDIT.includes(library)
      browserTest(
        reloads
          ? `K20 step 6 · ${library}: editing app/${appFile(library)} reloads the document with the edit; deleting it reloads without the root; restoring brings it back`
          : "K20 step 6 · editing app/app hot-updates it; deleting it reloads without the root; restoring brings it back",
        target,
        async (page) => {
          const file = join("app", appFile(library))
          const original = await Bun.file(join(server.root, file)).text()
          await page.goto("/")
          if (STATEFUL.includes(library)) {
            for (let n = 0; n < 3; n++) {
              await page.click(`Root count: ${n}`)
              await page.waitForText(`Root count: ${n + 1}`)
            }
          }
          await page.evaluate("window.__hamurMarker = 1")

          await editFile(server.root, file, (source) => source.replace("<p>App root</p>", "<p>App root edited</p>"))
          await page.waitForText("App root edited")
          expect(await page.heading()).toBe("Home")
          if (reloads) {
            expect(await page.evaluate("window.__hamurMarker")).toBeUndefined()
            expect(page.documents).toHaveLength(2)
            await page.settle()
            await page.evaluate("window.__hamurMarker = 1")
          } else {
            expect(await page.evaluate("window.__hamurMarker")).toBe(1)
            expect(page.documents).toHaveLength(1)
          }
          if (KEEPS_STATE.includes(library)) expect((await page.text()).split("\n")).toContain("Root count: 3")

          await rm(join(server.root, file))
          await page.waitForNoText("App root edited")
          await page.waitFor(
            () => page.evaluate("window.__hamurMarker"),
            (value) => value === undefined,
            "a reload after deleting app/app",
          )
          await page.settle()
          await page.waitForPage("Home", "/")
          expect((await page.text()).split("\n")).not.toContain("App root")

          await Bun.write(join(server.root, file), original)
          await page.waitForText("App root")
          await page.waitForPage("Home", "/")
          expect(page.problems()).toEqual([])
          await handled(page)
        },
        90_000,
      )

      if (library === "vue") {
        browserTest(
          "a template edit keeps Count 1 when the page imports the util by its # name",
          target,
          async (page) => {
            await page.goto("/aliased")
            await page.click("Count 0")
            await page.waitForText("Count 1")
            await editFileAtomically(server.root, "app/pages/aliased.vue", (source) =>
              source.replace("<h1>Label</h1>", "<h1>Label edited</h1>"),
            )
            await page.waitFor(
              () => page.heading(),
              (heading) => heading === "Label edited",
              "the edited <h1>",
            )
            await page.settle()
            expect((await page.text()).split("\n")).toContain("Count 1")
          },
        )

        browserTest(
          "every edit of the util the page imports by its # name shows, with one document request",
          target,
          async (page) => {
            await page.goto("/aliased")
            for (const value of ["aliased one", "aliased two"]) {
              await editFileAtomically(server.root, "app/utils/format.ts", () => util(value))
              await page.waitForText(`Label: ${value}`, HOT_MS)
            }
            expect(page.documents).toHaveLength(1)
            expect(page.problems()).toEqual([])
          },
        )

        browserTest(
          "a template edit keeps Count 3; every util edit shows, also after a page edit, with one document request",
          target,
          async (page) => {
            await page.goto("/label")
            for (let n = 0; n < 3; n++) {
              await page.click(`Count ${n}`)
              await page.waitForText(`Count ${n + 1}`)
            }
            await editFileAtomically(server.root, "app/pages/label.vue", (source) =>
              source.replace("<h1>Label</h1>", "<h1>Label edited</h1>"),
            )
            await page.waitFor(
              () => page.heading(),
              (heading) => heading === "Label edited",
              "the edited <h1>",
              HOT_MS,
            )
            expect((await page.text()).split("\n")).toContain("Count 3")

            for (const value of ["v2", "v3", "v4"]) {
              await editFileAtomically(server.root, "app/utils/format.ts", () => util(value))
              await page.waitForText(`Label: ${value}`, HOT_MS)
            }
            await editFileAtomically(server.root, "app/pages/label.vue", (source) =>
              source.replace("<h1>Label edited</h1>", "<h1>Label again</h1>"),
            )
            await page.waitFor(
              () => page.heading(),
              (heading) => heading === "Label again",
              "the second <h1> edit",
              HOT_MS,
            )
            await editFileAtomically(server.root, "app/utils/format.ts", () => util("v5"))
            await page.waitForText("Label: v5", HOT_MS)
            expect(page.documents).toHaveLength(1)
            expect(page.problems()).toEqual([])
          },
          90_000,
        )
      }

      browserTest(
        "both edits show",
        target,
        async (browser) => {
          await browser.goto("/saved")
          await editFileAtomically(server.root, "app/utils/slow.ts", () => constant("slow", " edited"))
          await Bun.sleep(BUNDLE_MS / 4)
          await editFileAtomically(server.root, pages("saved"), () => savedPage(library, "Saved again"))
          await editFileAtomically(server.root, "app/utils/label.ts", () => constant("label", "two"))
          await browser.waitForText("two edited")
          await browser.waitForText("Saved again")
          expect(browser.problems()).toEqual([])
        },
        90_000,
      )

      if (library === "react")
        browserTest(
          "the edit shows",
          target,
          async (page) => {
            await page.goto("/")
            const opened = page.goto("/starting")
            while (!server.output().includes("GET /starting 200")) await Bun.sleep(10)
            await Bun.sleep(START_MS / 3)
            await editFileAtomically(server.root, "app/utils/starting-label.ts", () => util("two"))
            await opened
            await page.waitForText("two")
            expect(page.problems()).toEqual([])
          },
          90_000,
        )

      browserTest(
        reloads
          ? `a client plugin edit reloads the page once; ${library}: a page edit reloads it again`
          : "a client plugin edit reloads the page once; a page edit makes no document request",
        target,
        async (page) => {
          await page.goto("/hot-edit")
          expect(await page.evaluate("window.__cp")).toBe("cp v1")

          await editFileAtomically(server.root, "app/plugins/probe.client.ts", () => plugin("cp v2"))
          await page.waitFor(
            () => page.evaluate("window.__cp"),
            (value) => value === "cp v2",
            "the edited client plugin",
          )
          await page.settle()
          await page.waitForHotSocket()
          expect(page.documents).toHaveLength(2)

          await editFileAtomically(server.root, pages("hot-edit"), (source) =>
            source.replace("<h1>Home</h1>", "<h1>Home edited</h1>"),
          )
          await page.waitFor(
            () => page.heading(),
            (heading) => heading === "Home edited",
            "the edited <h1>",
          )
          await handled(page)
          expect(page.documents).toHaveLength(reloads ? 3 : 2)
          expect(page.problems()).toEqual([])
        },
        90_000,
      )

      browserTest(
        "the file is served and the open page keeps its state; a Link to it is then a native load",
        target,
        async (page) => {
          await page.goto("/")
          if (STATEFUL.includes(library)) {
            for (let n = 0; n < 3; n++) {
              await page.click(`Root count: ${n}`)
              await page.waitForText(`Root count: ${n + 1}`)
            }
          }
          await page.evaluate("window.__hamurMarker = 1")
          const before = server.output().length
          // Two batches, as macOS FSEvents delivers them: Bun may be bundling the first update when the second lands.
          await Bun.write(join(server.root, "public/added.png"), PNG)
          await Bun.sleep(150)
          await Bun.write(join(server.root, "public/added"), "added file")
          await page.waitFor(
            () => fetch(`${server.origin}/added.png`).then((response) => response.status),
            (status) => status === 200,
            "the added public image",
          )
          await page.waitFor(
            () => fetch(`${server.origin}/added`).then((response) => response.status),
            (status) => status === 200,
            "the added public file",
          )
          const printed = (await handled(page)).slice(before)
          expect(page.documents).toHaveLength(1)
          expect(await page.evaluate("window.__hamurMarker")).toBe(1)
          if (STATEFUL.includes(library)) expect((await page.text()).split("\n")).toContain("Root count: 3")
          expect(printed).not.toContain("Files added or removed")

          // A click before the client has both lists is a client navigation to the catch-all page; it goes back and tries again until the update lands.
          await page.waitFor(
            async () => {
              await page.click("Added file")
              await page.waitFor(
                async () => page.documents.length > 1 || (await page.heading()) === "Catch-all",
                Boolean,
                "a document request or the catch-all page",
              )
              if (page.documents.length === 1) {
                await page.back()
                await page.waitForPage("Home", "/")
              }
              return page.documents.length
            },
            (count) => count === 2,
            "a document request for /added",
          )
          expect(page.documents[1]).toBe(`${server.origin}/added`)
          expect(await page.path()).toBe("/")
          await page.click("Added image")
          await page.waitFor(
            async () => page.documents.length,
            (count) => count === 3,
            "a document request for /added.png",
          )
          expect(page.documents[2]).toBe(`${server.origin}/added.png`)
        },
        90_000,
      )

      if (library in THROWS) {
        const { anchor, imports, mount } = THROWS[library as keyof typeof THROWS]
        const file = pages("located")
        browserTest(
          `an SSR error names the line of the ${extension} file`,
          target,
          async () => {
            const html = await (await fetch(`${server.origin}/setup-boom`, { headers: { accept: "text/html" } })).text()
            expect(html).toContain(`app/pages/setup-boom${extension}:2:`)
            expect(html).toContain("throw new Error(&quot;setup secret&quot;)")
          },
          90_000,
        )

        browserTest(
          `a client error names the line of the ${extension} file, hot-updated and after a reload`,
          target,
          async (page) => {
            let line = 0
            await page.goto("/located")
            await editFileAtomically(server.root, file, (source) => {
              const edited = source
                .replace("import { Link", imports)
                .replace(anchor, `${anchor}\n  ${mount}(() => {\n    throw new Error("client boom");\n  });`)
              line = edited.split("\n").findIndex((text) => text.includes("client boom")) + 1
              return edited
            })
            const overlay = () => page.evaluate<string>(`document.getElementById("__hamur_overlay")?.innerText ?? ""`)
            const hot = await page.waitFor(overlay, (text) => text.includes("client boom"), "the overlay")
            expect(hot).toContain(`${file}:${line}:`)
            expect(hot).toContain("throw new Error")
            await page.goto("/located")
            const reloaded = await page.waitFor(
              overlay,
              (text) => text.includes("client boom"),
              "the overlay after a reload",
            )
            expect(reloaded).toContain(`${file}:${line}:`)
            expect(reloaded).toContain("throw new Error")
          },
          90_000,
        )
      }

      if (library === "react")
        browserTest(
          "the overlay names the page file and line, with no reload",
          target,
          async (page) => {
            const file = pages("located")
            let line = 0
            await page.goto("/located")
            await editFileAtomically(server.root, file, (source) => {
              const edited = `import { useEffect } from "react";\n${source}`.replace(
                '  useHead({ title: "Home" })',
                '  useHead({ title: "Home" })\n  useEffect(() => {\n    throw new Error("client boom");\n  }, []);',
              )
              line = edited.split("\n").findIndex((text) => text.includes("client boom")) + 1
              return edited
            })
            const shown = await page.waitFor(
              () => page.evaluate<string>(`document.getElementById("__hamur_overlay")?.innerText ?? ""`),
              (text) => text.includes("client boom"),
              "the overlay",
            )
            expect(shown).toContain(`${file}:${line}:`)
            expect(shown).toContain("throw new Error")
            expect(page.documents).toHaveLength(1)
          },
          90_000,
        )
    })
  }
})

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
  pageFile,
  SERVER_TIMEOUT,
  STATEFUL,
} from "./runner.ts"

/** React Fast Refresh, a Vue template rerender, the preact and solid hot runtimes and the svelte one keep the root's state; html re-renders the root without state. */
const KEEPS_STATE = ["preact", "react", "solid", "svelte", "vue"]
/** An inline template is a `.ts` edit, which Angular has no update module for, so the document reloads. */
const RELOADS_ON_EDIT = ["angular", "qwik"]
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x30, 0x30, 0x30, 0x30])

browserDescribe("dev", () => {
  for (const library of LIBRARIES) {
    describe(`conformance-${library} · dev`, () => {
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => void (server = await dev(library)), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `${library}-dev`, origin: () => server.origin, output: () => server?.output() ?? "" }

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
        },
        90_000,
      )
    })
  }

  describe("conformance-vue · dev, a page importing a util", () => {
    const LABEL_PAGE = `<script setup lang="ts">\nimport { ref } from "vue";\nimport { label } from "../utils/format";\n\nconst count = ref(0);\n</script>\n\n<template>\n  <main>\n    <h1>Label</h1>\n    <p>Label: {{ label }}</p>\n    <button type="button" @click="count++">Count {{ count }}</button>\n  </main>\n</template>\n`
    const util = (value: string) => `export const label = "${value}";\n`
    let server: Awaited<ReturnType<typeof dev>>
    beforeAll(async () => {
      server = await dev("vue", async (root) => {
        await Bun.write(join(root, "app/utils/format.ts"), util("v1"))
        await Bun.write(join(root, "app/pages/label.vue"), LABEL_PAGE)
        await Bun.write(join(root, "app/pages/aliased.vue"), LABEL_PAGE.replace("../utils/format", "#format"))
        await Bun.write(
          join(root, "package.json"),
          JSON.stringify({ type: "module", imports: { "#format": "./app/utils/format.ts" } }),
        )
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "vue-dev-util", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest("a template edit keeps Count 1 when the page imports the util by its # name", target, async (page) => {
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
    })

    browserTest(
      "a template edit keeps Count 3; every util edit shows, also after a page edit, with one document request",
      target,
      async (page) => {
        const HOT_MS = 2_000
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
  })

  for (const library of LIBRARIES) {
    describe(`conformance-${library} · dev, a page and a module it imports saved while the client bundles`, () => {
      const BUNDLE_MS = 800
      const SLOW = `import { addTransform } from "hamur/kit";\n\nexport default {\n  meta: { name: "slow" },\n  setup() {\n    addTransform({ name: "slow", target: "client", filter: { id: /slow\\.ts$/, code: /edited/ }, transform: () => Bun.sleep(${BUNDLE_MS}).then(() => undefined) });\n  },\n};\n`
      const IMPORTS = `import { label } from "../utils/label";\nimport { slow } from "../utils/slow";\n`
      const page = (heading: string) => {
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
      const file = `app/pages/saved${pageFile(library, "index")!.replace("index", "")}`
      const constant = (name: string, value: string) => `export const ${name} = "${value}";\n`
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => {
        server = await dev(library, async (root) => {
          const config = join(root, "hamur.config.ts")
          await Bun.write(join(root, "slow-module.ts"), SLOW)
          await Bun.write(
            config,
            `import slow from "./slow-module.ts";\n${(await Bun.file(config).text()).replace("export default {", "export default {\n  modules: [slow],")}`,
          )
          await Bun.write(join(root, "app/utils/label.ts"), constant("label", "one"))
          await Bun.write(join(root, "app/utils/slow.ts"), constant("slow", " first"))
          await Bun.write(join(root, file), page("Saved"))
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-dev-saved`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "both edits show",
        target,
        async (browser) => {
          await browser.goto("/saved")
          await editFileAtomically(server.root, "app/utils/slow.ts", () => constant("slow", " edited"))
          await Bun.sleep(BUNDLE_MS / 4)
          await editFileAtomically(server.root, file, () => page("Saved again"))
          await editFileAtomically(server.root, "app/utils/label.ts", () => constant("label", "two"))
          await browser.waitForText("two edited")
          await browser.waitForText("Saved again")
          expect(browser.problems()).toEqual([])
        },
        90_000,
      )
    })
  }

  describe("conformance-react · dev, a save while the page starts", () => {
    const START_MS = 1_500
    const label = (value: string) => `export const label = "${value}";\n`
    let server: Awaited<ReturnType<typeof dev>>
    beforeAll(async () => {
      server = await dev("react", async (root) => {
        await Bun.write(join(root, "app/utils/label.ts"), label("one"))
        await Bun.write(
          join(root, "app/plugins/busy.client.ts"),
          `const end = Date.now() + ${START_MS};\nwhile (Date.now() < end);\nexport default () => {};\n`,
        )
        await Bun.write(
          join(root, "app/pages/starting.tsx"),
          `import { label } from "../utils/label";\n\nexport default function Starting() {\n  return <main><h1>Starting</h1><p suppressHydrationWarning>{label}</p></main>;\n}\n`,
        )
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "react-dev-starting", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "the edit shows",
      target,
      async (page) => {
        await page.goto("/")
        const opened = page.goto("/starting")
        while (!server.output().includes("GET /starting 200")) await Bun.sleep(10)
        await Bun.sleep(START_MS / 3)
        await editFileAtomically(server.root, "app/utils/label.ts", () => label("two"))
        await opened
        await page.waitForText("two")
        expect(page.problems()).toEqual([])
      },
      90_000,
    )
  })

  for (const library of LIBRARIES) {
    describe(`conformance-${library} · dev, client plugin`, () => {
      const plugin = (value: string) =>
        `import { definePlugin } from "hamur/app";\n\nexport default definePlugin(() => {\n  Object.assign(window, { __cp: "${value}" });\n});\n`
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => {
        server = await dev(library, async (root) => {
          await Bun.write(join(root, "app/plugins/probe.client.ts"), plugin("cp v1"))
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-dev-plugin`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      const reloads = RELOADS_ON_EDIT.includes(library)
      browserTest(
        reloads
          ? `a client plugin edit reloads the page once; ${library}: a page edit reloads it again`
          : "a client plugin edit reloads the page once; a page edit makes no document request",
        target,
        async (page) => {
          await page.goto("/")
          expect(await page.evaluate("window.__cp")).toBe("cp v1")

          await editFileAtomically(server.root, "app/plugins/probe.client.ts", () => plugin("cp v2"))
          await page.waitFor(
            () => page.evaluate("window.__cp"),
            (value) => value === "cp v2",
            "the edited client plugin",
          )
          await Bun.sleep(500)
          expect(page.documents).toHaveLength(2)

          await page.settle()
          await editFileAtomically(server.root, join("app/pages", pageFile(library, "index")!), (source) =>
            source.replace("<h1>Home</h1>", "<h1>Home edited</h1>"),
          )
          await page.waitFor(
            () => page.heading(),
            (heading) => heading === "Home edited",
            "the edited <h1>",
          )
          await Bun.sleep(500)
          expect(page.documents).toHaveLength(reloads ? 3 : 2)
          expect(page.problems()).toEqual([])
        },
        90_000,
      )
    })
  }

  for (const library of LIBRARIES) {
    describe(`conformance-${library} · dev, a file added to public/`, () => {
      const extension = pageFile(library, "index")!.replace("index", "")
      const catchAll =
        {
          html: `export default function CatchAll(): string {\n  return "<main><h1>Catch-all</h1></main>";\n}\n`,
          vue: `<template>\n  <main><h1>Catch-all</h1></main>\n</template>\n`,
          svelte: `<main><h1>Catch-all</h1></main>\n`,
          angular: `import { Component } from "@angular/core";\n\n@Component({ template: "<main><h1>Catch-all</h1></main>" })\nexport default class CatchAll {}\n`,
          qwik: `import { component$ } from "@qwik.dev/core";\n\nexport default component$(() => <main><h1>Catch-all</h1></main>);\n`,
        }[library] ?? `export default function CatchAll() {\n  return <main><h1>Catch-all</h1></main>;\n}\n`
      const linkToPng = (source: string) =>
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
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => {
        server = await dev(library, async (root) => {
          const index = join(root, "app/pages", `index${extension}`)
          await Bun.write(index, linkToPng(await Bun.file(index).text()))
          await Bun.write(join(root, "app/pages", `[...slug]${extension}`), catchAll)
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-dev-public`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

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
          await Bun.sleep(1_000)
          expect(page.documents).toHaveLength(1)
          expect(await page.evaluate("window.__hamurMarker")).toBe(1)
          if (STATEFUL.includes(library)) expect((await page.text()).split("\n")).toContain("Root count: 3")
          expect(server.output()).not.toContain("Files added or removed")

          // A click before the client has both lists is a client navigation to the catch-all page; it goes back and tries again until the update lands.
          await page.waitFor(
            async () => {
              await page.click("Added file")
              await Bun.sleep(400)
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
    })
  }

  for (const [library, extension, anchor, imports, mount] of [
    ["vue", "vue", 'useHead({ title: "Home" })', 'import { onMounted } from "vue";\nimport { Link', "onMounted"],
    [
      "svelte",
      "svelte",
      'useHead({ title: "Home", titleTemplate: "%s · Conformance" })',
      'import { onMount } from "svelte";\n  import { Link',
      "onMount",
    ],
  ] as const) {
    describe(`conformance-${library} · dev, error locations of a compiled component`, () => {
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => void (server = await dev(library)), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-dev-locations`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        `an SSR error names the line of the .${extension} file`,
        target,
        async () => {
          const html = await (await fetch(`${server.origin}/setup-boom`, { headers: { accept: "text/html" } })).text()
          expect(html).toContain(`app/pages/setup-boom.${extension}:2:`)
          expect(html).toContain("throw new Error(&quot;setup secret&quot;)")
        },
        90_000,
      )

      browserTest(
        `a client error names the line of the .${extension} file, hot-updated and after a reload`,
        target,
        async (page) => {
          const file = `app/pages/index.${extension}`
          let line = 0
          await page.goto("/")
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
          await page.goto("/")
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
    })
  }

  describe("conformance-react · dev, an error thrown by a hot-updated module", () => {
    let server: Awaited<ReturnType<typeof dev>>
    beforeAll(async () => void (server = await dev("react")), SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    const target = { label: "react-dev-overlay", origin: () => server.origin, output: () => server?.output() ?? "" }

    browserTest(
      "the overlay names the page file and line, with no reload",
      target,
      async (page) => {
        const file = "app/pages/index.tsx"
        let line = 0
        await page.goto("/")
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
        expect(shown).toContain(`app/pages/index.tsx:${line}:`)
        expect(shown).toContain("throw new Error")
        expect(page.documents).toHaveLength(1)
      },
      90_000,
    )
  })
})

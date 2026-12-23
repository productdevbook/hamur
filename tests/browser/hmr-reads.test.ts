import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFile, editFileAtomically, SERVER_TIMEOUT } from "./runner.ts"

for (const library of ["react", "vue"]) {
  const file = library === "vue" ? "app/pages/probe.vue" : "app/pages/probe.tsx"
  const header = `import { read } from "@hamur/adapter-${library}"
import { firstProbe } from "#server"
export const reads = { row: read(firstProbe) }
`
  const source =
    library === "vue"
      ? `<script lang="ts">
${header}</script>
<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
const data = useData(reads)
</script>
<template><h1>{{data.row.text}}</h1></template>`
      : `${header}
import { useData } from "@hamur/adapter-react"
export default function Probe() {
  const data = useData(reads)
  return <h1>{data.row.text}</h1>
}`
  browserDescribe(`hamur dev, editing ${library} page reads`, () => {
    let server: Awaited<ReturnType<typeof dev>>
    beforeAll(async () => {
      server = await dev(library, async (root) => {
        await Bun.write(
          join(root, "server/probes.ts"),
          `import { defineHandler } from "hamur/server"
export const firstProbe = defineHandler({ method: "GET", route: "/api/first-probe", handler: () => ({ text: "First" }) })
export const secondProbe = defineHandler({ method: "GET", route: "/api/second-probe", handler: () => ({ text: "Second" }) })
`,
        )
        await editFile(
          root,
          "server/index.ts",
          (text) => text + '\nexport { firstProbe, secondProbe } from "./probes.ts"\n',
        )
        await Bun.write(join(root, file), source)
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())
    browserTest(
      "a new read and its route tree reach the open page together",
      { label: library + "-reads-edit", origin: () => server.origin, output: () => server?.output() ?? "" },
      async (page) => {
        await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
          source: `
          new MutationObserver(records => {
            for (const record of records) for (const node of record.addedNodes)
              if (node.id === "__hamur_overlay") sessionStorage.overlay = node.textContent
          }).observe(document, {childList:true,subtree:true})
        `,
        })
        await page.goto("/probe")
        expect(await page.heading()).toBe("First")
        // The next document gets its HTML and checks its bundle before Bun subscribes it.
        // Hold just the subscription across the body edit so the page really misses that update.
        await page.session.send("Page.addScriptToEvaluateOnNewDocument", {
          source: `
          if (!sessionStorage.held) {
            sessionStorage.held = "1"
            const send = WebSocket.prototype.send
            WebSocket.prototype.send = function(message) {
              if (/^s[a-zA-Z]*h/.test(message)) {
                window.subscribe = () => send.call(this, message)
                return
              }
              return send.call(this, message)
            }
          }
        `,
        })
        await editFileAtomically(server.root, file, (text) => text.replaceAll("firstProbe", "secondProbe"))
        await page.waitForPage("Second", "/probe")
        await page.waitFor(
          () => page.evaluate("typeof window.subscribe"),
          (type) => type === "function",
          "the held subscription",
        )
        await page.waitForQuiet()
        expect(await page.evaluate("sessionStorage.overlay || ''")).toBe("")
        expect(page.console.map((entry) => entry.text).join("\n")).not.toContain("HAMUR_E3082")
        expect(server.output()).not.toContain("HAMUR_E3082")

        const before = server.output().length
        // A body edit still runs, and a real mismatch with the published tree must still be diagnosed.
        await editFileAtomically(server.root, file, (text) =>
          text.replace("data.row.text", "data.row.text.toUpperCase()"),
        )
        await page.waitFor(
          async () => server.output().slice(before),
          (text) => text.includes("server rebuilt"),
          "the body edit to finish without a subscriber",
        )
        await page.evaluate("window.subscribe()")
        await page.waitForPage("SECOND", "/probe")
        await editFileAtomically(server.root, file, (text) =>
          text.replace("useData(reads)", "useData({ other: reads.row })"),
        )
        await page.waitFor(
          async () => page.console.map((entry) => entry.text).join("\n"),
          (text) => text.includes("HAMUR_E3082"),
          "a mismatched read",
        )
      },
    )
  })
}

browserDescribe("hamur dev, a page with reads and no component hot boundary", () => {
  let server: Awaited<ReturnType<typeof dev>>
  const file = "app/pages/inline.ts"
  beforeAll(async () => {
    server = await dev("angular", async (root) => {
      await Bun.write(join(root, "app/label.ts"), 'export const label = "One"\n')
      await Bun.write(
        join(root, "server/probe.ts"),
        `import { defineHandler } from "hamur/server"
export const probe = defineHandler({ method: "GET", handler: () => ({ text: "read" }) })
`,
      )
      await editFile(root, "server/index.ts", (text) => text + '\nexport { probe } from "./probe.ts"\n')
      await Bun.write(
        join(root, file),
        `import { Component } from "@angular/core"
import { injectData, read } from "@hamur/adapter-angular"
import { probe } from "#server"
import { label } from "../label.ts"
export const reads = { row: read(probe) }
@Component({ template: "<h1>First {{ label }} {{ data().row.text }}</h1>" })
export default class Inline {
  readonly data = injectData(reads)
  readonly label = label
}
`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "the reads stamp leaves inline templates and their imports to Angular's normal reload",
    { label: "angular-reads-reload", origin: () => server.origin, output: () => server?.output() ?? "" },
    async (page) => {
      await page.goto("/inline")
      await page.waitForPage("First One read", "/inline")
      await editFileAtomically(server.root, file, (text) => text.replace("First", "Second"))
      await page.waitForPage("Second One read", "/inline")
      await editFileAtomically(server.root, "app/label.ts", (text) => text.replace("One", "Two"))
      await page.waitForPage("Second Two read", "/inline")
    },
  )
})

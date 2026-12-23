import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFile, editFileAtomically, SERVER_TIMEOUT } from "./runner.ts"

const file = "server/message.ts"
const handler = (value: string) => `import { defineHandler } from "hamur/server"
export const message = defineHandler({ method: "GET", route: "/api/message", handler: () => ({ text: "${value}" }) })
`
const pageSource = `import { read, useData } from "@hamur/adapter-react"
import { message } from "#server"
export const reads = { message: read(message) }
export default function Message() {
  const data = useData(reads)
  return <main style={{ height: 3000 }}><h1>{data.message.text}</h1><input id="draft" /></main>
}
`

browserDescribe("hamur dev, a handler used by an open page", () => {
  let server: Awaited<ReturnType<typeof dev>>
  beforeAll(async () => {
    server = await dev("react", async (root) => {
      await Bun.write(
        join(root, "app/plugins/observe.client.ts"),
        `import { definePlugin } from "hamur/app"
export default definePlugin((app) => {
  window.refreshes = 0
  app.hooks.hook("app:data:refresh", () => { window.refreshes++ })
})
`,
      )
      await Bun.write(join(root, file), handler("Original"))
      await editFile(root, "server/index.ts", (source) => source + '\nexport { message } from "./message.ts"\n')
      await Bun.write(join(root, "app/pages/message.tsx"), pageSource)
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "successful saves refresh reads in place and a failed build publishes nothing",
    { label: "react-handler-refresh", origin: () => server.origin, output: () => server?.output() ?? "" },
    async (page) => {
      await page.goto("/message")
      expect(await page.heading()).toBe("Original")
      await page.evaluate('document.getElementById("draft").value = "unsaved"; scrollTo(0, 300)')
      const save = async (value: string) => {
        await editFileAtomically(server.root, file, () => handler(value))
        await page.waitFor(
          () => page.heading(),
          (heading) => heading === value,
          value,
        )
        expect(await page.evaluate('document.getElementById("draft").value')).toBe("unsaved")
        expect(await page.evaluate("scrollY")).toBe(300)
        expect(page.documents).toHaveLength(1)
      }
      await save("First")
      await save("Second")
      const refreshes = () => page.evaluate<number>("window.refreshes")
      const before = await refreshes()
      await editFileAtomically(server.root, file, (source) => 'import "./absent.ts"\n' + source)
      await page.waitFor(
        async () => server.output(),
        (text) => text.includes("absent"),
        "the failed server build",
      )
      expect(await refreshes()).toBe(before)
      expect(await page.heading()).toBe("Second")
      await save("Corrected")
      expect(await refreshes()).toBe(before + 1)

      // Hold the user’s navigation until the browser has received the next refresh.
      await page.evaluate(`(() => {
        const nav = window.__hamurDevNavigator
        nav.beforeEach(to => to.path === "/bare" ? new Promise(resolve => { window.release = resolve }) : undefined)
        void nav.push("/bare")
      })()`)
      await page.waitFor(() => page.evaluate<boolean>("!!window.release"), Boolean, "the navigation guard")
      await editFileAtomically(server.root, file, () => handler("While navigating"))
      await page.waitFor(refreshes, (count) => count === before + 2, "the refresh during navigation")
      await page.evaluate("window.release()")
      await page.waitForPage("Bare", "/bare")
      expect(page.documents).toHaveLength(1)
    },
  )
})

browserDescribe("hamur dev, a Vue data refresh after a template edit", () => {
  let server: Awaited<ReturnType<typeof dev>>
  const component = "app/pages/message.vue"
  beforeAll(async () => {
    server = await dev("vue", async (root) => {
      await Bun.write(join(root, file), handler("Original"))
      await editFile(root, "server/index.ts", (text) => text + '\nexport { message } from "./message.ts"\n')
      await Bun.write(
        join(root, component),
        `<script lang="ts">
import { read } from "@hamur/adapter-vue"
import { message } from "#server"
export const reads = { message: read(message) }
</script>
<script setup lang="ts">
import { useData } from "@hamur/adapter-vue"
import { ref } from "vue"
const data = useData(reads)
const count = ref(0)
</script>
<template><main><h1>First {{ data.message.text }}</h1><button @click="count++">Count {{ count }}</button><input id="draft"></main></template>
`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "the first handler save after a template edit keeps the mounted page",
    { label: "vue-handler-after-template", origin: () => server.origin, output: () => server?.output() ?? "" },
    async (page) => {
      await page.goto("/message")
      await page.click("Count 0")
      await page.waitForText("Count 1")
      await page.evaluate('document.getElementById("draft").value = "unsaved"')
      await editFileAtomically(server.root, component, (text) => text.replace("First", "Second"))
      await page.waitForPage("Second Original", "/message")
      await editFileAtomically(server.root, file, () => handler("Updated"))
      await page.waitForPage("Second Updated", "/message")
      expect(await page.text()).toContain("Count 1")
      expect(await page.evaluate('document.getElementById("draft").value')).toBe("unsaved")
      expect(page.documents).toHaveLength(1)
    },
  )
})

import { afterAll, beforeAll } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, editFileAtomically, SERVER_TIMEOUT } from "./runner.ts"

browserDescribe("hamur dev, route middleware on an open Vue page", () => {
  let server: Awaited<ReturnType<typeof dev>>
  const file = "app/middleware/choose.ts"
  beforeAll(async () => {
    server = await dev("vue", async (root) => {
      for (const name of ["red", "blue"])
        await Bun.write(
          join(root, "app/layouts", name + ".vue"),
          `<template><div>${name} layout<slot /></div></template>`,
        )
      await Bun.write(
        join(root, file),
        `import { defineRouteMiddleware, setPageLayout } from "hamur/app"
export default defineRouteMiddleware((_to, _from, ctx) => { setPageLayout("red", ctx) })
`,
      )
      await Bun.write(
        join(root, "app/pages/choose.vue"),
        `<script lang="ts">
import choose from "../middleware/choose.ts"
export const meta = { middleware: [choose] }
</script>
<script setup lang="ts"></script>
<template><main>Choose</main></template>
`,
      )
    })
  }, SERVER_TIMEOUT)
  afterAll(() => server?.stop())

  browserTest(
    "saving the middleware runs it again for the current route",
    { label: "vue-middleware", origin: () => server.origin, output: () => server?.output() ?? "" },
    async (page) => {
      await page.goto("/choose")
      await page.waitForText("red layout")
      await editFileAtomically(server.root, file, (source) => source.replace('"red"', '"blue"'))
      await page.waitForText("blue layout")
    },
  )
})

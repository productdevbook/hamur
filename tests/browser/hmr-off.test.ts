import { afterAll, beforeAll, describe, expect } from "bun:test"
import { rename } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, SERVER_TIMEOUT } from "./runner.ts"

const PAGES: Record<string, { file: string; source: (heading: string) => string }> = {
  react: {
    file: "app/pages/hmr-off.tsx",
    source: (heading) => `import { useState } from "react";

export default function HmrOff() {
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1>${heading}</h1>
      <button onClick={() => setCount(count + 1)}>{\`Count \${count}\`}</button>
    </main>
  );
}
`,
  },
  vue: {
    file: "app/pages/hmr-off.vue",
    source: (heading) => `<script setup lang="ts">
import { ref } from "vue";

const count = ref(0);
</script>

<template>
  <main>
    <h1>${heading}</h1>
    <button type="button" @click="count++">Count {{ count }}</button>
  </main>
</template>
`,
  },
}

const SHOWN_MS = 20_000

/** Replaces a file in one rename, so the watcher sees one change. */
async function write(root: string, file: string, source: string): Promise<void> {
  await Bun.write(join(root, `${file}.tmp`), source)
  await rename(join(root, `${file}.tmp`), join(root, file))
}

const prepare = (library: string) => async (root: string) => {
  const config = await Bun.file(join(root, "hamur.config.ts")).text()
  await Bun.write(
    join(root, "hamur.config.ts"),
    config.replace(`framework: "${library}",`, `framework: "${library}", devServer: { hmr: false },`),
  )
  await Bun.write(join(root, PAGES[library]!.file), PAGES[library]!.source("HMR off"))
}

/** `devServer.hmr: false` turns client changes into reloads. */
browserDescribe("devServer.hmr: false", () => {
  for (const library of Object.keys(PAGES)) {
    describe(`conformance-${library} · devServer.hmr: false`, () => {
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => void (server = await dev(library, prepare(library))), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = { label: `${library}-hmr-off`, origin: () => server.origin, output: () => server?.output() ?? "" }

      browserTest(
        "a page edit reloads the document and shows the new text",
        target,
        async (page) => {
          await page.goto("/hmr-off")
          await page.waitForText("Count 0")
          await page.evaluate("window.__hamurMarker = 1")
          await write(server.root, PAGES[library]!.file, PAGES[library]!.source("HMR off edited"))
          await page.waitFor(
            () => page.evaluate("window.__hamurMarker"),
            (value) => value === undefined,
            "a reload after the page edit",
            SHOWN_MS,
          )
          await page.settle()
          await page.waitForPage("HMR off edited", "/hmr-off", SHOWN_MS)
          expect(page.documents.length).toBeGreaterThan(1)
          expect(page.problems()).toEqual([])
        },
        90_000,
      )
    })
  }
})

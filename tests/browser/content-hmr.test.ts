import { afterAll, beforeAll, describe, expect } from "bun:test"
import { rename } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, SERVER_TIMEOUT } from "./runner.ts"
import { withUse } from "../utils/config.ts"

const PAGES: Record<string, { file: string; source: string }> = {
  react: {
    file: "app/pages/content-hmr.tsx",
    source: `import { useState } from "react";
import { useAsyncData } from "@hamur/adapter-react";
import { queryCollection } from "@hamur/content/query";
import { ContentRenderer } from "@hamur/content/react";
import type { MdRoot } from "hamur/markdown";

export default function ContentHmr() {
  const { data } = useAsyncData("content:blog:hello", () => queryCollection<{ title: string; body: MdRoot }>("blog").path("/blog/hello").first());
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1>Content HMR</h1>
      <p>{\`Title: \${data?.title ?? "none"}\`}</p>
      {data ? <ContentRenderer value={data.body} /> : null}
      <button onClick={() => setCount(count + 1)}>{\`Count \${count}\`}</button>
    </main>
  );
}
`,
  },
  vue: {
    file: "app/pages/content-hmr.vue",
    source: `<script setup lang="ts">
import { ref } from "vue";
import { useAsyncData } from "@hamur/adapter-vue";
import { queryCollection } from "@hamur/content/query";
import { ContentRenderer } from "@hamur/content/vue";
import type { MdRoot } from "hamur/markdown";

const { data } = useAsyncData("content:blog:hello", () => queryCollection<{ title: string; body: MdRoot }>("blog").path("/blog/hello").first());
const count = ref(0);
</script>

<template>
  <main>
    <h1>Content HMR</h1>
    <p>Title: {{ data?.title ?? "none" }}</p>
    <ContentRenderer v-if="data" :value="data.body" />
    <button type="button" @click="count++">Count {{ count }}</button>
  </main>
</template>
`,
  },
}

const HANDLER = `import { defineHandler } from "hamur/server";
import { queryCollection } from "@hamur/content/query";

export const getHello = defineHandler({
  method: "GET",
  handler: async () => ({ title: (await queryCollection<{ title: string }>("blog").path("/blog/hello").first())?.title ?? "none" }),
});
`

/** A page with a read of a handler that queries the collection: the update asks for it again. */
const READING: Record<string, { file: string; source: string }> = {
  react: {
    file: "app/pages/content-read.tsx",
    source: `import { useState } from "react";
import { read, useData } from "@hamur/adapter-react";
import { getHello } from "#server";

export const reads = { hello: read(getHello) };

export default function ContentRead() {
  const { hello } = useData(reads);
  const [count, setCount] = useState(0);
  return (
    <main>
      <h1>Content read</h1>
      <p>{\`Read: \${hello.title}\`}</p>
      <button onClick={() => setCount(count + 1)}>{\`Count \${count}\`}</button>
    </main>
  );
}
`,
  },
  vue: {
    file: "app/pages/content-read.vue",
    source: `<script lang="ts">
import { read } from "@hamur/adapter-vue";
import { getHello } from "#server";

export const reads = { hello: read(getHello) };
</script>

<script setup lang="ts">
import { ref } from "vue";
import { useData } from "@hamur/adapter-vue";

const data = useData(reads);
const count = ref(0);
</script>

<template>
  <main>
    <h1>Content read</h1>
    <p>Read: {{ data.hello.title }}</p>
    <button type="button" @click="count++">Count {{ count }}</button>
  </main>
</template>
`,
  },
}

const CONTENT_CONFIG = `import { defineCollection, defineContentConfig } from "@hamur/content";

export default defineContentConfig({
  collections: {
    blog: defineCollection({ type: "page", source: "blog/*.md" }),
  },
});
`

const POST = "content/blog/hello.md"
const post = (title: string, body: string) => `---\ntitle: ${title}\n---\n\n${body}\n`
const UPDATED_MS = 2_000

/** Replaces a file in one rename, so the watcher sees one change. */
async function write(root: string, file: string, source: string): Promise<void> {
  await Bun.write(join(root, `${file}.tmp`), source)
  await rename(join(root, `${file}.tmp`), join(root, file))
}

const prepare = (library: string) => async (root: string) => {
  const config = await Bun.file(join(root, "hamur.config.ts")).text()
  await Bun.write(
    join(root, "hamur.config.ts"),
    'import content from "@hamur/content";\n' + withUse(config, "content()"),
  )
  await Bun.write(join(root, "content.config.ts"), CONTENT_CONFIG)
  await Bun.write(join(root, POST), post("One", "Body one."))
  await Bun.write(join(root, PAGES[library]!.file), PAGES[library]!.source)
  await Bun.write(join(root, READING[library]!.file), READING[library]!.source)
  await Bun.write(join(root, "server/content-hmr.ts"), HANDLER)
  const door = await Bun.file(join(root, "server/index.ts")).text()
  await Bun.write(join(root, "server/index.ts"), `${door}export { getHello } from "./content-hmr.ts";\n`)
}

/** A saved content file reaches the page that reads it without a reload. */
browserDescribe("content reload in hamur dev", () => {
  for (const library of Object.keys(PAGES)) {
    describe(`conformance-${library} · content`, () => {
      let server: Awaited<ReturnType<typeof dev>>
      beforeAll(async () => void (server = await dev(library, prepare(library))), SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-content-hmr`,
        origin: () => server.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "editing a Markdown title updates the page text within 2 s, with the counter kept and no reload",
        target,
        async (page) => {
          try {
            await page.goto("/content-hmr")
            await page.waitForText("Title: One")
            await page.waitForText("Body one.")
            for (let n = 0; n < 2; n++) {
              await page.click(`Count ${n}`)
              await page.waitForText(`Count ${n + 1}`)
            }
            await page.evaluate("window.__hamurMarker = 1")
            await write(server.root, POST, post("Two", "Body two."))
            await page.waitForText("Title: Two", UPDATED_MS)
            await page.waitForText("Body two.", UPDATED_MS)
            expect((await page.text()).split("\n")).toContain("Count 2")
            expect(await page.evaluate("window.__hamurMarker")).toBe(1)
            expect(page.documents).toHaveLength(1)
            expect(page.problems()).toEqual([])
          } finally {
            await write(server.root, POST, post("One", "Body one."))
          }
        },
        90_000,
      )

      browserTest(
        "editing a Markdown title asks again for the read whose handler queried it, with the counter kept and no reload",
        target,
        async (page) => {
          try {
            await page.goto("/content-read")
            await page.waitForText("Read: One")
            for (let n = 0; n < 2; n++) {
              await page.click(`Count ${n}`)
              await page.waitForText(`Count ${n + 1}`)
            }
            await page.evaluate("window.__hamurMarker = 1")
            await write(server.root, POST, post("Three", "Body three."))
            await page.waitForText("Read: Three", UPDATED_MS)
            expect((await page.text()).split("\n")).toContain("Count 2")
            expect(await page.evaluate("window.__hamurMarker")).toBe(1)
            expect(page.documents).toHaveLength(1)
            expect(page.problems()).toEqual([])
          } finally {
            await write(server.root, POST, post("One", "Body one."))
          }
        },
        90_000,
      )
    })
  }
})

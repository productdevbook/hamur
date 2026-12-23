import { afterAll, beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewFixture, SERVER_TIMEOUT, type Page } from "./runner.ts"

interface Library {
  extension: string
  /** An island that calls no hook of Hamur's. */
  first: string
  /** An island whose hooks read the head, the async data and the router, each of which its page's app gets with it. */
  late: string
  page: string
}

const hooks = (library: string) => `import { useAsyncData, useHead, useRouter } from "@hamur/adapter-${library}"`

const jsx = (library: string, imports: string, state: string, shown: string, data: string): Library => ({
  extension: "tsx",
  first: `${imports}\nexport default function First() {\n  ${state}\n  return <button type="button" id="first" onClick={() => add()}>{\`first \${${shown}}\`}</button>\n}\n`,
  late: `${hooks(library)}\nexport default function Late() {\n  const { data } = useAsyncData("late", async () => 7, { server: false })\n  useHead(${library === "solid" ? "() => " : ""}({ title: \`Late \${${data}}\` }))\n  const router = useRouter()\n  return <p id="late">{\`\${${data}} \${typeof router.push}\`}</p>\n}\n`,
  page: `import { Island } from "@hamur/adapter-${library}"\nimport First from "../islands/First.tsx"\nimport Late from "../islands/Late.tsx"\nexport const meta = { hydrate: "islands" }\nexport default function Parts() {\n  return <main><Island component={First} /><Island component={Late} on="interaction" /></main>\n}\n`,
})

const LIBRARIES: Record<string, Library> = {
  react: jsx(
    "react",
    'import { useState } from "react"',
    "const [n, set] = useState(0); const add = () => set(n + 1)",
    "n",
    "data",
  ),
  preact: jsx(
    "preact",
    'import { useState } from "preact/hooks"',
    "const [n, set] = useState(0); const add = () => set(n + 1)",
    "n",
    "data",
  ),
  solid: jsx(
    "solid",
    'import { createSignal } from "solid-js"',
    "const [n, set] = createSignal(0); const add = () => set(n() + 1)",
    "n()",
    "data()",
  ),
  vue: {
    extension: "vue",
    first:
      '<script setup lang="ts">\nimport { ref } from "vue"\nconst n = ref(0)\n</script>\n<template><button type="button" id="first" @click="n++">first {{ n }}</button></template>\n',
    late: `<script setup lang="ts">\n${hooks("vue")}\nconst { data } = useAsyncData("late", async () => 7, { server: false })\nuseHead(() => ({ title: "Late " + data.value }))\nconst kind = typeof useRouter().push\n</script>\n<template><p id="late">{{ data }} {{ kind }}</p></template>\n`,
    page: '<script lang="ts">\nexport const meta = { hydrate: "islands" }\n</script>\n<script setup lang="ts">\nimport { Island } from "@hamur/adapter-vue"\nimport First from "../islands/First.vue"\nimport Late from "../islands/Late.vue"\n</script>\n<template><main><Island :component="First" /><Island :component="Late" on="interaction" /></main></template>\n',
  },
  svelte: {
    extension: "svelte",
    first:
      '<script lang="ts">\n  let n = $state(0)\n</script>\n<button type="button" id="first" onclick={() => n++}>first {n}</button>\n',
    late: `<script lang="ts">\n${hooks("svelte")}\nconst late = useAsyncData("late", async () => 7, { server: false })\nuseHead(() => ({ title: "Late " + late.data }))\nconst kind = typeof useRouter().push\n</script>\n<p id="late">{late.data} {kind}</p>\n`,
    page: '<script module lang="ts">\n  export const meta = { hydrate: "islands" }\n</script>\n<script lang="ts">\n  import { Island } from "@hamur/adapter-svelte"\n  import First from "../islands/First.svelte"\n  import Late from "../islands/Late.svelte"\n</script>\n<main><Island component={First} /><Island component={Late} on="interaction" /></main>\n',
  },
}

const textOf = (page: Page, id: string) =>
  page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)
const title = (page: Page) => page.evaluate<string>("document.title")

for (const [library, { extension, first, late, page: source }] of Object.entries(LIBRARIES))
  browserDescribe(`the parts of an island page's app · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const target = { label: library, origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      server = await previewFixture(`islands-${library}`, `island-parts-${library}`, async (root) => {
        await Bun.write(join(root, `app/islands/First.${extension}`), first)
        await Bun.write(join(root, `app/islands/Late.${extension}`), late)
        await Bun.write(join(root, `app/pages/parts.${extension}`), source)
      })
    }, SERVER_TIMEOUT)
    afterAll(() => server?.stop())

    browserTest(
      "an island that starts after another one gets the head, the async data and the router its hooks read",
      target,
      async (page) => {
        await page.gotoScriptFree("/parts")
        await page.waitFor(
          async () => {
            await page.evaluate('document.getElementById("first")?.click()')
            return textOf(page, "first")
          },
          (text) => /^first [1-9]/.test(text ?? ""),
          "the first island to count",
        )
        const requested = page.requests.length
        expect(await title(page)).not.toBe("Late 7")
        await page.evaluate('document.getElementById("late")?.click()')
        await page.waitFor(
          () => title(page),
          (value) => value === "Late 7",
          "the title the late island sets",
        )
        await page.waitFor(
          () => textOf(page, "late"),
          (text) => text === "7 function",
          "the late island's data",
        )
        expect(page.requests.length).toBeGreaterThan(requested)
        expect(page.problems()).toEqual([])
      },
    )
  })

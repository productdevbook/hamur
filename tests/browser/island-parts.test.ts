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
  /** An island that imports `app/waves/wide.ts`, which imports `app/waves/base.ts`, and has an `import()`. */
  deep: string
  /** Renders the island files `names`, each waiting for `on`. */
  waves: (on: string, ...names: string[]) => string
}

const hooks = (library: string) => `import { useAsyncData, useHead, useRouter } from "@hamur/adapter-${library}"`

/** Two islands share `wide.ts` and all three `base.ts`, so each is a chunk of its own, one behind the other. */
const WAVES: Record<string, string> = {
  "base.ts": "export const base = (): number => document.images.length\n",
  "wide.ts": 'import { base } from "./base.ts"\nexport const wide = (): number => base() + document.links.length\n',
  "later.ts": 'export default "later"\n',
}
const DEEP =
  'import { wide } from "../waves/wide.ts"\nconst run = () => {\n  wide()\n  void import("../waves/later.ts").then((module) => (document.title = module.default))\n}'

const importsOf = (names: string[], extension: string) =>
  names.map((name) => `import ${name} from "../islands/${name}.${extension}"\n`).join("")
const islandsOf = (names: string[], on: string, component: (name: string) => string) =>
  names.map((name) => `<Island ${component(name)} on="${on}" />`).join("")

const jsx = (library: string, imports: string, state: string, shown: string, data: string): Library => ({
  extension: "tsx",
  first: `${imports}\nexport default function First() {\n  ${state}\n  return <button type="button" id="first" onClick={() => add()}>{\`first \${${shown}}\`}</button>\n}\n`,
  late: `${hooks(library)}\nexport default function Late() {\n  const { data } = useAsyncData("late", async () => 7, { server: false })\n  useHead(${library === "solid" ? "() => " : ""}({ title: \`Late \${${data}}\` }))\n  const router = useRouter()\n  return <p id="late">{\`\${${data}} \${typeof router.push}\`}</p>\n}\n`,
  page: `import { Island } from "@hamur/adapter-${library}"\nimport First from "../islands/First.tsx"\nimport Late from "../islands/Late.tsx"\nexport const meta = { hydrate: "islands" }\nexport default function Parts() {\n  return <main><Island component={First} /><Island component={Late} on="interaction" /></main>\n}\n`,
  deep: `${DEEP}\nexport default function Deep() {\n  return <button type="button" id="deep" onClick={() => run()}>deep</button>\n}\n`,
  waves: (on, ...names) =>
    `import { Island } from "@hamur/adapter-${library}"\n${importsOf(names, "tsx")}export const meta = { hydrate: "islands" }\nexport default function Waves() {\n  return <main>${islandsOf(names, on, (name) => `component={${name}}`)}</main>\n}\n`,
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
    deep: `<script setup lang="ts">\n${DEEP}\n</script>\n<template><button type="button" id="deep" @click="run()">deep</button></template>\n`,
    waves: (on, ...names) =>
      `<script lang="ts">\nexport const meta = { hydrate: "islands" }\n</script>\n<script setup lang="ts">\nimport { Island } from "@hamur/adapter-vue"\n${importsOf(names, "vue")}</script>\n<template><main>${islandsOf(names, on, (name) => `:component="${name}"`)}</main></template>\n`,
  },
  svelte: {
    extension: "svelte",
    first:
      '<script lang="ts">\n  let n = $state(0)\n</script>\n<button type="button" id="first" onclick={() => n++}>first {n}</button>\n',
    late: `<script lang="ts">\n${hooks("svelte")}\nconst late = useAsyncData("late", async () => 7, { server: false })\nuseHead(() => ({ title: "Late " + late.data }))\nconst kind = typeof useRouter().push\n</script>\n<p id="late">{late.data} {kind}</p>\n`,
    page: '<script module lang="ts">\n  export const meta = { hydrate: "islands" }\n</script>\n<script lang="ts">\n  import { Island } from "@hamur/adapter-svelte"\n  import First from "../islands/First.svelte"\n  import Late from "../islands/Late.svelte"\n</script>\n<main><Island component={First} /><Island component={Late} on="interaction" /></main>\n',
    deep: `<script lang="ts">\n${DEEP}\n</script>\n<button type="button" id="deep" onclick={() => run()}>deep</button>\n`,
    waves: (on, ...names) =>
      `<script module lang="ts">\n  export const meta = { hydrate: "islands" }\n</script>\n<script lang="ts">\nimport { Island } from "@hamur/adapter-svelte"\n${importsOf(names, "svelte")}</script>\n<main>${islandsOf(names, on, (name) => `component={${name}}`)}</main>\n`,
  },
}

const textOf = (page: Page, id: string) =>
  page.evaluate<string | null>(`document.getElementById(${JSON.stringify(id)})?.textContent ?? null`)
const title = (page: Page) => page.evaluate<string>("document.title")

/** The page's chunk table without the prefix of its keys, the URLs of the files `waiting` lists, and that of `replay-taps.ts`. */
const readChunks = (page: Page) =>
  page.evaluate<{ table: Record<string, string>; waiting: string[]; replay: string }>(`(() => {
    const payload = [...document.querySelectorAll('script[type="application/json"]')].map((script) => JSON.parse(script.textContent)).find((data) => data.chunks)
    const { imports } = JSON.parse(document.querySelector('script[type="importmap"]').textContent)
    const strip = (key) => key.slice(key.indexOf("/") + 1)
    return {
      table: Object.fromEntries(Object.entries(payload.chunks).map(([key, url]) => [strip(key), new URL(url, location.href).href])),
      waiting: (payload.waiting?.keys ?? []).map((key) => new URL(imports["#hamur-chunk/" + key], location.href).href),
      replay: new URL([...document.scripts].find((script) => !script.src && script.textContent.includes("compositionend")).textContent.match(/\\/_hamur\\/\\w+\\.js/)[0], location.href).href,
    }
  })()`)

for (const [library, { extension, first, late, page: source, deep, waves }] of Object.entries(LIBRARIES))
  browserDescribe(`the parts of an island page's app · ${library}`, () => {
    let server: Awaited<ReturnType<typeof previewFixture>> | undefined
    const target = { label: library, origin: () => server!.origin, output: () => server?.output() ?? "" }

    beforeAll(async () => {
      server = await previewFixture(`islands-${library}`, `island-parts-${library}`, async (root) => {
        await Bun.write(join(root, `app/islands/First.${extension}`), first)
        await Bun.write(join(root, `app/islands/Late.${extension}`), late)
        await Bun.write(join(root, `app/pages/parts.${extension}`), source)
        for (const [name, text] of Object.entries(WAVES)) await Bun.write(join(root, "app/waves", name), text)
        await Bun.write(join(root, `app/islands/Deep.${extension}`), deep)
        const variant = (module: string) =>
          deep
            .replace(/import \{ wide \}[^\n]*/, `import { ${module} as wide } from "../waves/${module}.ts"`)
            .replace("wide()", `wide(); console.debug("${module}")`)
        await Bun.write(join(root, `app/islands/Wide.${extension}`), variant("wide"))
        await Bun.write(join(root, `app/islands/Base.${extension}`), variant("base"))
        await Bun.write(join(root, `app/pages/waves.${extension}`), waves("interaction", "Deep"))
        await Bun.write(join(root, `app/pages/others.${extension}`), waves("visible", "Wide", "Base"))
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

    browserTest("a tap on an island that has hydrated asks for no file", target, async (page) => {
      await page.gotoScriptFree("/parts")
      await page.waitFor(
        () =>
          page.evaluate<boolean>(`(() => {
            const taps = globalThis[Object.keys(globalThis).find((key) => key.endsWith("_taps"))]
            return taps.done.has(taps.rootOf(document.getElementById("first")))
          })()`),
        Boolean,
        "the first island to hydrate",
      )
      await page.waitForQuiet()
      const { replay } = await readChunks(page)
      const requested = page.requests.length
      await page.evaluate('document.getElementById("first").click()')
      await page.waitFor(
        () => textOf(page, "first"),
        (text) => text === "first 1",
        "the first island to count once",
      )
      await page.waitForQuiet()
      expect(page.requests).toHaveLength(requested)
      expect(page.requests).not.toContain(replay)
      expect(page.problems()).toEqual([])
    })

    browserTest(
      "an island a directive starts asks for every file it imports in one wave, and for none before",
      target,
      async (page) => {
        await page.gotoScriptFree("/waves")
        await page.waitForQuiet()
        const { table, waiting, replay } = await readChunks(page)
        const own = Object.entries(table).flatMap(([key, url]) =>
          /^(?:islands\/|island-libraries\/|(?:island-app|chunk-graph)$)/.test(key) ? [url] : [],
        )
        expect(waiting.length).toBeGreaterThanOrEqual(2)
        for (const url of [...own, ...waiting]) expect(page.requests).not.toContain(url)
        const start = page.requests.length
        const js = (from: number) => page.requests.slice(from).filter((url) => new URL(url).pathname.endsWith(".js"))
        const asked = [...own, ...waiting]
        await page.session.send("Fetch.enable", { patterns: asked.map((urlPattern) => ({ urlPattern })) })
        await page.evaluate('document.getElementById("deep").click()')
        await page.waitFor(
          async () => asked.filter((url) => !js(start).includes(url)),
          (missing) => missing.length === 0,
          "every file of the island while none has arrived",
        )
        const first = new Set(js(start))
        await page.session.send("Fetch.disable")
        await page.waitFor(
          async () => {
            await page.evaluate('document.getElementById("deep").click()')
            return title(page)
          },
          (value) => value === "later",
          "the chunk the island imports as it is clicked",
        )
        await page.waitForQuiet()
        const second = js(start).filter((url) => !first.has(url))
        expect(second).toHaveLength(2)
        expect(second).toContain(replay)
        const [later] = second.filter((url) => url !== replay)
        expect(await (await fetch(later!)).text()).toContain('"later"')
        const loaded = page.requests.filter((url) => new URL(url).pathname.endsWith(".js"))
        expect(loaded).toHaveLength(new Set(loaded).size)
        expect(page.requests.filter((url) => new URL(url).pathname.endsWith(".json")).length).toBeGreaterThan(0)
        expect(page.problems()).toEqual([])
      },
    )
  })

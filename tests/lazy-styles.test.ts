import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { join } from "node:path"
import { buildFixture, type Fixture } from "./utils/app.ts"

const PART = ".late-part{color:rgb(1,2,3)}"
const META = `export const meta = { layout: false, rules: { stream: true } }`
const SLOW = "await new Promise((resolve) => setTimeout(resolve, 80))"

/** `/late` renders what an `import()` loads; where the library waits for one, a slow part around it, so that it starts after the shell. */
const FILES: Record<string, Record<string, string>> = {
  react: {
    "app/pages/late.tsx": `import { lazy, Suspense } from "react"
const Outer = lazy(() => import("../parts/Outer.tsx"))
${META}
export default function Late() { return <main><h1>Late</h1><Suspense fallback={<i>wait</i>}><Outer /></Suspense></main> }`,
    "app/parts/Outer.tsx": `import { lazy } from "react"
const Part = lazy(() => import("./Part.tsx"))
${SLOW}
export default function Outer() { return <section><Part /></section> }`,
    "app/parts/Part.tsx": `import "./part.css"
export default function Part() { return <p className="late-part">late</p> }`,
  },
  preact: {
    "app/pages/late.tsx": `import { lazy, Suspense } from "preact/compat"
const Outer = lazy(() => import("../parts/Outer.tsx"))
${META}
export default function Late() { return <main><h1>Late</h1><Suspense fallback={<i>wait</i>}><Outer /></Suspense></main> }`,
    "app/parts/Outer.tsx": `import { lazy } from "preact/compat"
const Part = lazy(() => import("./Part.tsx"))
${SLOW}
export default function Outer() { return <section><Part /></section> }`,
    "app/parts/Part.tsx": `import "./part.css"
export default function Part() { return <p class="late-part">late</p> }`,
  },
  solid: {
    "app/pages/late.tsx": `import { defineLazyHydrationComponent } from "@hamur/adapter-solid"
const Part = defineLazyHydrationComponent("visible", () => import("../parts/Part.tsx"))
${META}
export default function Late() { return <main><h1>Late</h1><Part /></main> }`,
    "app/parts/Part.tsx": `import "./part.css"
export default function Part() { return <p class="late-part">late</p> }`,
  },
  vue: {
    "app/pages/late.vue": `<script lang="ts">${META}</script>
<script setup lang="ts">
import { defineAsyncComponent } from "vue"
const Outer = defineAsyncComponent(() => import("../parts/Outer.vue"))
</script>
<template><main><h1>Late</h1><Outer /></main></template>`,
    "app/parts/Outer.vue": `<script lang="ts">${SLOW}</script>
<script setup lang="ts">
import { defineAsyncComponent } from "vue"
const Part = defineAsyncComponent(() => import("./Part.vue"))
</script>
<template><section><Part /></section></template>`,
    "app/parts/Part.vue": `<script setup lang="ts">import "./part.css"</script>
<template><p class="late-part">late</p></template>`,
  },
  svelte: {
    "app/pages/late.svelte": `<script module lang="ts">
  import { defineLazyHydrationComponent } from "@hamur/adapter-svelte"
  const Part = defineLazyHydrationComponent("visible", () => import("../parts/Part.svelte"))
  ${META}
</script>
<main><h1>Late</h1><Part /></main>`,
    "app/parts/Part.svelte": `<script lang="ts">import "./part.css"</script>
<p class="late-part">late</p>`,
  },
  angular: {
    "app/pages/late.ts": `import { Component } from "@angular/core"
import { Part } from "../parts/Part.ts"
${META}
@Component({ imports: [Part], template: "<main><h1>Late</h1>@defer (hydrate on viewport) { <late-part /> }</main>" })
export default class Late {}`,
    "app/parts/Part.ts": `import { Component } from "@angular/core"
import "./part.css"
@Component({ selector: "late-part", template: '<p class="late-part">late</p>' })
export class Part {}`,
  },
  html: {
    "app/pages/late.ts": `import { defineLazyHydrationComponent } from "@hamur/adapter-html"
const Part = defineLazyHydrationComponent("visible", () => import("../parts/Part.ts"))
${META}
export default function Late(): string { return \`<main><h1>Late</h1>\${Part({})}</main>\` }`,
    "app/parts/Part.ts": `import "./part.css"
export default function Part(): string { return '<p class="late-part">late</p>' }`,
  },
  qwik: {
    "app/pages/late.tsx": `import { component$ } from "@qwik.dev/core"
import Part from "../parts/Part.tsx"
${META}
export default component$(() => <main><h1>Late</h1><Part /></main>)`,
    "app/parts/Part.tsx": `import { component$ } from "@qwik.dev/core"
import "./part.css"
export default component$(() => <p class="late-part">late</p>)`,
  },
}

/** Where the document links the stylesheet with `rule`, and its URL. */
async function linkOf(
  app: Fixture,
  html: string,
  rule = PART.slice(0, 10),
): Promise<{ at: number; url: string } | undefined> {
  for (const found of html.matchAll(/<link rel="stylesheet" href="([^"]+)"/g))
    if ((await Bun.file(join(app.root, ".output/public", found[1]!)).text()).includes(rule))
      return { at: found.index, url: found[1]! }
  return undefined
}

describe.each(Object.keys(FILES))("the CSS of what a page loads with import(): %s", (library) => {
  let app: Fixture
  beforeAll(async () => {
    app = await buildFixture(`page-reads-${library}`, {
      prepare: async (root) => {
        await Bun.write(join(root, "app/parts/part.css"), PART)
        for (const [file, source] of Object.entries(FILES[library]!)) await Bun.write(join(root, file), source)
      },
    })
  }, 90_000)
  afterAll(() => app?.close())

  test("is linked in the head of the first document that shows it, which the server sends in parts, and of the next", async () => {
    for (const request of ["first", "second"]) {
      const response = await app.fetch("/late", { headers: { accept: "text/html" } })
      const html = await response.text()
      expect(html, request).toContain("late-part")
      const link = await linkOf(app, html)
      expect(link, request).toBeDefined()
      expect(link!.at, request).toBeLessThan(html.indexOf("</head>"))
      expect(html.split(`<link rel="stylesheet" href="${link!.url}"`), request).toHaveLength(2)
    }
  })
})

describe("the CSS of what a streamed page shows", () => {
  let app: Fixture
  beforeAll(async () => {
    app = await buildFixture("page-reads-react", {
      prepare: async (root) => {
        const pick = (wait: string) => `import { lazy, Suspense, use } from "react"
import { useRoute } from "@hamur/adapter-react"
const Table = lazy(() => import("../../parts/Table.tsx"))
const Chart = lazy(() => import("../../parts/Chart.tsx"))
export const meta = { layout: false }
function Picked({ kind }: { kind: Promise<string> | string }) {
  const shown = typeof kind === "string" ? kind : use(kind)
  return shown === "chart" ? <Chart /> : <Table />
}
export default function Pick() {
  const id = String(useRoute().params.id)
  return <main><h1>Pick</h1><Suspense fallback={<i>wait</i>}><Picked kind={${wait}} /></Suspense></main>
}`
        await Bun.write(
          join(root, "app/pages/slow/[id].tsx"),
          pick("new Promise<string>((done) => setTimeout(done, 80, id))"),
        )
        await Bun.write(join(root, "app/pages/quick/[id].tsx"), pick("id"))
        for (const name of ["table", "chart"]) {
          await Bun.write(join(root, `app/parts/${name}.css`), `.${name}-part{color:red}`)
          await Bun.write(
            join(root, `app/parts/${name === "table" ? "Table" : "Chart"}.tsx`),
            `import "./${name}.css"
export default function Part() { return <p className="${name}-part">${name}</p> }`,
          )
        }
      },
    })
  }, 90_000)
  afterAll(() => app?.close())
  const page = async (path: string) => (await app.fetch(path, { headers: { accept: "text/html" } })).text()

  test("is only that of the parts that ran when nothing on the page waits", async () => {
    await page("/quick/table")
    const html = await page("/quick/table")
    expect(await linkOf(app, html, ".table-part")).toBeDefined()
    expect(await linkOf(app, html, ".chart-part")).toBeUndefined()
  })

  test("is in its head when it was decided after the head was sent, also once the page answered with another part", async () => {
    for (const path of ["/slow/table", "/slow/table", "/slow/chart", "/slow/chart"]) {
      const html = await page(path)
      const name = path.slice(6)
      expect(html, path).toContain(`class="${name}-part"`)
      const link = await linkOf(app, html, `.${name}-part`)
      expect(link?.at ?? Infinity, path).toBeLessThan(html.indexOf("</head>"))
    }
  })
})

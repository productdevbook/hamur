import { afterAll, beforeAll, expect } from "bun:test"
import { mkdir, symlink } from "node:fs/promises"
import { join } from "node:path"
import {
  browserDescribe,
  browserTest,
  devFixture,
  editFile,
  previewFixture,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"

const PAGE_META = `export const meta = { hydrate: "islands" }`

const STYLED_VUE = `<script setup lang="ts">
import { ref } from "vue"
const props = defineProps<{ start: number; label: string }>()
const count = ref(props.start)
</script>

<template>
  <button type="button" id="made" class="made" @click="count++">{{ \`\${props.label} \${count}\` }}</button>
</template>

<style>
.made {
  outline: 3px solid rgb(1, 2, 3);
}
</style>
`

const STYLED_REACT = `import { useState } from "react"
import "./made.css"

export default function Made({ start, label }: { start: number; label: string }) {
  const [count, setCount] = useState(start)
  return (
    <button type="button" id="made" className="made" onClick={() => setCount(count + 1)}>
      {\`\${label} \${count}\`}
    </button>
  )
}
`

const MADE_REACT = {
  "app/islands/react/Made.tsx": STYLED_REACT,
  "app/islands/react/made.css": ".made {\n  outline: 3px solid rgb(1, 2, 3);\n}\n",
}
const MADE_VUE = { "app/islands/vue/Made.vue": STYLED_VUE }

/** The page `/made`, an island page whose island of the host's own library shows an `Island` of another library at a click, and gives it a new label at another. */
const HOSTS: Record<string, { fixture: string; files: Record<string, string> }> = {
  react: {
    fixture: "islands-react-hosts",
    files: {
      ...MADE_VUE,
      "app/islands/Opener.tsx": `import { Island } from "@hamur/adapter-react"
import { useState } from "react"
import Made from "#app/islands/vue/Made"

export default function Opener() {
  const [open, setOpen] = useState(false)
  const [label, setLabel] = useState("First")
  return (
    <div>
      <button type="button" id="open" onClick={() => setOpen(!open)}>
        Open
      </button>
      <button type="button" id="rename" onClick={() => setLabel("Second")}>
        Rename
      </button>
      {open ? <Island component={Made} props={{ start: 1, label }} /> : null}
    </div>
  )
}
`,
      "app/pages/made.css": "#open {\n  color: rgb(4, 5, 6);\n}\n",
      "app/pages/made.tsx": `import { Island } from "@hamur/adapter-react"
import Opener from "../islands/Opener.tsx"
import "./made.css"

${PAGE_META}

export default function MadePage() {
  return <Island component={Opener} />
}
`,
    },
  },
  preact: {
    fixture: "islands-host-preact",
    files: {
      ...MADE_REACT,
      "app/islands/Opener.tsx": `import { Island } from "@hamur/adapter-preact"
import { useState } from "preact/hooks"
import Made from "#app/islands/react/Made"

export default function Opener() {
  const [open, setOpen] = useState(false)
  const [label, setLabel] = useState("First")
  return (
    <div>
      <button type="button" id="open" onClick={() => setOpen(!open)}>
        Open
      </button>
      <button type="button" id="rename" onClick={() => setLabel("Second")}>
        Rename
      </button>
      {open ? <Island component={Made} props={{ start: 1, label }} /> : null}
    </div>
  )
}
`,
      "app/pages/made.tsx": `import { Island } from "@hamur/adapter-preact"
import Opener from "../islands/Opener.tsx"

${PAGE_META}

export default function MadePage() {
  return <Island component={Opener} />
}
`,
    },
  },
  solid: {
    fixture: "islands-host-solid",
    files: {
      ...MADE_REACT,
      "app/islands/Opener.tsx": `import { Island } from "@hamur/adapter-solid"
import { createSignal, Show } from "solid-js"
import Made from "#app/islands/react/Made"

export default function Opener() {
  const [open, setOpen] = createSignal(false)
  const [label, setLabel] = createSignal("First")
  return (
    <div>
      <button type="button" id="open" onClick={() => setOpen(!open())}>
        Open
      </button>
      <button type="button" id="rename" onClick={() => setLabel("Second")}>
        Rename
      </button>
      <Show when={open()}>
        <Island component={Made} props={{ start: 1, label: label() }} />
      </Show>
    </div>
  )
}
`,
      "app/pages/made.tsx": `import { Island } from "@hamur/adapter-solid"
import Opener from "../islands/Opener.tsx"

${PAGE_META}

export default function MadePage() {
  return <Island component={Opener} />
}
`,
    },
  },
  vue: {
    fixture: "islands-host-vue",
    files: {
      ...MADE_REACT,
      "app/islands/Opener.vue": `<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import { ref } from "vue"
import Made from "#app/islands/react/Made"

const open = ref(false)
const label = ref("First")
</script>

<template>
  <div>
    <button type="button" id="open" @click="open = !open">Open</button>
    <button type="button" id="rename" @click="label = 'Second'">Rename</button>
    <Island v-if="open" :component="Made" :props="{ start: 1, label }" />
  </div>
</template>
`,
      "app/pages/made.vue": `<script lang="ts">
${PAGE_META}
</script>

<script setup lang="ts">
import { Island } from "@hamur/adapter-vue"
import Opener from "../islands/Opener.vue"
</script>

<template>
  <Island :component="Opener" />
</template>
`,
    },
  },
  svelte: {
    fixture: "islands-host-svelte",
    files: {
      ...MADE_VUE,
      "app/islands/Opener.svelte": `<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Made from "#app/islands/vue/Made"

  let open = $state(false)
  let label = $state("First")
</script>

<div>
  <button type="button" id="open" onclick={() => (open = !open)}>Open</button>
  <button type="button" id="rename" onclick={() => (label = "Second")}>Rename</button>
  {#if open}
    <Island component={Made} props={{ start: 1, label }} />
  {/if}
</div>
`,
      "app/pages/made.svelte": `<script module lang="ts">
  ${PAGE_META}
</script>

<script lang="ts">
  import { Island } from "@hamur/adapter-svelte"
  import Opener from "../islands/Opener.svelte"
</script>

<Island component={Opener} />
`,
    },
  },
  angular: {
    fixture: "islands-host-angular",
    files: {
      ...MADE_VUE,
      "app/islands/Opener.ts": `import { Component, signal } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import Made from "#app/islands/vue/Made"

@Component({
  imports: [Island],
  template: \`<div>
    <button type="button" id="open" (click)="open.set(!open())">Open</button>
    <button type="button" id="rename" (click)="label.set('Second')">Rename</button>
    @if (open()) {
      <hamur-island [component]="made" [props]="{ start: 1, label: label() }" />
    }
  </div>\`,
})
export default class Opener {
  readonly made = Made
  readonly open = signal(false)
  readonly label = signal("First")
}
`,
      "app/pages/made.ts": `import { Component } from "@angular/core"
import { Island } from "@hamur/adapter-angular"
import Opener from "../islands/Opener.ts"

${PAGE_META}

@Component({
  imports: [Island],
  template: \`<hamur-island [component]="opener" />\`,
})
export default class MadePage {
  readonly opener = Opener
}
`,
    },
  },
}

const text = (page: Page) =>
  page.evaluate<string | null>(`document.getElementById("made")?.textContent?.trim() ?? null`)
const click = (page: Page, id: string) => page.evaluate(`void document.getElementById(${JSON.stringify(id)}).click()`)
const shows = (page: Page, value: string | null) =>
  page.waitFor(
    () => text(page),
    (current) => current === value,
    `the made island to show ${value}`,
  )

async function openMade(page: Page): Promise<void> {
  await page.gotoScriptFree("/made")
  await page.waitFor(
    async () => {
      if ((await text(page)) === null) await click(page, "open")
      await Bun.sleep(300)
      return text(page)
    },
    (value) => value !== null,
    "the island the click makes",
  )
}

for (const [host, { fixture, files }] of Object.entries(HOSTS))
  for (const mode of host === "react" ? (["build", "dev"] as const) : (["build"] as const))
    browserDescribe(`an island made in the browser on a ${host} island page · ${mode}`, () => {
      let server: Awaited<ReturnType<typeof previewFixture>> | undefined
      beforeAll(async () => {
        server = await (mode === "dev" ? devFixture : previewFixture)(
          fixture,
          `island-made-${host}-${mode}`,
          async (root) => {
            if (fixture === "islands-react-hosts") {
              await mkdir(join(root, "node_modules/@acme"), { recursive: true })
              for (const kit of ["solid-kit", "multi-kit"])
                await symlink(join(root, "packages", kit), join(root, "node_modules/@acme", kit))
            }
            for (const [file, source] of Object.entries(files)) await Bun.write(join(root, file), source)
            await editFile(root, "hamur.config.ts", (source) =>
              source.replace(/framework: "\w+",/, (match) => `${match} islands: true,`),
            )
          },
        )
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `island-made-${host}-${mode}`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "it mounts with its styles, counts, takes new props with its state kept, and mounts anew when shown again",
        target,
        async (page) => {
          await openMade(page)
          await shows(page, "First 1")
          expect(await page.evaluate<string>(`getComputedStyle(document.getElementById("made")).outlineColor`)).toBe(
            "rgb(1, 2, 3)",
          )
          if (mode === "build")
            expect(
              await page.evaluate<number>(
                `[...document.styleSheets].flatMap((sheet) => [...sheet.cssRules]).filter((rule) => rule.selectorText === ".made").length`,
              ),
            ).toBe(1)
          await click(page, "made")
          await shows(page, "First 2")
          await click(page, "rename")
          await shows(page, "Second 2")
          await click(page, "open")
          await shows(page, null)
          await click(page, "open")
          await shows(page, "Second 1")
          await click(page, "made")
          await shows(page, "Second 2")
          expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        },
      )
    })

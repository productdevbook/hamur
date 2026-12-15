import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, readdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { diagnostic } from "../packages/hamur/src/shared/diagnostic-link.ts"
import mail from "../packages/mail/src/index.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"

const TIMEOUT = 120_000

const LIBRARIES = ["react", "preact", "solid", "vue", "svelte", "html", "angular"] as const
type Library = (typeof LIBRARIES)[number]

const EXTENSIONS: Record<Library, string> = {
  react: ".tsx",
  preact: ".tsx",
  solid: ".tsx",
  vue: ".vue",
  svelte: ".svelte",
  html: ".ts",
  angular: ".ts",
}

const JSX = `export default function Welcome(props: { name: string }) {
  return (
    <div style={{ padding: "24px" }}>
      <h1>Welcome, {props.name}</h1>
      <p>
        <a href="/dashboard">Open your dashboard</a>
      </p>
    </div>
  )
}
`

const WELCOME: Record<Library, string> = {
  react: JSX,
  preact: JSX,
  solid: JSX,
  vue: `<script setup lang="ts">
defineProps<{ name: string }>()
</script>

<template>
  <div style="padding: 24px">
    <h1>Welcome, {{ name }}</h1>
    <p><a href="/dashboard">Open your dashboard</a></p>
  </div>
</template>
`,
  svelte: `<script lang="ts">
  let { name }: { name: string } = $props()
</script>

<div style="padding: 24px">
  <h1>Welcome, {name}</h1>
  <p><a href="/dashboard">Open your dashboard</a></p>
</div>
`,
  html: `export default function Welcome(props: { name: string }): string {
  return \`<div style="padding: 24px"><h1>Welcome, \${props.name}</h1><p><a href="/dashboard">Open your dashboard</a></p></div>\`
}
`,
  angular: `import { Component, input } from "@angular/core"

@Component({
  template: \`<div style="padding: 24px">
    <h1>Welcome, {{ name() }}</h1>
    <p><a href="/dashboard">Open your dashboard</a></p>
  </div>\`,
})
export default class Welcome {
  readonly name = input.required<string>()
}
`,
}

/** A template that renders `<p>` with the value of `expression`. */
function shows(library: Library, imports: string, expression: string): string {
  switch (library) {
    case "vue":
      return `<script setup lang="ts">\n${imports}\nconst value = ${expression}\n</script>\n\n<template>\n  <p>{{ value }}</p>\n</template>\n`
    case "svelte":
      return `<script lang="ts">\n  ${imports}\n  const value = ${expression}\n</script>\n\n<p>{value}</p>\n`
    case "angular":
      return `import { Component } from "@angular/core"\n${imports}\n\n@Component({ template: "<p>{{ value }}</p>" })\nexport default class Shown {\n  readonly value = ${expression}\n}\n`
    case "html":
      return `${imports}\n\nexport default (): string => \`<p>\${${expression}}</p>\`\n`
    default:
      return `${imports}\n\nexport default function Shown() {\n  const value = ${expression}\n  return <p>{value}</p>\n}\n`
  }
}

const routePath = (library: Library): string =>
  library === "angular"
    ? shows(library, `import { injectRoute } from "@hamur/adapter-angular"`, "injectRoute()().path")
    : shows(
        library,
        `import { useRoute } from "@hamur/adapter-${library}"`,
        library === "solid" ? "useRoute()().path" : "useRoute().path",
      )

const SERVER: Record<string, string> = {
  "server/index.ts": `export { inRequest, inTask } from "./mail.ts"\n`,
  "server/mail.ts": `import { defineHandler, getQuery, runTask } from "hamur/server"
import { send } from "./send.ts"

export const inRequest = defineHandler({
  route: "/mail/request",
  method: "GET",
  raw: true,
  handler: async (_, { event }) => new Response(await send(getQuery(event).template)),
})

export const inTask = defineHandler({
  route: "/mail/task",
  method: "GET",
  raw: true,
  handler: async (_, { event }) => new Response(await runTask("mail", { template: getQuery(event).template })),
})
`,
  "server/send.ts": `import { sendMail } from "@hamur/mail/server"

export const send = (template) =>
  sendMail({ to: "ada@x.dev", subject: "Welcome", template, props: { name: "Ada" } }).then(
    ({ id }) => id,
    (error) => error.message,
  )
`,
  "server/tasks/mail.ts": `import { defineTask } from "hamur/server"
import { send } from "../send.ts"

export default defineTask({ run: ({ template }) => send(template) })
`,
}

for (const library of LIBRARIES) {
  describe(`a mail template of ${library}`, () => {
    let app: Fixture

    beforeAll(async () => {
      const template = (name: string) => `app/mail/${name}${EXTENSIONS[library]}`
      app = await buildFixture(`layout-${library}`, {
        preset: "bun",
        config: {
          modules: [mail],
          site: { url: "https://acme.dev" },
          mail: { from: "Acme <hello@acme.dev>" },
        },
        prepare: async (root) => {
          const files = {
            ...SERVER,
            [template("Welcome")]: WELCOME[library],
            [template("Event")]: shows(library, `import { useEvent } from "hamur/server"`, "useEvent().request.url"),
            [template("Route")]: routePath(library),
          }
          for (const [file, text] of Object.entries(files)) {
            await mkdir(dirname(join(root, file)), { recursive: true })
            await writeFile(join(root, file), text)
          }
        },
      })
    }, TIMEOUT)

    afterAll(() => app?.close())

    /** The outbox record of the mail that `path` sent. */
    async function sent(path: string): Promise<{ html: string; text: string }> {
      const id = await (await app.fetch(path)).text()
      const dir = join(app.root, ".hamur/mail")
      const name = (await readdir(dir).catch(() => [])).find((file) => file.endsWith(`${id}.json`))
      if (!name) throw new Error(`no mail was written: ${id}`)
      return Bun.file(join(dir, name)).json()
    }

    for (const place of ["request", "task"]) {
      test(`sent in a ${place}, Welcome greets Ada with an absolute link and nothing for a client`, async () => {
        const { html, text } = await sent(`/mail/${place}?template=Welcome`)
        expect(html).toStartWith(
          '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"></head><body>',
        )
        expect(html).toEndWith("</body></html>")
        expect(html).toContain("Welcome, Ada")
        expect(html).toContain('href="https://acme.dev/dashboard"')
        expect(html).not.toMatch(/<script|<!--|\s(?:_hk|ngh|jsaction)\b/)
        expect(text).toBe("Welcome, Ada\nOpen your dashboard (https://acme.dev/dashboard)")
      })
    }

    test("useEvent() in a template sent in a task throws the task's message", async () => {
      expect(await (await app.fetch("/mail/task?template=Event")).text()).toBe(
        diagnostic("HAMUR_E2455", 'useEvent() was called in task "mail", which runs outside a request'),
      )
    })

    if (library === "html") {
      test("useRoute() throws: the html adapter renders a component outside its page tree", async () => {
        expect(await (await app.fetch("/mail/task?template=Route")).text()).toBe(
          diagnostic({ code: "HAMUR_E4501", message: "useRoute() must be used inside a Hamur app" }, {}),
        )
      })
    } else {
      test("useRoute() is the site's root", async () => {
        expect((await sent("/mail/task?template=Route")).text).toBe("/")
      })
    }
  })
}

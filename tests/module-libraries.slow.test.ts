import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, readFile, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { FIRST_PARTY_MODULES } from "../packages/hamur/src/cli/modules.ts"
import { buildFixture, type Fixture } from "./utils/app.ts"
import { cliEnv } from "./utils/cli-env.ts"
import { linkOnce } from "./utils/links.ts"
import { customerState, signedWebhook, stateChanged, WEBHOOK_SECRET } from "./utils/polar.ts"
import { devFixture, linkFixtureDeps } from "./utils/vite-compat.ts"

const LIBRARIES = ["angular", "qwik"] as const
type Library = (typeof LIBRARIES)[number]

const CLI = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")

const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="

const PAGES: Record<Library, [string, string]> = {
  angular: [
    "app/pages/index.ts",
    `import { Component } from "@angular/core"
import probe from "virtual:probe"

@Component({
  template: '<main><h1 class="sass-probe underline">{{ probe }}</h1><span class="i-brand-logo"></span></main>',
})
export default class Home {
  readonly probe = probe
}
`,
  ],
  qwik: [
    "app/pages/index.tsx",
    `import { component$ } from "@qwik.dev/core"
import probe from "virtual:probe"

export default component$(() => (
  <main>
    <h1 class="sass-probe underline">{probe}</h1>
    <span class="i-brand-logo" />
  </main>
))
`,
  ],
}

async function prepare(root: string, library: Library): Promise<void> {
  const config = join(root, "hamur.config.ts")
  const source = await readFile(config, "utf8")
  await writeFile(config, source.replace("  storage: {", `  framework: "${library}",\n  storage: {`))
  const styles = join(root, "app/plugins/styles.ts")
  await writeFile(styles, `import "../styles/tailwind.css"\n${await readFile(styles, "utf8")}`)
  const [page, code] = PAGES[library]
  const files: Record<string, string | Uint8Array> = {
    [page]: code,
    "app/styles/tailwind.css": '@import "tailwindcss";\n',
    "app/virtual.d.ts":
      'declare module "*.scss"\ndeclare module "virtual:probe" {\n  const probe: string\n  export default probe\n}\n',
    "public/dot.png": Uint8Array.fromBase64(PNG),
  }
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
  await linkFixtureDeps(root, "css-sass")
  await linkFixtureDeps(root, "tailwind")
  await linkOnce(join(import.meta.dir, "../node_modules/@types/bun"), join(root, "node_modules/@types/bun"))
  // Angular's compiler needs TypeScript 6, and linkPackages links it only for a config that names the framework.
  await linkOnce(
    join(import.meta.dir, library === "angular" ? "../packages/adapter-angular" : "..", "node_modules/typescript"),
    join(root, "node_modules/typescript"),
  )
}

const stylesheets = async (app: Fixture, html: string): Promise<string> => {
  const linked = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map(async ([, href]) =>
    (await app.fetch(href!)).text(),
  )
  const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(([, css]) => css!)
  return [...inline, ...(await Promise.all(linked))].join("\n")
}

process.env.HAMUR_KEY ??= Buffer.from(new Uint8Array(32).fill(9)).toString("base64url")
process.env.POLAR_ACCESS_TOKEN ??= "a-token-of-no-organization"
process.env.POLAR_WEBHOOK_SECRET ??= WEBHOOK_SECRET

for (const library of LIBRARIES) {
  test(`every module hamur module add takes in a ${library} app is in the app these tests build`, async () => {
    const source = await Bun.file(join(import.meta.dir, "fixtures/module-libraries/hamur.config.ts")).text()
    const listed = FIRST_PARTY_MODULES.filter((item) => item.libraries.includes(library))
    expect(listed.filter((item) => !source.includes(`from "${item.package}"`)).map((item) => item.name)).toEqual([])
  })

  describe(`the modules of a ${library} app`, () => {
    let app: Fixture
    let home: string
    let css: string
    beforeAll(async () => {
      app = await buildFixture("module-libraries", { serve: "bun", prepare: (root) => prepare(root, library) })
      home = await app.html("/")
      css = await stylesheets(app, home)
    }, 240_000)
    afterAll(() => app?.close())

    test("the app type-checks", () => {
      const run = Bun.spawnSync([process.execPath, CLI, "typecheck"], { cwd: app.root, env: cliEnv() })
      expect(run.exitCode, run.stdout.toString() + run.stderr.toString()).toBe(0)
    }, 120_000)

    test("vite-compat runs the plugin", () => {
      expect(home).toContain("from a Vite plugin")
    })

    test("css, tailwind, fonts and icon classes reach the page's stylesheets", () => {
      expect(css).toMatch(/\.sass-probe\s*\{\s*color:\s*(#639|#663399|rebeccapurple)/)
      expect(css).toMatch(/\.underline\s*\{/)
      expect(css).toMatch(/@font-face\s*\{\s*font-family:\s*"?Inter/)
      expect(css).toContain(".i-brand-logo")
    })

    test("pwa, scripts and seo write their tags", () => {
      expect(home).toContain('rel="manifest"')
      expect(home).toContain('data-hamur-script="/probe.js"')
      expect(home).toContain("application/ld+json")
    })

    test("seo serves robots.txt and the sitemap", async () => {
      expect(await (await app.fetch("/robots.txt")).text()).toContain("User-agent")
      expect(await (await app.fetch("/sitemap.xml")).text()).toContain("https://example.com/")
    })

    test("i18n prefixes the routes and reads the locale in a handler", async () => {
      expect(await app.html("/fr")).toMatch(/<html[^>]*\blang="fr"/)
      expect(await app.json("/api/locale")).toMatchObject({ locale: { code: "en" } })
    })

    test("auth refuses a request without a session", async () => {
      expect((await app.fetch("/api/session")).status).toBe(401)
    })

    test("blob, db, mail and notifications answer their handlers", async () => {
      expect(await app.json("/api/blob")).toEqual({ size: 6 })
      expect(await app.json("/api/db")).toEqual({ rows: [{ answer: 42 }] })
      expect(await app.json("/api/mail")).toEqual({ id: expect.any(String) })
      expect(await app.json("/api/notify")).toEqual({ notified: true })
    })

    test("image and icon serve their endpoints", async () => {
      const { url } = await app.json<{ url: string }>("/api/image")
      expect(url).toStartWith("/_hamur/image/")
      const image = await app.fetch(url)
      expect(image.status).toBe(200)
      expect(image.headers.get("content-type")).toStartWith("image/")
      expect((await app.fetch("/_hamur/icons/brand.json?icons=logo")).status).toBe(200)
    })

    test("polar stores a signed webhook and refuses another", async () => {
      const webhook = await signedWebhook(stateChanged(new Date(), customerState("u1", { benefits: ["handbook"] })))
      expect((await app.fetch("/_hamur/polar/webhook", webhook)).status).toBe(202)
      const forged = { ...webhook, headers: { ...(webhook.headers as Record<string, string>), "webhook-id": "msg_2" } }
      expect((await app.fetch("/_hamur/polar/webhook", forged)).status).toBe(403)
    })

    test("cms sends a visitor of its admin to the sign-in", async () => {
      const admin = await app.fetch("/admin", { redirect: "manual" })
      expect(admin.headers.get("location")).toBe("/admin/sign-in?redirect=%2Fadmin")
    })
  })

  test(`devtools serves its panel under hamur dev in a ${library} app`, async () => {
    const dev = await devFixture("module-libraries", "Local:", (root) => prepare(root, library))
    try {
      expect((await fetch(`${dev.base}/`)).status).toBe(200)
      const panel = await fetch(`${dev.base}/_hamur/devtools/`)
      expect(panel.status, dev.output()).toBe(200)
    } finally {
      await dev.stop()
    }
  }, 240_000)
}

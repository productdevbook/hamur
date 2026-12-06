import { afterAll, expect, test } from "bun:test"
import { realpathSync } from "node:fs"
import { join } from "node:path"
import { createApp, type FakeApp } from "../../../../tests/utils/app.ts"
import { track } from "../../../../tests/utils/processes.ts"

const TIMEOUT = 120_000
const apps: FakeApp[] = []
afterAll(async () => {
  for (const app of apps) await app.cleanup()
})

const PROBE = `import { useTestLoader } from ${JSON.stringify(join(import.meta.dir, "loader.ts"))};
import { renderPage } from ${JSON.stringify(join(import.meta.dir, "render.ts"))};
const loader = await useTestLoader();
const entry = await loader.load("#hamur/server-entry");
const page = await renderPage("/");
console.log(JSON.stringify({ renderPage: typeof entry.renderPage, status: page.status, html: page.html }));
`

async function probe(files: Record<string, string>): Promise<{ code: number; stdout: string; stderr: string }> {
  const app = await createApp({ ...files, "probe.ts": PROBE })
  apps.push(app)
  const root = realpathSync(app.root)
  const env: Record<string, string | undefined> = { ...process.env, HAMUR_TEST_ROOT: root }
  delete env.HAMUR_TEST_TARGET
  delete env.VITEST
  const child = track(Bun.spawn([process.execPath, "./probe.ts"], { cwd: root, env, stdout: "pipe", stderr: "pipe" }))
  const [stdout, stderr, code] = await Promise.all([
    new Response(child.stdout).text(),
    new Response(child.stderr).text(),
    child.exited,
  ])
  return { code, stdout, stderr }
}

const IMPORTS = JSON.stringify({ name: "fixture", type: "module", imports: { "#app/*": "./app/*" } })

test(
  "the plugin serves #hamur/server-entry to an import from src/test/ and a page's #app/ import",
  async () => {
    const result = await probe({
      "package.json": IMPORTS,
      "app/title.ts": `export const title = "from-imports";`,
      "app/pages/index.ts": `import { title } from "#app/title.ts";\nexport default () => "<h1>" + title + "</h1>";`,
    })
    expect(result).toMatchObject({ code: 0 })
    const line = result.stdout.trim().split("\n").at(-1) ?? ""
    const shown = JSON.parse(line) as { renderPage: string; status: number; html: string }
    expect(shown.renderPage).toBe("function")
    expect(shown.status).toBe(200)
    expect(shown.html).toContain("<h1>from-imports</h1>")
  },
  TIMEOUT,
)

test(
  "a virtual module that hamur build --debug left on disk is never loaded from there",
  async () => {
    const stale = `throw new Error("stale file");\n`
    const result = await probe({
      "app/pages/index.ts": `export default () => "<h1>fresh</h1>";`,
      ".hamur/virtual/server/server-entry.ts": stale,
      ".hamur/virtual/server/routes.ts": stale,
    })
    expect(result).toMatchObject({ code: 0 })
    const shown = JSON.parse(result.stdout.trim().split("\n").at(-1) ?? "") as { status: number; html: string }
    expect(shown.status).toBe(200)
    expect(shown.html).toContain("<h1>fresh</h1>")
  },
  TIMEOUT,
)

test(
  "bun test resolves a #app/ import through package.json imports with no Hamur plugin loaded",
  async () => {
    const app = await createApp({
      "package.json": IMPORTS,
      "app/utils/title.ts": `export const title = "plain";`,
      "plain.test.ts": `import { expect, test } from "bun:test";\nimport { title } from "#app/utils/title.ts";\ntest("plain", () => expect(title).toBe("plain"));\n`,
    })
    apps.push(app)
    const child = track(
      Bun.spawn([process.execPath, "test", "./plain.test.ts"], { cwd: app.root, stdout: "pipe", stderr: "pipe" }),
    )
    const [stderr, code] = await Promise.all([new Response(child.stderr).text(), child.exited])
    expect({ code, stderr }).toMatchObject({ code: 0 })
    expect(stderr).toContain("1 pass")
  },
  TIMEOUT,
)

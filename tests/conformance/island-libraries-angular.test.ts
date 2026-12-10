import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, readdir, readFile, rm, symlink } from "node:fs/promises"
import { join } from "node:path"
import { angularWorkspace, workspaceOf } from "../utils/angular-workspace.ts"
import { buildFixture, type Fixture } from "../utils/app.ts"

/** Each example of the layer, with a text of its server render. */
const EXAMPLES = [
  ["DialogDetachedTriggersControlled", "Open programmatically"],
  ["DialogDetachedTriggersSimple", "View notifications"],
  ["Slider", "Price range"],
  ["SliderRangeSlider", 'aria-label="Maximum value"'],
  ["Tabs", "Workspace stats and activity."],
  ["TabsAnimatedPanels", "Milestones and deadlines."],
] as const

describe("island libraries · Angular islands of a layer beside the app, on an Angular package in source", () => {
  let app: Fixture

  beforeAll(async () => {
    app = await buildFixture("islands-angular-layer", { prepare: angularWorkspace })
  }, 240_000)
  afterAll(async () => {
    const root = app?.root
    await app?.close()
    if (root) await rm(workspaceOf(root), { recursive: true, force: true })
  })

  test("the layer's own island renders on the server", async () => {
    const html = await app.html("/")
    expect(html).toMatch(/<button[^>]*id="layer-counter"[^>]*>Layer 4<\/button>/)
  })

  test.each(EXAMPLES)("%s, on the package's directives, renders on the server", async (name, text) => {
    const response = await app.fetch(`/examples/${name}`, { headers: { accept: "text/html" } })
    const html = await response.text()
    expect(response.status, html).toBe(200)
    expect(html).toContain(text)
  })

  test("the client code of the layer's islands and of the package's directives is compiled ahead of time", async () => {
    const dir = join(app.root, ".output/public")
    const files = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".js"))
    const code = (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n")
    expect(code).toContain('["","hamurDialogTrigger",""]')
    expect(code).not.toContain("[hamurDialogTrigger]")
    expect(code).not.toContain('(click)="count.set(count() + 1)"')
  })

  test("the angular island project that hamur typecheck checks holds the layer's islands and the package in source", async () => {
    await mkdir(join(app.root, "node_modules/@types"), { recursive: true })
    await symlink(join(import.meta.dir, "../../node_modules/@types/bun"), join(app.root, "node_modules/@types/bun"))
    const ngc = join(app.root, "node_modules/@angular/compiler-cli/bundles/src/bin/ngc.js")
    const proc = Bun.spawn([process.execPath, ngc, "-p", ".hamur/tsconfig.islands-angular.json", "--pretty", "false"], {
      cwd: app.root,
      stdout: "pipe",
      stderr: "pipe",
    })
    const [stdout, stderr, code] = await Promise.all([
      new Response(proc.stdout).text(),
      new Response(proc.stderr).text(),
      proc.exited,
    ])
    const output = stdout + stderr
    expect(output).not.toContain("NG3004")
    expect(code, output).toBe(0)
  }, 240_000)
})

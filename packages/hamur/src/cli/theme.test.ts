import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import pkg from "../../package.json" with { type: "json" }
import { run } from "./index.ts"
import { parseTheme } from "./theme.ts"

const CODE = "a00030002000"
const APP = {
  files: {
    "app/app.tsx": 'import "./styles/app.css"\n',
    "app/styles/app.css": '@import "tailwindcss";\n:root { --primary: red; }\n',
    "components.json": "{}\n",
  },
  dependencies: { "@hamur/ui-react": "^0.6.0" },
  devDependencies: { tailwindcss: "^4.3.5" },
}

describe("parseTheme", () => {
  test("a code is hamur.dev's, with or without a brand color, and an address gives its own origin and `c`", () => {
    expect(parseTheme(CODE)).toEqual({ origin: "https://hamur.dev", code: CODE })
    expect(parseTheme(CODE + "-2f6f4f").code).toBe(CODE + "-2f6f4f")
    expect(parseTheme("http://localhost:5210/ui/create/?c=" + CODE)).toEqual({
      origin: "http://localhost:5210",
      code: CODE,
    })
  })

  test.each(["", "a123", "../../x", CODE + "/../x", "https://hamur.dev/ui/create", "https://"])(
    "%p is refused",
    (text) => {
      expect(() => parseTheme(text)).toThrow(JSON.stringify(text) + " is not a theme")
    },
  )
})

describe("hamur init --theme", () => {
  let parent: string
  let body: unknown
  let paths: string[]
  let server: ReturnType<typeof Bun.serve>

  beforeAll(async () => {
    parent = await mkdtemp(join(tmpdir(), "hamur-theme-"))
    server = Bun.serve({
      port: 0,
      fetch(request) {
        paths.push(new URL(request.url).pathname)
        return body === undefined ? new Response("no", { status: 404 }) : Response.json(body)
      },
    })
  })
  afterAll(async () => {
    await server.stop(true)
    await rm(parent, { recursive: true, force: true })
  })

  async function init(name: string, answer: unknown, ...args: string[]) {
    body = answer
    paths = []
    const err: string[] = []
    const dir = join(parent, name)
    const theme = new URL("/ui/create?c=" + CODE, server.url).href
    const code = await run(["init", dir, "--theme", theme, ...args], { out: () => {}, err: (line) => err.push(line) })
    return { code, err: err.join("\n"), dir, written: await readdir(dir).catch(() => undefined) }
  }

  test("writes the theme's files, its packages and the Tailwind module beside the modules asked for", async () => {
    const { code, err, dir } = await init("themed", APP, "--framework", "react", "--modules", "seo")
    expect([code, err]).toEqual([0, ""])
    expect(paths).toEqual(["/r/react/app/" + CODE + ".json"])
    for (const [path, text] of Object.entries(APP.files)) expect(await readFile(join(dir, path), "utf8")).toBe(text)
    const manifest = JSON.parse(await readFile(join(dir, "package.json"), "utf8"))
    expect(manifest.dependencies).toMatchObject({
      "@hamur/ui-react": "^0.6.0",
      "@hamur/tailwind": pkg.hamur.templateVersions["@hamur/tailwind"],
    })
    expect(manifest.devDependencies.tailwindcss).toBe("^4.3.5")
    expect(await readFile(join(dir, "hamur.config.ts"), "utf8")).toContain("use: [devtools(), tailwind(), seo()]")
  })

  test.each([
    { name: "a library without styled components", args: ["--framework", "html"], got: "basic, html" },
    { name: "another starter", args: ["--framework", "react", "--template", "blog"], got: "blog, react" },
  ])("refuses $name before any request", async ({ name, args, got }) => {
    const result = await init(name.replaceAll(" ", "-"), APP, ...args)
    expect(result.code).toBe(2)
    expect(result.err).toContain(
      "--theme needs the basic starter and one of react, vue, svelte, solid, angular (got " + got + ")",
    )
    expect([paths, result.written]).toEqual([[], undefined])
  })

  test.each([
    { name: "a 404", answer: undefined, detail: "404 Not Found" },
    { name: "another JSON", answer: { files: [] }, detail: "the answer is not a theme" },
  ])("$name writes nothing", async ({ name, answer, detail }) => {
    const result = await init(name.replaceAll(" ", "-"), answer, "--framework", "react")
    expect(result.code).toBe(1)
    expect(result.err).toContain(detail)
    expect(result.written).toBeUndefined()
  })

  test("an answer over 1 MB of bytes is refused, however few characters it has", async () => {
    const large = { ...APP, files: { "large.txt": "é".repeat(600_000) } }
    const result = await init("large", large, "--framework", "react")
    expect(result.code).toBe(1)
    expect(result.err).toContain("the answer is larger than 1 MB")
    expect(result.written).toBeUndefined()
  })

  test("a path outside the app is refused", async () => {
    const outside = { ...APP, files: { "../outside.txt": "x" } }
    const result = await init("escaping", outside, "--framework", "react")
    expect(result.code).toBe(1)
    expect(await readdir(parent)).not.toContain("outside.txt")
  })
})

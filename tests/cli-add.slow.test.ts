import { afterAll, beforeAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { linkPackages } from "./utils/app.ts"
import type { DiagnosticCode } from "../packages/hamur/src/shared/diagnostics/index.ts"
import { failureText } from "../packages/hamur/src/cli/output.ts"

const bin = join(import.meta.dir, "../packages/hamur/bin/hamur.ts")
const libraries = ["react", "vue", "preact", "svelte", "solid", "html", "angular", "qwik"]
const extensions: Record<string, string> = {
  react: "tsx",
  preact: "tsx",
  solid: "tsx",
  vue: "vue",
  svelte: "svelte",
  html: "ts",
  angular: "ts",
  qwik: "tsx",
}
let parent: string

async function hamur(cwd: string, ...args: string[]) {
  const proc = Bun.spawn([process.execPath, bin, ...args], {
    cwd,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  return { stdout, stderr, code }
}

async function starter(library: string, name = `${library}-app`): Promise<string> {
  const dir = join(parent, name)
  const init = await hamur(parent, "init", dir, "--framework", library)
  expect(init.code, init.stdout + init.stderr).toBe(0)
  await linkPackages(dir)
  return dir
}

const read = (dir: string, path: string) => readFile(join(dir, path), "utf8")
const exists = (dir: string, path: string) => Bun.file(join(dir, path)).exists()

beforeAll(async () => {
  parent = await mkdtemp(join(tmpdir(), "hamur-add-"))
})
afterAll(() => rm(parent, { recursive: true, force: true }))

describe("hamur add in a hamur init app", () => {
  for (const library of libraries) {
    test(`${library}: page --read, handler, layer and module are written and the app builds`, async () => {
      const dir = await starter(library)
      const ext = extensions[library]!

      const page = await hamur(dir, "add", "page", "users/[slug]", "--read", "getPost")
      expect(page.stderr).toBe("")
      expect(page.code).toBe(0)
      expect(page.stdout).toBe(`Wrote app/pages/users/[slug].${ext}\n`)
      const source = await read(dir, `app/pages/users/[slug].${ext}`)
      expect(source).toContain('import { getPost } from "#server"\n')
      expect(source).toContain('export const reads = { post: read(getPost, { slug: param("slug") }) }\n')
      expect(source).toContain(library === "angular" ? "injectData(reads)" : "useData(reads)")
      if (library === "vue") expect(source).toStartWith('<script lang="ts">\n')
      if (library === "svelte") expect(source).toStartWith('<script module lang="ts">\n')

      const handler = await hamur(dir, "add", "handler", "todos", "--route", "/api/todos", "--method", "post")
      expect(handler.stderr).toBe("")
      expect(handler.code).toBe(0)
      expect(handler.stdout).toBe("Wrote server/todos.ts\nUpdated server/index.ts\n")
      expect(await read(dir, "server/todos.ts")).toContain('route: "/api/todos"')
      expect(await read(dir, "server/todos.ts")).toContain('method: "POST"')
      expect(await read(dir, "server/index.ts")).toBe(
        'export { hello } from "./hello.ts"\nexport { getPost } from "./post.ts"\nexport * from "./todos.ts"\n',
      )

      expect((await hamur(dir, "add", "layer", "shared")).stdout).toBe(
        "Wrote layers/shared/hamur.config.ts\nUpdated hamur.config.ts\n",
      )
      expect((await hamur(dir, "add", "module", "audit")).stdout).toBe(
        "Wrote modules/audit.ts\nUpdated hamur.config.ts\n",
      )
      const config = await read(dir, "hamur.config.ts")
      expect(config).toContain('import shared from "./layers/shared/hamur.config.ts"\n')
      expect(config).toContain('import audit from "./modules/audit.ts"\n')
      expect(config).toContain("use: [devtools(), shared(), audit()]")

      const build = await hamur(dir, "build")
      expect(build.code, build.stdout + build.stderr).toBe(0)
      expect(build.stdout).toMatch(/\/users\/:slug/)
      expect(build.stdout).toMatch(/POST\s+\/api\/todos/)

      const built = (await import(join(dir, ".output/server/index.mjs"))) as {
        default: { fetch(request: Request): Promise<Response> }
      }
      const shown = await built.default.fetch(new Request("http://localhost/users/ada"))
      expect(shown.status).toBe(200)
      expect(await shown.text()).toContain("Post ada")
    }, 120_000)
  }

  test("every template writes its file in the form of the library", async () => {
    const react = await starter("react", "templates-react")
    for (const args of [
      ["layout", "wide"],
      ["middleware", "auth"],
      ["plugin", "clock"],
      ["component", "ui/card"],
      ["error"],
    ]) {
      const result = await hamur(react, "add", ...args)
      expect(result.code, result.stderr).toBe(0)
    }
    expect(await read(react, "app/layouts/wide.tsx")).toContain("WideLayout")
    expect(await read(react, "app/middleware/auth.ts")).toContain("defineRouteMiddleware")
    expect(await read(react, "app/plugins/clock.ts")).toContain("definePlugin({")
    expect(await read(react, "app/components/ui/card.tsx")).toContain("function Card()")
    expect(await read(react, "app/error.tsx")).toContain("useError")

    const vue = await starter("vue", "templates-vue")
    expect((await hamur(vue, "add", "error")).stdout).toBe("Wrote app/error.vue\n")
    expect((await hamur(vue, "add", "layout", "wide")).stdout).toBe("Wrote app/layouts/wide.vue\n")
    expect((await hamur(vue, "add", "middleware", "admin-only")).stdout).toBe(
      'Wrote app/middleware/admin-only.ts\nImport it where it runs, for every route in app/pages/_meta.ts: import type { PageMeta } from "hamur/app"; import adminOnly from "../middleware/admin-only.ts"; export const meta = { middleware: [adminOnly] } satisfies PageMeta\n',
    )
    const page = await hamur(vue, "add", "page", "about-us")
    expect(page.stdout).toBe("Wrote app/pages/about-us.vue\n")
    expect(await read(vue, "app/pages/about-us.vue")).toContain('useHead({ title: "About us" })')

    const angular = await starter("angular", "templates-angular")
    expect((await hamur(angular, "add", "error")).stdout).toBe("Wrote app/error.ts\n")
    expect((await hamur(angular, "add", "layout", "wide")).stdout).toBe("Wrote app/layouts/wide.ts\n")
    expect((await hamur(angular, "add", "component", "ui/card")).stdout).toBe("Wrote app/components/ui/card.ts\n")
    expect(await read(angular, "app/layouts/wide.ts")).toContain("export default class WideLayout {}")
    expect(await read(angular, "app/components/ui/card.ts")).toContain("export default class Card {}")
    expect(await read(angular, "app/error.ts")).toContain("input.required<ErrorPageProps>()")
    await hamur(angular, "add", "page", "component")
    expect(await read(angular, "app/pages/component.ts")).toContain("export default class ComponentPage {")
    await hamur(angular, "add", "component", "component")
    expect(await read(angular, "app/components/component.ts")).toContain("export default class ComponentComponent {}")

    const html = await starter("html", "templates-html")
    expect((await hamur(html, "add", "page", "faq")).stdout).toBe("Wrote app/pages/faq.ts\n")
  }, 60_000)

  test("page --read writes the input the path gives and prints what is left to write", async () => {
    const dir = await starter("react", "read-app")
    await writeFile(
      join(dir, "server/index.ts"),
      'export { hello } from "./hello.ts"\nexport { getPost } from "./post.ts"\nexport { byNumber, getUser, search, total } from "./more.ts"\n',
    )
    await writeFile(
      join(dir, "server/more.ts"),
      'import { defineHandler, std } from "hamur/server"\nimport { shape } from "./shape.ts"\n\nexport const getUser = defineHandler({\n  method: "GET",\n  input: std.object({ id: std.integer({ coerce: true }), tab: std.optional(std.string()) }),\n  handler: ({ id }) => id,\n})\n\nexport const byNumber = defineHandler({ method: "GET", handler: ({ id }: { id: number }) => id })\n\nexport const search = defineHandler({ method: "GET", input: shape, handler: () => [] })\n\nexport const total = defineHandler({ method: "GET", handler: () => 1 })\n',
    )
    await writeFile(
      join(dir, "server/shape.ts"),
      'import { std } from "hamur/server"\n\nexport const shape = std.object({})\n',
    )
    const cases: Array<[name: string, handler: string, line: string, hint: string]> = [
      ["users/[id]", "getUser", 'export const reads = { user: read(getUser, { id: param("id") }) }', ""],
      [
        "numbers/[id]",
        "byNumber",
        "export const reads = { byNumber: read(byNumber) }",
        'byNumber takes id, but not as the string param("id") gives; add it to the input of read(byNumber, …) of app/pages/numbers/[id].tsx\n',
      ],
      [
        "maybe/[[slug]]",
        "getPost",
        "export const reads = { post: read(getPost) }",
        "getPost takes slug, which the path of app/pages/maybe/[[slug]].tsx may leave out; add it to the input of read(getPost, …) of app/pages/maybe/[[slug]].tsx\n",
      ],
      ["total/[id]", "total", "export const reads = { total: read(total) }", ""],
      [
        "posts",
        "getPost",
        "export const reads = { post: read(getPost) }",
        "getPost takes slug, which the path of app/pages/posts.tsx does not give; add it to the input of read(getPost, …) there\n",
      ],
      [
        "search",
        "search",
        "export const reads = { search: read(search) }",
        "server/more.ts does not say plainly what search takes; write its input in read(search, …) of app/pages/search.tsx if it takes one\n",
      ],
    ]
    for (const [name, handler, line, hint] of cases) {
      const result = await hamur(dir, "add", "page", name, "--read", handler)
      expect(result.stderr).toBe("")
      expect(result.stdout).toBe(`Wrote app/pages/${name}.tsx\n${hint}`)
      expect(await read(dir, `app/pages/${name}.tsx`)).toContain(`${line}\n`)
    }
  })

  test("tool needs experimental.webmcp", async () => {
    const dir = await starter("react", "tool-app")
    const refused = await hamur(dir, "add", "tool", "search")
    expect(refused.code).toBe(2)
    expect(refused.stderr).toBe(
      `${failureText("HAMUR_E0178", 'Unknown template "tool"; set experimental.webmcp to add tools')}\n`,
    )
    const config = await read(dir, "hamur.config.ts")
    await writeFile(
      join(dir, "hamur.config.ts"),
      config.replace("defineConfig(() => ({", "defineConfig(() => ({ experimental: { webmcp: true },"),
    )
    const written = await hamur(dir, "add", "tool", "search")
    expect(written.stdout).toBe("Wrote app/tools/search.ts\n")
    expect(await read(dir, "app/tools/search.ts")).toContain("defineTool")
  })

  test("an existing file is refused without --force and nothing is written", async () => {
    const dir = await starter("vue", "exists-app")
    await hamur(dir, "add", "page", "users/[id]")
    const before = await read(dir, "app/pages/users/[id].vue")
    const refused = await hamur(dir, "add", "page", "users/[id]", "--read", "hello")
    expect(refused.code).toBe(1)
    expect(refused.stderr).toBe(
      `${failureText("HAMUR_E0182", "app/pages/users/[id].vue exists; pass --force to replace it")}\n`,
    )
    expect(await read(dir, "app/pages/users/[id].vue")).toBe(before)

    const forced = await hamur(dir, "add", "page", "users/[id]", "--read", "hello", "--force")
    expect(forced.code).toBe(0)
    expect(await read(dir, "app/pages/users/[id].vue")).toContain("useData")
  })

  test("a second handler of one name fails; --force keeps the door line once", async () => {
    const dir = await starter("html", "twice-app")
    await hamur(dir, "add", "handler", "todos/list-all")
    expect(await read(dir, "server/index.ts")).toBe(
      'export { hello } from "./hello.ts"\nexport { getPost } from "./post.ts"\nexport * from "./todos/list-all.ts"\n',
    )
    const again = await hamur(dir, "add", "handler", "todos/list-all")
    expect(again.code).toBe(1)
    expect(again.stderr).toBe(
      `${failureText("HAMUR_E0182", "server/todos/list-all.ts exists; pass --force to replace it")}\n`,
    )
    const forced = await hamur(dir, "add", "handler", "todos/list-all", "--force")
    expect(forced.code).toBe(0)
    expect(forced.stdout).toBe("Wrote server/todos/list-all.ts\n")
    expect(await read(dir, "server/index.ts")).toBe(
      'export { hello } from "./hello.ts"\nexport { getPost } from "./post.ts"\nexport * from "./todos/list-all.ts"\n',
    )

    await Bun.write(join(dir, "server/index.ts"), 'export { listAll } from "./other.ts";\n')
    await rm(join(dir, "server/todos"), { recursive: true })
    const taken = await hamur(dir, "add", "handler", "todos/list-all")
    expect(taken.stderr).toBe(`${failureText("HAMUR_E0183", 'server/index.ts already exports "listAll"')}\n`)
  })

  test("handlers added in any order give one door; a star line already exporting the name is refused", async () => {
    const results: string[] = []
    for (const [index, order] of [
      ["b", "a", "c"],
      ["c", "b", "a"],
    ].entries()) {
      const dir = await starter("html", `order-app-${index}`)
      for (const name of order)
        expect((await hamur(dir, "add", "handler", name)).stdout).toBe(
          `Wrote server/${name}.ts\nUpdated server/index.ts\n`,
        )
      results.push(await read(dir, "server/index.ts"))
    }
    expect(results[0]).toBe(
      'export { hello } from "./hello.ts"\nexport { getPost } from "./post.ts"\nexport * from "./a.ts"\nexport * from "./b.ts"\nexport * from "./c.ts"\n',
    )
    expect(results[1]).toBe(results[0]!)

    const dir = await starter("html", "star-app")
    await hamur(dir, "add", "handler", "group/todos")
    const taken = await hamur(dir, "add", "handler", "todos")
    expect(taken.code).toBe(1)
    expect(taken.stderr).toBe(`${failureText("HAMUR_E0183", 'server/index.ts already exports "todos"')}\n`)

    await Bun.write(join(dir, "server/index.ts"), "// no exports yet\n")
    expect((await hamur(dir, "add", "handler", "ping")).code).toBe(0)
    expect(await read(dir, "server/index.ts")).toBe('// no exports yet\nexport * from "./ping.ts"\n')
  })

  test("a handler makes server/index.ts when it is missing", async () => {
    const dir = await starter("html", "door-app")
    await rm(join(dir, "server/index.ts"))
    expect((await hamur(dir, "add", "handler", "ping")).code).toBe(0)
    expect(await read(dir, "server/index.ts")).toBe('export * from "./ping.ts"\n')
  })

  test("the messages of the unknown template, a module name, flags and names", async () => {
    const dir = await starter("html", "errors-app")
    expect((await hamur(dir, "add", "handler", "save", "--method", "post")).code).toBe(0)
    const cases: Array<[string[], DiagnosticCode, string]> = [
      [
        ["api", "x"],
        "HAMUR_E0178",
        'Unknown template "api"; use one of: page, layout, middleware, plugin, component, error, handler, layer, module, tool',
      ],
      [["i18n"], "HAMUR_E0178", 'Unknown template "i18n"; to add a module run hamur module add i18n'],
      [
        ["app-config"],
        "HAMUR_E0178",
        'Unknown template "app-config"; use one of: page, layout, middleware, plugin, component, error, handler, layer, module, tool',
      ],
      [["page"], "HAMUR_E0179", "hamur add page needs a name"],
      [
        ["handler", "todos", "--method", "put"],
        "HAMUR_E0177",
        "--method put needs --route: only GET and POST handlers have no public route",
      ],
      [
        ["handler", "todos", "--route", "todos"],
        "HAMUR_E0175",
        '--route must be a path starting with "/" (got "todos")',
      ],
      [
        ["handler", "todos", "--method", "fetch", "--route", "/x"],
        "HAMUR_E0176",
        '--method must be one of get, post, put, patch, delete, query (got "fetch")',
      ],
      [["page", "x", "--route", "/x"], "HAMUR_E0173", "--route is for the handler template"],
      [["page", "x", "--method", "get"], "HAMUR_E0173", "--method is for the handler template"],
      [["layout", "x", "--read", "hello"], "HAMUR_E0174", "--read is for the page template"],
      [
        ["page", "x", "--read", "getPots"],
        "HAMUR_E0286",
        "--read getPots: server/index.ts does not export it; did you mean getPost?",
      ],
      [["page", "x", "--read", "listUsers"], "HAMUR_E0286", "--read listUsers: server/index.ts does not export it"],
      [
        ["page", "x", "--read", "save"],
        "HAMUR_E0286",
        "--read save: it is a POST handler, and a page reads GET handlers only; its method is part of its address, so change it by hand",
      ],
      [
        ["page", "../x"],
        "HAMUR_E0172",
        'Invalid name "../x"; use letters, digits and _ - . [ ] ( ) @ separated by "/"',
      ],
      [["page", "a b"], "HAMUR_E0172", 'Invalid name "a b"; use letters, digits and _ - . [ ] ( ) @ separated by "/"'],
      [
        ["handler", "index", "--force"],
        "HAMUR_E0172",
        'Invalid name "index"; it is the file that exports the handlers',
      ],
      [
        ["handler", "define-handler"],
        "HAMUR_E0172",
        'Invalid name "define-handler"; the file imports defineHandler, so the handler cannot take that name',
      ],
      ...["private", "eval"].map((name): [string[], DiagnosticCode, string] => [
        ["handler", name],
        "HAMUR_E0172",
        `Invalid name "${name}"; the last segment must make an export name that starts with a letter and is not a reserved word`,
      ]),
    ]
    for (const [args, code, message] of cases) {
      const result = await hamur(dir, "add", ...args)
      expect(result.code, args.join(" ")).toBe(2)
      expect(result.stderr, args.join(" ")).toBe(`${failureText(code, message)}\n`)
    }
    expect(await exists(dir, "app/pages/x.ts")).toBe(false)
    expect(await exists(dir, "server/todos.ts")).toBe(false)
  })

  test("a symbolic link on the way is refused", async () => {
    const dir = await starter("html", "link-app")
    const outside = join(parent, "outside")
    await mkdir(outside)
    await symlink(outside, join(dir, "app/pages/linked"))
    const result = await hamur(dir, "add", "page", "linked/x")
    expect(result.code).toBe(1)
    expect(result.stderr).toBe(
      `${failureText("HAMUR_E0159", "app/pages/linked is a symbolic link; hamur add does not write through links")}\n`,
    )
    expect(await Bun.file(join(outside, "x.ts")).exists()).toBe(false)
  })

  test("a config that is not an object literal is refused and nothing is written", async () => {
    const dir = await starter("html", "odd-config-app")
    await Bun.write(
      join(dir, "hamur.config.ts"),
      'import { defineConfig } from "hamur";\n\nconst config = defineConfig(() => ({ framework: "html" }));\n\nexport default config;\n',
    )
    const result = await hamur(dir, "add", "module", "audit")
    expect(result.code).toBe(1)
    expect(result.stderr).toContain(
      'add audit() (import audit from "./modules/audit.ts") to use in hamur.config.ts yourself',
    )
    expect(await exists(dir, "modules/audit.ts")).toBe(false)
  })

  test("[root] is the last argument", async () => {
    const dir = await starter("html", "root-app")
    const result = await hamur(parent, "add", "page", "faq", dir)
    expect(result.stdout).toBe("Wrote app/pages/faq.ts\n")
    const error = await hamur(parent, "add", "error", dir)
    expect(error.stdout).toBe("Wrote app/error.ts\n")
  })
})

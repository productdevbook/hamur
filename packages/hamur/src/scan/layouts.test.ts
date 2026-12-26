import { afterEach, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { scanAppRoot, scanLayouts, unknownLayouts, unusedLayouts } from "./layouts.ts"
import { ScanError } from "./pages.ts"

const dirs: string[] = []
afterEach(async () => {
  await Promise.all(dirs.splice(0).map((dir) => rm(dir, { recursive: true, force: true })))
})

async function dir(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(await realpath(tmpdir()), "hamur-layouts-"))
  dirs.push(root)
  for (const [file, content] of Object.entries(files)) {
    await mkdir(join(root, file, ".."), { recursive: true })
    await writeFile(join(root, file), content)
  }
  return root
}

test("each layout file is named by its base name, ignored files skipped", async () => {
  const root = await dir({
    "default.tsx": "",
    "admin.jsx": "",
    "_draft.tsx": "",
    ".hidden.tsx": "",
    "a.test.tsx": "",
    "notes.md": "",
    "nested/inner.tsx": "",
  })
  expect(await scanLayouts({ layoutsDir: root, extensions: [".tsx", ".jsx"] })).toEqual([
    { name: "admin", file: join(root, "admin.jsx") },
    { name: "default", file: join(root, "default.tsx") },
  ])
})

test("the app root is app/app.<ext>, the first adapter extension winning", async () => {
  const root = await dir({ "app.jsx": "", "app.tsx": "", "app.config.ts": "" })
  expect(await scanAppRoot({ srcDir: root, extensions: [".tsx", ".jsx"] })).toBe(join(root, "app.tsx"))
  expect(await scanAppRoot({ srcDir: root, extensions: [".vue"] })).toBeUndefined()
})

test("a missing layouts directory has no layouts", async () => {
  expect(await scanLayouts({ layoutsDir: "/nonexistent/layouts", extensions: [".tsx"] })).toEqual([])
})

test("two files with one layout name are an error naming both", async () => {
  const root = await dir({ "default.tsx": "", "default.jsx": "" })
  const scan = scanLayouts({ layoutsDir: root, extensions: [".tsx", ".jsx"] })
  await expect(scan).rejects.toThrow(ScanError)
  await expect(scan).rejects.toThrow(
    `Two layouts named "default": ${join(root, "default.jsx")} and ${join(root, "default.tsx")}`,
  )
})

test("unknownLayouts names each page whose meta.layout has no layout file", async () => {
  const root = await dir({
    "app/pages/a.tsx": `export const meta = { layout: "admin" };`,
    "app/pages/b.tsx": `export const meta = { layout: 'gone' };`,
    "app/pages/c.tsx": `const view = { layout: "grid" };\nexport const meta = { layout: false };`,
  })
  const route = (name: string) => ({ name, path: `/${name}`, file: join(root, `app/pages/${name}.tsx`), children: [] })
  const routes = [{ ...route("a"), children: [route("b")] }, route("c")]
  expect(await unknownLayouts(routes, [{ name: "admin", file: "x" }], root)).toEqual([
    'Page app/pages/b.tsx uses layout "gone", which is not in app/layouts',
  ])
})

test("unused layouts include edits to shared pages, folder configs and their imports on the next scan", async () => {
  const root = await dir({
    "page.md": '---\nlayout: article\n---\nExample: layout: "unused"',
    "folder.ts": 'import guard from "./guard.ts"; export const meta = { layout: { name: "folder" } }',
    "guard.ts": 'setPageLayout("guard")',
    "child.ts": 'export const meta = { layout: "child" }',
    "slot.ts": 'export const meta = { layout: "slot" }',
    "intercept.ts": 'page.layout = "modal"',
    "middleware.ts": 'setPageLayout("auth")',
  })
  const route = (name: string) => ({ name, path: "/" + name, file: join(root, name), children: [] })
  const page = {
    ...route("page.md"),
    folderConfig: [join(root, "folder.ts")],
    children: [route("child.ts")],
    slots: { side: { routes: [route("slot.ts")], intercepts: [route("intercept.ts")] } },
  }
  const layouts = ["default", "rule", "article", "folder", "guard", "child", "slot", "modal", "auth", "unused"].map(
    (name) => ({ name, file: join(root, name + ".tsx") }),
  )
  const scan = () =>
    unusedLayouts([page, { ...page, path: "/fr" }], layouts, root, ["rule"], [join(root, "middleware.ts")])
  expect(await scan()).toEqual(["unused.tsx is never used"])
  await writeFile(page.file, "---\nlayout: unused\n---\n")
  await writeFile(join(root, "folder.ts"), 'import guard from "./guard.ts"')
  await writeFile(join(root, "guard.ts"), "")
  expect(await scan()).toEqual(["article.tsx is never used", "folder.tsx is never used", "guard.tsx is never used"])
})

test("a layout named by the object form is used, whatever its keys come first, in a page and in frontmatter", async () => {
  const root = await dir({
    "a.tsx": `const title = "a";\nexport const meta = { layout: { props: { title }, name: "boxed" } };`,
    "b.md": "---\nlayout:\n  props:\n    wide: true\n  name: article\n---\n# B\n",
  })
  const routes = ["a.tsx", "b.md"].map((name) => ({ name, path: "/" + name, file: join(root, name), children: [] }))
  const layouts = ["boxed", "article"].map((name) => ({ name, file: join(root, name + ".tsx") }))
  expect(await unusedLayouts(routes, layouts, root, [], [])).toEqual([])
})

test("unused layouts report invalid Markdown in route order", async () => {
  const invalid = "---\nmeta: false\n---\n"
  const root = await dir({ "z.md": invalid, "a.md": invalid })
  const routes = ["z.md", "a.md"].map((name) => ({ name, path: "/" + name, file: join(root, name), children: [] }))
  await expect(unusedLayouts(routes, [], root, [], [])).rejects.toMatchObject({ code: "HAMUR_E1114", at: "z.md" })
})

test("x.server.ts, x.client.ts, x.shared.ts and x.load.ts in app/layouts fail with what replaces each", async () => {
  const scan = async (file: string) => {
    const root = await dir({ "app/layouts/dash.tsx": "", [`app/layouts/${file}`]: "export const load = () => 1;" })
    return scanLayouts({ layoutsDir: join(root, "app/layouts"), extensions: [".tsx"], rootDir: root })
  }
  await expect(scan("dash.server.ts")).rejects.toThrow(
    "app/layouts/dash.server.ts: HAMUR_E1067 app/ holds no server code; put it in a handler in server/ and name it in the layout's reads",
  )
  await expect(scan("dash.client.ts")).rejects.toThrow(
    "app/layouts/dash.client.ts: HAMUR_E1068 a page has no client file; read browser-only data with useAsyncData(key, handler, { server: false })",
  )
  await expect(scan("dash.shared.ts")).rejects.toThrow(
    "app/layouts/dash.shared.ts: HAMUR_E1069 a page has no .shared file; put the code in a file of app/lib/ and import it",
  )
  for (const suffix of ["ts", "mts", "js", "mjs", "tsx", "jsx"])
    await expect(scan(`dash.load.${suffix}`)).rejects.toThrow(
      `app/layouts/dash.load.${suffix}: HAMUR_E1507 load files are gone; the layout names its data in export const reads. ${suffix.endsWith("x") ? "Write them by hand and delete the file" : "Run: hamur upgrade --fix"}`,
    )
})

test("a layout exporting load or action fails and names what replaces it", async () => {
  const scan = async (name: string) => {
    const root = await dir({ "app/layouts/dash.tsx": `export const ${name} = () => 1;\nexport default () => null;` })
    return scanLayouts({ layoutsDir: join(root, "app/layouts"), extensions: [".tsx"], rootDir: root })
  }
  await expect(scan("load")).rejects.toThrow(
    "app/layouts/dash.tsx exports load, which never runs and reaches the browser: name what it calls in export const reads = { … }",
  )
  await expect(scan("head")).rejects.toThrow(
    "app/layouts/dash.tsx exports head, which never runs and reaches the browser: call useHead in the component",
  )
  await expect(scan("action")).rejects.toThrow(
    "app/layouts/dash.tsx exports action, which never runs and reaches the browser: a form calls a handler: Form action={fn}",
  )
})

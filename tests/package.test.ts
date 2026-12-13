import { afterAll, expect, test } from "bun:test"
import { existsSync } from "node:fs"
import { cp, mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { packageLibrary } from "../packages/hamur/src/build/library.ts"
import { buildFixture } from "./utils/app.ts"

const roots: string[] = []

async function project(files: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-package-"))
  roots.push(root)
  for (const [file, content] of Object.entries(files)) {
    await mkdir(dirname(join(root, file)), { recursive: true })
    await writeFile(join(root, file), content)
  }
  return root
}

afterAll(() => Promise.all(roots.map((root) => rm(root, { recursive: true, force: true }))))

const manifest = (extra: Record<string, unknown> = {}) => JSON.stringify({ name: "ui-lib", type: "module", ...extra })
const readJson = async (file: string) => JSON.parse(await readFile(file, "utf8"))

const SVELTE_LIB = {
  "src/lib/index.ts":
    'import { upper } from "./util.ts";\n\nexport { default as Badge } from "./Badge.svelte";\nexport const shout: string = upper("hi");\n',
  "src/lib/util.ts": "export const upper = (text: string): string => text.toUpperCase();\n",
  "src/lib/Badge.svelte":
    '<script lang="ts">\n  import { upper } from "./util.ts";\n\n  let { text }: { text: string } = $props();\n</script>\n\n<span class="badge">{upper(text)}</span>\n',
  "src/lib/theme.css": ".badge { color: red; }\n",
}

test("a packaged svelte component imported by an app renders in its SSR HTML", async () => {
  const root = await project({ "package.json": manifest({ peerDependencies: { svelte: "^5.0.0" } }), ...SVELTE_LIB })
  await packageLibrary(root, () => {})
  const page = [
    '<script lang="ts">',
    '  import { Badge, shout } from "ui-lib";',
    "</script>",
    "",
    '<Badge text="packaged badge" />',
    "<p>{shout}</p>",
    "",
  ].join("\n")
  const app = await buildFixture("layout-svelte", {
    prepare: async (dir) => {
      await cp(root, join(dir, "node_modules/ui-lib"), {
        recursive: true,
        filter: (source) => !source.startsWith(join(root, "src")),
      })
      await writeFile(join(dir, "app/pages/badge.svelte"), page)
    },
  })
  try {
    const html = await app.html("/badge")
    expect(html).toContain('<span class="badge">PACKAGED BADGE</span>')
    expect(html).toContain("<p>HI</p>")
  } finally {
    await app.close()
  }
}, 180_000)

test("exports carry types, svelte and default conditions, and sideEffects covers css", async () => {
  const root = await project({ "package.json": manifest({ peerDependencies: { svelte: "^5.0.0" } }), ...SVELTE_LIB })
  const lines: string[] = []
  await packageLibrary(root, (line) => lines.push(line))
  expect(lines).toContain("warning: typescript is not installed; dist/ has no .d.ts")
  const pkg = await readJson(join(root, "package.json"))
  expect(pkg.sideEffects).toEqual(["**/*.css"])
  expect(pkg.exports).toEqual({
    ".": { svelte: "./dist/index.js", default: "./dist/index.js" },
    "./util": { svelte: "./dist/util.js", default: "./dist/util.js" },
    "./Badge.svelte": { svelte: "./dist/Badge.svelte", default: "./dist/Badge.svelte" },
    "./theme.css": { default: "./dist/theme.css" },
  })
  expect(await readFile(join(root, "dist/Badge.svelte"), "utf8")).toContain('from "./util.js"')
  expect(await readFile(join(root, "dist/index.js"), "utf8")).toContain('"./util.js"')
})

test("with typescript installed the declarations are written and listed under types", async () => {
  const root = await project({
    "package.json": manifest(),
    "src/lib/index.ts": 'export { upper } from "./util.ts";\n',
    "src/lib/util.ts": "export const upper = (text: string): string => text.toUpperCase();\n",
  })
  await mkdir(join(root, "node_modules"), { recursive: true })
  await symlink(join(import.meta.dir, "../node_modules/typescript"), join(root, "node_modules/typescript"))
  await packageLibrary(root, () => {})
  expect(await Bun.file(join(root, "dist/index.d.ts")).exists()).toBe(true)
  const pkg = await readJson(join(root, "package.json"))
  expect(pkg.exports["."]).toEqual({ types: "./dist/index.d.ts", default: "./dist/index.js" })
  expect(pkg.exports["./util"]).toEqual({ types: "./dist/util.d.ts", default: "./dist/util.js" })
})

test("a library of .svelte or .vue files fails without its peer dependency", async () => {
  const svelte = await project({ "package.json": manifest(), ...SVELTE_LIB })
  await expect(packageLibrary(svelte, () => {})).rejects.toThrow(
    'HAMUR_E1448 package.json needs "svelte" in peerDependencies; dist/ holds .svelte files',
  )
  const vue = await project({
    "package.json": manifest({ peerDependencies: { react: "^19" } }),
    "src/lib/Card.vue": "<template><p>x</p></template>\n",
  })
  await expect(packageLibrary(vue, () => {})).rejects.toThrow(
    'HAMUR_E1448 package.json needs "vue" in peerDependencies; dist/ holds .vue files',
  )
  expect(existsSync(join(vue, "dist"))).toBe(false)
})

test("a vue library gets no svelte condition", async () => {
  const root = await project({
    "package.json": manifest({ peerDependencies: { vue: "^3.5.0" } }),
    "src/lib/Card.vue": "<template><p>x</p></template>\n",
  })
  await packageLibrary(root, () => {})
  expect((await readJson(join(root, "package.json"))).exports).toEqual({ "./Card.vue": { default: "./dist/Card.vue" } })
})

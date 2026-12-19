import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { link } from "../tests/utils/links.ts"
import { checkRoot } from "./typecheck-roots.ts"

const PLAYGROUND = join(import.meta.dir, "../apps/playground/svelte")
let parent: string

beforeAll(async () => {
  parent = await realpath(await mkdtemp(join(tmpdir(), "hamur-typecheck-roots-")))
})
afterAll(() => rm(parent, { recursive: true, force: true }))

/** A project with one page, the content mappers of the svelte playground's `tsconfig.json` and its installed packages. */
async function svelteApp(name: string, page: string): Promise<string> {
  const root = join(parent, name)
  const { contentMappers } = (await Bun.file(join(PLAYGROUND, "tsconfig.json")).json()) as { contentMappers: unknown }
  await Bun.write(
    join(root, "tsconfig.json"),
    JSON.stringify({
      compilerOptions: {
        strict: true,
        noEmit: true,
        skipLibCheck: true,
        module: "esnext",
        moduleResolution: "bundler",
        types: [],
      },
      contentMappers,
      include: ["app"],
    }),
  )
  await Bun.write(join(root, "app/pages/index.svelte"), page)
  await mkdir(join(root, "node_modules/@sveltejs"), { recursive: true })
  for (const installed of ["svelte", "typescript", "@sveltejs/ts-content-mapper"])
    await link(await realpath(join(PLAYGROUND, "node_modules", installed)), join(root, "node_modules", installed))
  return root
}

test("a .svelte page with right types passes", async () => {
  const root = await svelteApp(
    "right",
    `<script lang="ts">\n  const count: number = 1\n</script>\n\n<p>{count.toFixed(2)}</p>\n`,
  )
  expect(await checkRoot(root)).toMatchObject({ code: 0 })
}, 60_000)

test("a wrong type in the script and in the template of a .svelte page fails at its line", async () => {
  const root = await svelteApp(
    "wrong",
    `<script lang="ts">\n  const bad: number = "x"\n</script>\n\n<p>{bad.missing}</p>\n`,
  )
  const { code, output } = await checkRoot(root)
  expect(output).toMatch(/index\.svelte\(2,9\): error TS2322/)
  expect(output).toMatch(/index\.svelte\(5,\d+\): error TS2339/)
  expect(code).not.toBe(0)
}, 60_000)

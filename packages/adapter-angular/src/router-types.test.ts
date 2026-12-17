import { afterAll, beforeAll, expect, test } from "bun:test"
import { mkdtemp, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join, resolve } from "node:path"

const REPO = resolve(import.meta.dir, "../../..")
const ANGULAR = join(REPO, "packages/adapter-angular")

let root = ""

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), "hamur-angular-router-types-"))
  await Bun.write(
    join(root, "routes.d.ts"),
    `export {}
declare module "hamur/app" {
  interface HamurRoutes {
    "blog-slug": { slug: string }
    "index": {}
  }
}
`,
  )
  await Bun.write(
    join(root, "right.ts"),
    `import { injectLink, injectRoute, injectRouter } from "@hamur/adapter-angular"
import type { NavigationFailure } from "hamur/adapter"
export const left = (): Promise<NavigationFailure | undefined> => injectRouter().navigate("/", { block: false })
export const link = () => injectLink({ name: "blog-slug", params: { slug: "x" } })
export const home = () => injectLink({ name: "index" })
export const slug = () => injectRoute("blog-slug")().params.slug
`,
  )
  await Bun.write(
    join(root, "wrong.ts"),
    `import { injectLink, injectRoute } from "@hamur/adapter-angular"
export const wrongParam = () => injectLink({ name: "blog-slug", params: { id: "x" } })
export const wrongName = () => injectLink({ name: "nope" })
export const wrongRoute = () => injectRoute("nope")
`,
  )
  await Bun.write(
    join(root, "tsconfig.json"),
    JSON.stringify({
      extends: join(REPO, "tsconfig/base.json"),
      compilerOptions: {
        typeRoots: [join(REPO, "node_modules/@types")],
        paths: {
          hamur: [join(REPO, "packages/hamur/src/index.ts")],
          "hamur/*": [join(REPO, "packages/hamur/src/*/index.ts")],
          "@hamur/adapter-*": [join(REPO, "packages/adapter-*/src/index.ts")],
          "@angular/*": [join(ANGULAR, "node_modules/@angular/*")],
        },
      },
      files: ["routes.d.ts", "right.ts", "wrong.ts"],
    }),
  )
})

afterAll(() => rm(root, { recursive: true, force: true }))

test("a wrong param name on a RouteLocation, a wrong route name and a wrong route name for injectRoute fail tsc; the right ones do not", async () => {
  const proc = Bun.spawn(
    [process.execPath, join(REPO, "node_modules/typescript/bin/tsc"), "--noEmit", "-p", "tsconfig.json"],
    {
      cwd: root,
      stdout: "pipe",
      stderr: "pipe",
      env: { ...process.env, NO_COLOR: "1" },
    },
  )
  const [stdout, stderr] = await Promise.all([new Response(proc.stdout).text(), new Response(proc.stderr).text()])
  await proc.exited
  const output = stdout + stderr
  expect(output).toContain("wrong.ts(2,")
  expect(output).toContain("wrong.ts(3,")
  expect(output).toContain("wrong.ts(4,")
  expect(output).not.toContain("right.ts(")
}, 120_000)

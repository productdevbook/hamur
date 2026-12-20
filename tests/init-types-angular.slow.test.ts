import { expect, test } from "bun:test"
import { cp, symlink } from "node:fs/promises"
import { dirname, join } from "node:path"
import { bin, initTypes, REPO, run, starter } from "./init-types.ts"

const app = initTypes("angular")

const page = {
  "app/pages/blog/[slug].load.ts": `import type { Load } from "hamur/app"

export const load = (({ params }) => ({ title: String(params.slug) })) satisfies Load
`,
  "app/pages/blog/[slug].ts": `import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"
import type { Route } from "./+types/[slug]"

@Component({ template: \`<h1>{{ data().title }}</h1>\` })
export default class Post {
  protected readonly data = injectData<Route.Name>()
}
`,
}
app.add({ valid: page })

test("a page that reads its loader with injectData<Route.Name>() typechecks and builds", async () => {
  await app.expectValid()
  const dir = await starter("angular-route-name", "angular")
  for (const [file, source] of Object.entries(page)) await Bun.write(join(dir, file), source)
  const build = await run(dir, [process.execPath, bin, "build"])
  expect(build.output).not.toContain("error TS")
  expect(build.code).toBe(0)
}, 180_000)

test("a source package with its own tsconfig.json is checked and built with that file's options", async () => {
  const dir = await starter("angular-source-package", "angular")
  const source = join(dirname(dir), "angular-source-package-fields")
  await cp(join(REPO, "tests/fixtures/islands-angular-layer/fields"), source, { recursive: true })
  await symlink(source, join(dir, "node_modules/fields-package"))
  await symlink(join(dir, "node_modules"), join(source, "node_modules"))
  await Bun.write(
    join(dir, "app/pages/fields.ts"),
    `import { Component } from "@angular/core"
import { Fields } from "fields-package"

@Component({ imports: [Fields], template: \`<fields-label />\` })
export default class FieldsPage {}
`,
  )
  const valid = await run(dir, [process.execPath, "run", "typecheck"])
  expect(valid.output).toContain("Type check passed")
  expect(valid.code).toBe(0)

  const build = await run(dir, [process.execPath, bin, "build"])
  expect(build.code, build.output).toBe(0)
  const server = await import(join(dir, ".output/server/index.mjs"))
  const response = await server.default.fetch(
    new Request("http://localhost/fields", { headers: { accept: "text/html" } }),
  )
  expect(await response.text()).toContain("Set from the base constructor")

  await Bun.write(join(source, "src/Wrong.ts"), `export const wrong: number = "x"\n`)
  await Bun.write(
    join(source, "src/index.ts"),
    `export { Fields, FIELDS } from "./Fields"\nexport { wrong } from "./Wrong"\n`,
  )
  const wrong = await run(dir, [process.execPath, "run", "typecheck"])
  expect(wrong.code).not.toBe(0)
  expect(wrong.output.split("\n").filter((line) => line.includes("Wrong.ts") && line.includes("TS2322"))).toHaveLength(
    1,
  )
}, 300_000)

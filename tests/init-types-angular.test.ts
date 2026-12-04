import { expect, test } from "bun:test"
import { join } from "node:path"
import { bin, initTypes, run, starter } from "./init-types.ts"

initTypes("angular")

test("a page that reads its loader with injectData<Route.Name>() typechecks and builds", async () => {
  const dir = await starter("angular-route-name", "angular")
  await Bun.write(
    join(dir, "app/pages/blog/[slug].ts"),
    `import { Component } from "@angular/core"
import { injectData } from "@hamur/adapter-angular"
import type { Route } from "./+types/[slug]"

@Component({ template: \`<h1>{{ data().title }}</h1>\` })
export default class Post {
  protected readonly data = injectData<Route.Name>()
}
`,
  )
  expect(await run(dir, [process.execPath, "run", "typecheck"])).toMatchObject({ code: 0 })
  const build = await run(dir, [process.execPath, bin, "build"])
  expect(build.output).not.toContain("error TS")
  expect(build.code).toBe(0)
}, 180_000)

import { expect, test } from "bun:test"
import { mkdir, mkdtemp, realpath, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { compileStep } from "../packages/adapter-angular/src/compile.ts"
import { optimizeStep } from "../packages/adapter-qwik/src/optimize.ts"
import { solidPlugin } from "../packages/adapter-solid/src/plugin.ts"
import { sveltePlugin } from "../packages/adapter-svelte/src/plugin.ts"
import { adapterStep } from "../packages/hamur/src/build/transforms.ts"
import { withChain } from "../packages/hamur/src/build/transform-chain.ts"

for (const [adapter, name, source, line, column] of [
  ["svelte", "bad.svelte", '<script lang="ts">\n  import { $fetch } from "hamur/app";\n</script>', 2, 12],
  ["solid", "bad.tsx", "export default function Page(){\n  const bad = ;\n}", 2, 15],
  [
    "angular",
    "bad.ts",
    'import { Component } from "@angular/core"\n\n@Component({ template: `<div [foo]="1"></div>` })\nexport default class Bad {}',
    3,
    30,
  ],
  ["qwik", "bad.tsx", "export const x = 1\nconst bad = ;", 2, 13],
] as const) {
  for (const dev of [false, true])
    test(`${adapter} (dev=${dev}) reports the compiler position in the build log`, async () => {
      const rootDir = await mkdtemp(join(await realpath(tmpdir()), "hamur-position-"))
      try {
        const deps =
          adapter === "angular"
            ? join(import.meta.dir, "fixtures/angular-compile")
            : join(import.meta.dir, "../packages/adapter-" + adapter)
        await symlink(join(deps, "node_modules"), join(rootDir, "node_modules"), "junction")
        const ctx = { rootDir, buildDir: join(rootDir, ".hamur"), dev, hmr: dev, target: "client" as const }
        const file = join(rootDir, "app/pages", name)
        await mkdir(join(rootDir, "app/pages"), { recursive: true })
        await writeFile(file, source)
        const plugins =
          adapter === "svelte"
            ? withChain([], [sveltePlugin(ctx)], ctx)
            : withChain(
                [adapterStep({ angular: compileStep, solid: solidPlugin, qwik: optimizeStep }[adapter](ctx), adapter)],
                [],
                ctx,
              )
        const result = await Bun.build({ entrypoints: [file], plugins, throw: false })
        expect(result.success).toBe(false)
        expect(result.logs[0]?.position).toMatchObject({ file, line, column, lineText: source.split("\n")[line - 1] })
      } finally {
        await rm(rootDir, { recursive: true, force: true })
      }
    }, 60_000)
}

import { existsSync } from "node:fs"
import { join } from "node:path"
import { expect, test } from "bun:test"
import { resolveOptions } from "../options.ts"
import type { ImageBuildOptions, ImageProviderName } from "../types.ts"
import { typesTemplate } from "./types.ts"

function build(input: unknown): ImageBuildOptions {
  const resolved = resolveOptions(input, { rootDir: "/app", publicDirs: ["/app/public"], exists: () => true })
  return { ...resolved, provider: (resolved.provider === "auto" ? "hamur" : resolved.provider) as ImageProviderName }
}

test("the registries list the providers the build bundles, each with the modifier keys it lists, and the presets", async () => {
  const text = await typesTemplate(
    build({
      provider: "mycdn",
      providers: { mycdn: { provider: "./app/image-provider.ts" }, cloudinary: { options: { cloudName: "x" } } },
      presets: { avatar: { modifiers: { width: 64 } } },
    }),
  )
  expect(text).toContain(
    'interface HamurImageProviders {\n    "none": never;\n    "mycdn": string;\n    "cloudinary": "rotate" | "flip" | "flop" | "background" | "blur";\n  }',
  )
  expect(text).toContain('interface HamurImagePresets {\n    "avatar": true;\n  }')
  expect(text).toContain('declare module "@hamur/image"')
})

test("a preset's own provider is listed even when providers does not name it", async () => {
  const text = await typesTemplate(build({ presets: { hero: { provider: "none", modifiers: {} } } }))
  expect(text).toContain('"hamur": "rotate" | "flip" | "flop";')
  expect(text).toContain('"hero": true;')
})

test("the template begins by referencing the module's env.d.ts, so an app's program declares #hamur/image/*", async () => {
  const first = (await typesTemplate(build({}))).split("\n")[0]
  expect(first).toBe(`/// <reference path="${join(import.meta.dir, "../env.d.ts")}" />`)
  expect(existsSync(join(import.meta.dir, "../env.d.ts"))).toBe(true)
})

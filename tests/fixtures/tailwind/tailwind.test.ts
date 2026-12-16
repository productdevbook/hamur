import { expect, test } from "bun:test"
import { mkdir, rm, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, type FixtureOptions } from "../../utils/app.ts"
import { linkFixtureDeps, outputText } from "../../utils/vite-compat.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

const build = (options: FixtureOptions = {}) =>
  buildFixture("tailwind", {
    ...options,
    prepare: async (root) => {
      await linkFixtureDeps(root, "tailwind")
      await options.prepare?.(root)
    },
  })
const flat = (css: string) => css.replace(/\s+/g, "")
const clientCss = async (root: string) => flat(await outputText(join(root, ".output/public/_hamur")))

test("tailwind: the utilities the page uses are in the client CSS, and the Tailwind import is gone", async () => {
  const app = await build()
  try {
    const css = await clientCss(app.root)
    expect(css).toMatch(/\.text-brand\{[^}]*color:var\(--color-brand\)/)
    expect(css).toMatch(/\.font-bold\{[^}]*font-weight:/)
    expect(css).toMatch(/\.pin[^{]*\{[^}]*(inset-inline-start|left):calc\(var\(--spacing\)\*-4\)/)
    expect(css).toMatch(/h2\{[^}]*color:(red|#f00)/)
    expect(css).not.toContain(`@import"tailwindcss"`)
    expect(css).not.toContain(".underline")
  } finally {
    await app.close()
  }
}, 120_000)

test("tailwind: a .css file without Tailwind directives is byte-identical to the build without the module", async () => {
  const plain = (root: string) =>
    Promise.all([
      writeFile(
        join(root, "app/pages/index.tsx"),
        `import "../styles/plain.css"\nexport default function Page() {\n  return <h2>Plain</h2>\n}\n`,
      ),
      rm(join(root, "app/styles/main.css")),
    ])
  const withModule = await build({ prepare: plain })
  const without = await build({
    prepare: async (root) => {
      await plain(root)
      await writeFile(
        join(root, "hamur.config.ts"),
        `import { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "react" }))\n`,
      )
    },
  })
  try {
    const css = await outputText(join(withModule.root, ".output/public/_hamur"))
    expect(css).toContain("margin")
    expect(css).toBe(await outputText(join(without.root, ".output/public/_hamur")))
  } finally {
    await withModule.close()
    await without.close()
  }
}, 120_000)

test("tailwind: tailwindcss 3 installed fails setup with the version it found", async () => {
  await expect(
    buildFixture("tailwind", {
      prepare: async (root) => {
        await mkdir(join(root, "node_modules/tailwindcss"), { recursive: true })
        await writeFile(
          join(root, "node_modules/tailwindcss/package.json"),
          JSON.stringify({ name: "tailwindcss", version: "3.4.17" }),
        )
      },
    }),
  ).rejects.toThrow("HAMUR_E7002 @hamur/tailwind needs tailwindcss 4; found 3.4.17")
}, 120_000)

test("tailwind: tailwindcss not installed fails setup", async () => {
  await expect(buildFixture("tailwind")).rejects.toThrow(
    'HAMUR_E7001 @hamur/tailwind needs "tailwindcss" installed in the app',
  )
}, 120_000)

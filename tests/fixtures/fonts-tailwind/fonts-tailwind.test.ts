import { describe, expect, test } from "bun:test"
import { writeFile } from "node:fs/promises"
import { join } from "node:path"
import { buildFixture, linkPackages, type Fixture } from "../../utils/app.ts"
import { outputText } from "../../utils/vite-compat.ts"
import fonts from "../../../packages/fonts/src/index.ts"

const DEFINE_CONFIG = JSON.stringify(join(import.meta.dir, "../../../packages/hamur/src/config/use.ts"))

const flat = (css: string): string => css.replace(/\s+/g, "")

/** `bun-plugin-tailwind` is installed in the temp copy, never in the repo (D3). */
async function install(root: string): Promise<void> {
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({
      name: "fonts-tailwind",
      private: true,
      type: "module",
      dependencies: { tailwindcss: "4.3.5", "bun-plugin-tailwind": "0.1.2" },
    }),
  )
  await writeFile(
    join(root, "hamur.config.ts"),
    `import tailwind from "bun-plugin-tailwind";
import fonts from "@hamur/fonts";\nimport { defineConfig } from ${DEFINE_CONFIG}\nexport default defineConfig(() => ({ framework: "html", use: [fonts()], build: { plugins: [tailwind], assetsInlineLimit: 0 } }));\n`,
  )
  const proc = Bun.spawn([process.execPath, "install"], {
    cwd: root,
    stdout: "pipe",
    stderr: "pipe",
    env: { ...process.env, NO_COLOR: "1" },
  })
  const [stdout, stderr, code] = await Promise.all([
    new Response(proc.stdout).text(),
    new Response(proc.stderr).text(),
    proc.exited,
  ])
  if (code !== 0) throw new Error(`bun install failed in ${root}\n${stdout}${stderr}`)
  await linkPackages(root)
}

const build = (config?: Record<string, unknown>): Promise<Fixture> =>
  buildFixture("fonts-tailwind", { prepare: install, ...(config ? { config } : {}) })
const builtCss = async (app: Fixture): Promise<string> =>
  flat(await outputText(join(app.root, ".output/public/_hamur")))
const faces = (css: string): string[] => css.match(/@font-face\{font-family:"?Inter"?;[^}]*\}/g) ?? []

describe("fonts-tailwind build", () => {
  test("a Tailwind v4 @theme --font-sans: Inter gets its @font-face in the client CSS", async () => {
    const app = await build()
    try {
      expect(faces(await builtCss(app))).toHaveLength(1)
    } finally {
      await app.close()
    }
  }, 240_000)

  test("processCSSVariables: false leaves the family unresolved", async () => {
    const app = await build({ use: [fonts({ processCSSVariables: false })] })
    try {
      expect(faces(await builtCss(app))).toEqual([])
    } finally {
      await app.close()
    }
  }, 240_000)
})

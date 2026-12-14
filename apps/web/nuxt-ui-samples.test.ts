import { afterAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { linkPackages } from "../../tests/utils/app.ts"
import { removeDirectory } from "../../tests/utils/remove.ts"

const sample = join(import.meta.dir, "samples/nuxt-ui")
const roots: string[] = []

afterAll(() => Promise.all(roots.map((root) => removeDirectory(root))))

/** The third-party packages of the sample are installed in the temp copy, never in the repo; the Vue copy the adapter links goes back in afterwards, so Nuxt UI and the adapter share one. */
async function install(root: string, dependencies: Record<string, string>): Promise<void> {
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "docs-nuxt-ui-sample", private: true, type: "module", dependencies }),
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
  await rm(join(root, "node_modules/vue"), { recursive: true, force: true })
}

async function buildApp(): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), "hamur-docs-nuxt-ui-"))
  roots.push(root)
  await cp(sample, root, { recursive: true })
  await install(root, {
    "@nuxt/ui": "4.13.1",
    "@vueuse/core": "14.4.0",
    "@iconify-json/lucide": "1.2.161",
    "@fontsource/public-sans": "^5.0.0",
    eslint: "10.16.0",
    "@nuxt/eslint-config": "1.17.0",
    "eslint-plugin-better-tailwindcss": "4.11.0",
    tailwindcss: "4.3.5",
    "@tailwindcss/node": "4.3.5",
    "@tailwindcss/oxide": "4.3.5",
  })
  await linkPackages(root)
  await build(await createContext({ rootDir: root }))
  return root
}

describe("the Nuxt UI sample builds", () => {
  test("a page of Nuxt UI components renders with its styles, its icon and the font", async () => {
    const root = await buildApp()
    const server = (await import(join(root, ".output/server/index.mjs"))) as {
      default: { fetch(request: Request): Promise<Response> }
    }
    const response = await server.default.fetch(new Request("http://localhost/", { headers: { accept: "text/html" } }))
    const html = await response.text()
    expect(response.status).toBe(200)
    expect(html).toContain("Nuxt UI on Hamur")
    expect(html).toContain("Switch the color mode")
    expect(html).toContain('lang="en"')
    expect(html).toContain("nuxt-color-mode")

    const files = (await readdir(join(root, ".output/public/_hamur"), { recursive: true })) as string[]
    const css = (
      await Promise.all(
        files
          .filter((file) => file.endsWith(".css"))
          .map((file) => readFile(join(root, ".output/public/_hamur", file), "utf8")),
      )
    )
      .join("\n")
      .replace(/\s+/g, "")
    expect(css).toContain("--ui-primary")
    expect(css).toContain("@font-face")
    expect(files.some((file) => file.endsWith(".woff2"))).toBe(true)
    expect(css).not.toContain(`@import"tailwindcss"`)

    const lint = (await import(join(root, "eslint.config.mjs"))) as { default: PromiseLike<unknown[]> }
    expect((await lint.default).length).toBeGreaterThan(0)
  }, 480_000)
})

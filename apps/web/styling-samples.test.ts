import { afterAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../../packages/hamur/src/build/build.ts"
import { createContext } from "../../packages/hamur/src/build/context.ts"
import { linkPackages } from "../../tests/utils/app.ts"
import { removeDirectory } from "../../tests/utils/remove.ts"

const apps = join(import.meta.dir, "samples/styling/apps")
const roots: string[] = []

afterAll(() => Promise.all(roots.map((root) => removeDirectory(root))))

/** The third-party packages of a sample are installed in the temp copy, never in the repo (D3); Bun adds the peers it finds missing, so the React copy the adapter links goes back in afterwards. */
async function install(root: string, dependencies: Record<string, string>): Promise<void> {
  await writeFile(
    join(root, "package.json"),
    JSON.stringify({ name: "docs-styling-sample", private: true, type: "module", dependencies }),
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
  for (const name of ["react", "react-dom", "scheduler"])
    await rm(join(root, "node_modules", name), { recursive: true, force: true })
}

async function buildApp(name: string, dependencies: Record<string, string>): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `hamur-docs-${name}-`))
  roots.push(root)
  await cp(join(apps, name), root, { recursive: true, filter: (source) => !source.endsWith(".d.ts") })
  await install(root, dependencies)
  await linkPackages(root)
  await build(await createContext({ rootDir: root }))
  return root
}

const clientCss = async (root: string): Promise<string> => {
  const dir = join(root, ".output/public/_hamur")
  const files = (await readdir(dir, { recursive: true })).filter((file) => file.endsWith(".css"))
  return (await Promise.all(files.map((file) => readFile(join(dir, file), "utf8")))).join("\n").replace(/\s+/g, "")
}

const page = async (root: string, path: string): Promise<string> => {
  const server = (await import(join(root, ".output/server/index.mjs"))) as {
    default: { fetch(request: Request): Promise<Response> }
  }
  return (
    await server.default.fetch(new Request(new URL(path, "http://localhost"), { headers: { accept: "text/html" } }))
  ).text()
}

describe("the styling samples build", () => {
  test("Tailwind v4 through @hamur/tailwind, without PostCSS: the utilities the page uses are in the client CSS", async () => {
    const root = await buildApp("tailwind", {
      tailwindcss: "4.3.5",
      "@tailwindcss/node": "4.3.5",
      "@tailwindcss/oxide": "4.3.5",
    })
    const css = await clientCss(root)
    expect(css).toMatch(/\.text-brand\{[^}]*color:var\(--color-brand\)/)
    expect(css).toMatch(/\.font-bold\{[^}]*font-weight:/)
    // Bun lowers inset-inline-start to left/right under :lang() selectors
    expect(css).toMatch(/\.pin[^{]*\{[^}]*(inset-inline-start|left):calc\(var\(--spacing\)\*-4\)/)
    expect(css).not.toContain(`@import"tailwindcss"`)
    expect(await page(root, "/")).toContain('rel="stylesheet"')
    expect(await readdir(join(root, "node_modules"))).not.toContain("postcss")
  }, 240_000)

  test("Tailwind v4 through @tailwindcss/postcss under @hamur/css: the utilities the page uses are in the client CSS", async () => {
    const root = await buildApp("tailwind-postcss", {
      tailwindcss: "4.3.5",
      "@tailwindcss/postcss": "4.3.5",
      postcss: "8.5.34",
    })
    const css = await clientCss(root)
    expect(css).toMatch(/\.text-brand\{[^}]*color:var\(--color-brand\)/)
    expect(css).toMatch(/\.font-bold\{[^}]*font-weight:/)
    expect(css).toMatch(/\.pin[^{]*\{[^}]*(inset-inline-start|left):calc\(var\(--spacing\)\*-4\)/)
    expect(css).not.toContain(`@import"tailwindcss"`)
  }, 240_000)

  test("UnoCSS through its PostCSS entry under @hamur/css: the utilities the page uses are in the client CSS", async () => {
    const root = await buildApp("unocss", {
      postcss: "8.5.33",
      "@unocss/postcss": "66.13.0",
      "@unocss/preset-mini": "66.13.0",
    })
    const css = await clientCss(root)
    expect(css).toMatch(/\.p-4\{padding:1rem/)
    expect(css).toMatch(/\.text-red-500\{[^}]*color:/)
    expect(css).not.toContain("@unocss")
  }, 240_000)

  test("CSS-in-JS: emotion writes its style into the server HTML, styled-components does through ServerStyleSheet and useHead", async () => {
    const root = await buildApp("css-in-js", {
      "styled-components": "6.6.0",
      "@emotion/styled": "11.14.1",
      "@emotion/react": "11.14.0",
    })
    expect(await page(root, "/emotion")).toMatch(/<style data-emotion="[^"]*">[^<]*color:blue/)
    expect(await page(root, "/")).toMatch(/<style[^>]*>[^<]*color:\s*red/)
  }, 240_000)
})

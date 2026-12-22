import { afterAll, describe, expect, test } from "bun:test"
import { cp, mkdtemp, readdir, readFile, rm } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { build } from "../packages/hamur/src/build/build.ts"
import { createContext } from "../packages/hamur/src/build/context.ts"
import { linkPackages } from "./utils/app.ts"

const FIXTURES = join(import.meta.dir, "fixtures")
const MAP = "HAMUR_MAP_MARKER_924"
const EXTENSIONS: Record<string, string> = { react: "tsx", preact: "tsx", solid: "tsx", vue: "vue", svelte: "svelte" }

const roots: string[] = []
afterAll(async () => {
  for (const root of roots) await rm(root, { recursive: true, force: true })
})

async function copied(library: string): Promise<string> {
  const root = await mkdtemp(join(tmpdir(), `hamur-client-components-${library}-`))
  roots.push(root)
  await cp(join(FIXTURES, `client-components-${library}`), root, {
    recursive: true,
    filter: (source) => !/(^|[\\/])(node_modules|\.output|\.hamur)$|\.test\.ts$/.test(source),
  })
  await linkPackages(root)
  return root
}

async function filesHolding(dir: string, text: string): Promise<string[]> {
  const found: string[] = []
  for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
    if (!entry.isFile()) continue
    const path = join(entry.parentPath, entry.name)
    if ((await readFile(path, "utf8")).includes(text)) found.push(path)
  }
  return found
}

describe("client-only components", () => {
  for (const [library, extension] of Object.entries(EXTENSIONS)) {
    test(`${library}: Map.client is in its own chunk, not in the page chunk or the server build, and the SSR HTML has no Map text`, async () => {
      const root = await copied(library)
      const hamur = await createContext({ rootDir: root, dev: false })
      const wrapper = hamur.adapter.clientComponent!.module({
        name: "Map",
        target: "client",
        file: join(root, "app/components/Map.client." + extension),
      })
      expect(wrapper.contents).not.toContain(hamur.adapter.clientEntry)
      const outputs = await build(hamur)
      await hamur.hooks.callHook("close")

      const holds = (input: string) =>
        Object.entries(outputs.client.metafile!.outputs)
          .filter(([, output]) =>
            Object.entries(output.inputs).some(
              ([name, { bytesInOutput }]) => name.endsWith(input) && bytesInOutput > 0,
            ),
          )
          .map(([path]) => path)
      const map = holds(`app/components/Map.client.${extension}`)
      const page = holds(`app/pages/index.${extension}`)
      const boxed = holds(`app/pages/boxed.${extension}`)
      expect(map).toHaveLength(1)
      expect(page.length).toBeGreaterThan(0)
      expect(page).not.toContain(map[0]!)
      expect(boxed).not.toContain(map[0]!)

      expect(await filesHolding(join(root, ".output/server"), MAP)).toEqual([])

      const server = await import(join(root, ".output/server/index.mjs"))
      const html = async (path: string) =>
        (
          await server.default.fetch(
            new Request(new URL(path, "http://localhost"), { headers: { accept: "text/html" } }),
          )
        ).text()
      const home = await html("/")
      expect(home).toContain("Home")
      expect(home).not.toContain(MAP)
      const inside = await html("/boxed")
      expect(inside).toContain("map-fallback")
      expect(inside).not.toContain(MAP)
    }, 180_000)
  }

  test("a named export of a client-only component fails the build naming it", async () => {
    const root = await copied("react")
    await Bun.write(
      join(root, "app/components/Map.client.tsx"),
      "export const helper = 1;\nexport default function Map() {\n  return <p>map</p>;\n}\n",
    )
    const hamur = await createContext({ rootDir: root, dev: false })
    const failed = await build(hamur).then(
      () => undefined,
      (error: unknown) => error,
    )
    await hamur.hooks.callHook("close")
    expect(
      String((failed as { message?: string } | undefined)?.message ?? failed) +
        JSON.stringify((failed as { errors?: unknown } | undefined)?.errors ?? []),
    ).toContain("HAMUR_E1373")
    expect(
      String((failed as { message?: string } | undefined)?.message ?? failed) +
        JSON.stringify((failed as { errors?: unknown } | undefined)?.errors ?? []),
    ).toContain('exports "helper"; a client-only component exports only its default')
  })

  test("a .client and a .server file of one name fail the scan naming both", async () => {
    const root = await copied("vue")
    await Bun.write(join(root, "app/components/Map.server.vue"), "<template><p>server</p></template>\n")
    const scan = createContext({ rootDir: root, dev: false })
    await expect(scan).rejects.toThrow(
      "Component Map is defined twice: app/components/Map.client.vue and app/components/Map.server.vue",
    )
  })
})

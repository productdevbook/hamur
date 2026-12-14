import { afterEach, describe, expect, test } from "bun:test"
import { readdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { fixture } from "../../../packages/fonts/test/fixtures.ts"
import { buildFixture, type Fixture } from "../../utils/app.ts"
import { outputText } from "../../utils/vite-compat.ts"

const ICONS_CSS = "https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined&display=swap&text=home%20sarc"
const original = globalThis.fetch
afterEach(() => {
  globalThis.fetch = original
})

function stub(): string[] {
  const asked: string[] = []
  globalThis.fetch = (async (input: Request | string | URL, init?: RequestInit) => {
    const url = String(input)
    if (url === ICONS_CSS) return new Response(fixture("googleicons-material-symbols-outlined.css"))
    if (url.startsWith("https://fonts.gstatic.com/")) {
      asked.push(url)
      return new Response(new Uint8Array(900).fill(3))
    }
    return original(input, init)
  }) as typeof fetch
  return asked
}

async function withApp(run: (app: Fixture, downloads: string[]) => Promise<void>): Promise<void> {
  const downloads = stub()
  const app = await buildFixture("fonts-data")
  try {
    await run(app, downloads)
  } finally {
    await app.close()
  }
}

describe("fonts-data build", () => {
  test("a server route lists the self-hosted URL of Inter and the families of the app", async () => {
    await withApp(async (app) => {
      const body = (await app.json("/api/font-data")) as { inter: Array<Record<string, string>>; families: string[] }
      expect(body.inter).toEqual([
        {
          src: expect.stringMatching(/^\/_hamur\/Inter-400-[0-9a-zA-Z]+\.woff2$/),
          weight: "400",
          style: "normal",
          format: "woff2",
        },
      ])
      expect(body.families.sort()).toEqual(["Inter", "Material Symbols Outlined"])
      const names = await readdir(join(app.root, ".output/public/_hamur"))
      expect(names).toContain(body.inter[0]!.src.replace("/_hamur/", ""))
    })
  }, 120_000)

  test("an unknown family throws with the resolved names", async () => {
    await withApp(async (app) => {
      expect(await app.json("/api/font-missing")).toEqual({
        message: expect.stringContaining('fonts: "Nope" is not a resolved family (Inter, Material Symbols Outlined)'),
      })
    })
  }, 120_000)

  test("googleicons with glyphs downloads one subset file and the CSS gets its face", async () => {
    await withApp(async (app, downloads) => {
      expect(downloads).toHaveLength(1)
      const css = (await outputText(join(app.root, ".output/public/_hamur"))).replace(/\s+/g, "")
      expect(css).toMatch(
        /@font-face\{font-family:"?MaterialSymbolsOutlined"?;[^}]*url\(\/_hamur\/material-symbols-outlined-400-normal-g[0-9a-f]{8}-[0-9a-zA-Z]+\.woff2\)/,
      )
    })
  }, 120_000)

  test("a client import of @hamur/fonts/server fails the build", async () => {
    stub()
    await expect(
      buildFixture("fonts-data", {
        prepare: (root) =>
          writeFile(
            join(root, "app/pages/about.ts"),
            `import { getFontData } from "@hamur/fonts/server";\nexport default function Page(): string {\n  return String(getFontData("Inter").length);\n}\n`,
          ),
      }),
    ).rejects.toThrow(/is server-only .* and cannot be imported from client code/)
  }, 120_000)
})

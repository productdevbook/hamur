import { beforeAll, describe, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, dev, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const PNG = Uint8Array.from(
  atob("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg=="),
  (char) => char.charCodeAt(0),
)

const PAGES: Record<string, [string, string]> = {
  react: [
    "img.tsx",
    `import logo from "../logo.png";\n\nexport default function Page() {\n  return (\n    <main>\n      <h1>Image</h1>\n      <img id="logo" src={logo} alt="logo" />\n    </main>\n  );\n}\n`,
  ],
  html: [
    "img.ts",
    `import logo from "../logo.png";\n\nexport default function Page(): string {\n  return \`<main><h1>Image</h1><img id="logo" src="\${logo}" alt="logo"></main>\`;\n}\n`,
  ],
}

async function addImagePage(library: string, root: string): Promise<void> {
  const [file, source] = PAGES[library]!
  await Bun.write(join(root, "app/logo.png"), PNG)
  await Bun.write(join(root, "app/pages", file), source)
}

const logo = `document.getElementById("logo")`

browserDescribe("imported assets", () => {
  for (const library of Object.keys(PAGES)) {
    for (const mode of ["dev", "preview"] as const) {
      describe(`conformance-${library} · ${mode}`, () => {
        let server: Awaited<ReturnType<typeof dev>> | undefined
        beforeAll(async () => {
          const prepare = (root: string) => addImagePage(library, root)
          server = mode === "dev" ? await dev(library, prepare) : await previewChanged(library, "assets", prepare)
        }, SERVER_TIMEOUT)
        const target = {
          label: `${library}-${mode}-assets`,
          origin: () => server!.origin,
          output: () => server?.output() ?? "",
        }

        browserTest("/img shows the imported image and hydrates without a mismatch", target, async (page) => {
          await page.goto("/img")
          expect(await page.heading()).toBe("Image")
          await page.waitFor(() => page.evaluate<boolean>(`${logo}.complete`), Boolean, "the image to load")
          expect(await page.evaluate<number>(`${logo}.naturalWidth`)).toBe(1)
          expect(await page.evaluate<string>(`new URL(${logo}.src).pathname`)).toMatch(
            /^\/_hamur\/logo-[0-9a-f]{8}\.png$/,
          )
          expect(page.console.filter((entry) => /mismatch|hydrat/i.test(entry.text))).toEqual([])
          expect(page.problems()).toEqual([])
        })
      })
    }
  }
})

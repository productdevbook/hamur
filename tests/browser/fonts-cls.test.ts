import { beforeAll, describe, expect } from "bun:test"
import { copyFile, mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"
import { withUse } from "../utils/config.ts"

const INTER = join(import.meta.dir, "../../apps/web/public/fonts/inter-latin-opsz.woff2")
const HOLD_MS = 1500

const TEXT = [
  "While a web font loads, the browser draws the text in the next family of the list. Without a fallback face that family is the system font at its own size, so each line holds a different number of words and every block below the paragraph moves when the web font arrives.",
  "The fallback face scales the installed system font to the advance of the web font and gives it the web font's ascent, descent and line gap, so the paragraph keeps its lines and its height through the swap.",
  "This page is measured with a layout-shift observer that starts before the first byte of HTML is parsed, while the font file is held back.",
]

const CSS = `.cls { font-family: Inter, sans-serif; font-size: 18px; line-height: normal; max-width: 640px; }
.cls .after { height: 240px; background: #8884; }
`

const page = (library: string): { file: string; source: string } => {
  const body = `<h1>Fallback metrics</h1>${TEXT.map((text) => `<p>${text}</p>`).join("")}<div class="after">after</div>`
  if (library === "html")
    return {
      file: "fonts-cls.ts",
      source: `import "./fonts-cls.css";\n\nexport default function Page(): string {\n  return \`<main class="cls">${body}</main>\`;\n}\n`,
    }
  return {
    file: "fonts-cls.tsx",
    source: `import "./fonts-cls.css";\n\nexport default function Page() {\n  return <main className="cls">${body.replace(/class=/g, "className=")}</main>;\n}\n`,
  }
}

const OBSERVE = `window.__cls = 0; new PerformanceObserver((list) => { for (const entry of list.getEntries()) if (!entry.hadRecentInput) window.__cls += entry.value; }).observe({ type: "layout-shift", buffered: true });`

/** Answers each font request `HOLD_MS` late, so the page renders with the fallback first. */
async function holdFonts(page: Page): Promise<() => void> {
  const off = page.session.on("Fetch.requestPaused", (params) => {
    setTimeout(
      () => void page.session.send("Fetch.continueRequest", { requestId: params.requestId }).catch(() => {}),
      HOLD_MS,
    )
  })
  await page.session.send("Fetch.enable", { patterns: [{ urlPattern: "*.woff2*" }] })
  return off
}

browserDescribe("fallback faces keep the layout while the font loads", () => {
  for (const library of ["react", "html"]) {
    describe(`conformance-${library} · preview with @hamur/fonts`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "fonts-cls", async (root) => {
          await editFile(
            root,
            "hamur.config.ts",
            (config) => 'import fonts from "@hamur/fonts";\n' + withUse(config, "fonts()"),
          )
          await mkdir(join(root, "app/assets/fonts"), { recursive: true })
          await copyFile(INTER, join(root, "app/assets/fonts/Inter.woff2"))
          const { file, source } = page(library)
          await writeFile(join(root, "app/pages", file), source)
          await writeFile(join(root, "app/pages/fonts-cls.css"), CSS)
        })
      }, SERVER_TIMEOUT)
      const target = {
        label: `${library}-fonts-cls`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest("the page's CLS while the font is held back is below 0.01", target, async (page) => {
        await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: OBSERVE })
        const release = await holdFonts(page)
        try {
          await page.goto("/fonts-cls")
          expect(
            await page.evaluate<boolean>(
              `new FontFace("probe", "local('Arial')").load().then(() => true, () => false)`,
            ),
            'Arial must be installed: the fallback face is local("Arial")',
          ).toBe(true)
          expect(
            await page.evaluate<boolean>(
              `[...document.styleSheets].some((sheet) => { try { return [...sheet.cssRules].some((rule) => rule.cssText.includes("Inter Fallback: Arial")); } catch { return false; } })`,
            ),
          ).toBe(true)
          await page.waitFor(
            () =>
              page.evaluate<boolean>(
                `[...document.fonts].some((face) => face.family.replace(/"/g, "") === "Inter" && face.status === "loaded")`,
              ),
            Boolean,
            "Inter to load",
          )
          await page.evaluate(
            `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 300))))`,
          )
          expect(
            await page.evaluate<string>(`getComputedStyle(document.querySelector(".cls p")).fontFamily`),
          ).toContain("Inter Fallback: Arial")
          expect(await page.evaluate<number>("window.__cls")).toBeLessThan(0.01)
        } finally {
          release()
          await page.session.send("Fetch.disable").catch(() => {})
        }
      })
    })
  }
})

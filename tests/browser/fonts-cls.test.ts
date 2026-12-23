import { beforeAll, describe, expect } from "bun:test"
import { copyFile, mkdir, writeFile } from "node:fs/promises"
import { join } from "node:path"
import { browserDescribe, browserTest, editFile, previewChanged, SERVER_TIMEOUT, type Page } from "./runner.ts"
import { withUse } from "../utils/config.ts"

const INTER = join(import.meta.dir, "../../apps/web/public/fonts/inter-latin-opsz-700.woff2")
const HOLD_MS = 1500

const TEXT = [
  "While a web font loads, the browser draws the text in the next family of the list. Without a fallback face that family is the system font at its own size, so each line holds a different number of words and every block below the paragraph moves when the web font arrives.",
  "The fallback face scales the installed system font to the advance of the web font and gives it the web font's ascent, descent and line gap, so the paragraph keeps its lines and its height through the swap.",
  "This page is measured with a layout-shift observer that starts before the first byte of HTML is parsed, while the font file is held back.",
]

const CSS = `.cls { font-family: Inter, sans-serif; font-size: 18px; line-height: normal; max-width: 640px; }
.cls .after { height: 240px; background: #8884; }
`

const DECLARED_CSS = `@font-face { font-family: Brand; src: url(../assets/declared/brand.woff2) format("woff2"); font-display: swap; }
.cls-declared { font-family: Brand, sans-serif; font-size: 18px; line-height: normal; max-width: 640px; }
.cls-declared .after { height: 240px; background: #8884; }
`

const page = (library: string, name: string, className: string): { file: string; source: string } => {
  const body = `<h1>Fallback metrics</h1>${TEXT.map((text) => `<p>${text}</p>`).join("")}<div class="after">after</div>`
  if (library === "html")
    return {
      file: `${name}.ts`,
      source: `import "./${name}.css";\n\nexport default function Page(): string {\n  return \`<main class="${className}">${body}</main>\`;\n}\n`,
    }
  return {
    file: `${name}.tsx`,
    source: `import "./${name}.css";\n\nexport default function Page() {\n  return <main className="${className}">${body.replace(/class=/g, "className=")}</main>;\n}\n`,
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

/** Loads `route` with its font held back and checks that the fallback face of `family` was drawn and the page did not shift. */
async function expectStableLayout(page: Page, route: string, family: string, selector: string): Promise<void> {
  await page.session.send("Page.addScriptToEvaluateOnNewDocument", { source: OBSERVE })
  const release = await holdFonts(page)
  try {
    await page.goto(route)
    expect(
      await page.evaluate<boolean>(`new FontFace("probe", "local('Arial')").load().then(() => true, () => false)`),
      'Arial must be installed: the fallback face is local("Arial")',
    ).toBe(true)
    expect(
      await page.evaluate<boolean>(
        `[...document.styleSheets].some((sheet) => { try { return [...sheet.cssRules].some((rule) => rule.cssText.includes("${family} Fallback: Arial")); } catch { return false; } })`,
      ),
    ).toBe(true)
    await page.waitFor(
      () =>
        page.evaluate<boolean>(
          `[...document.fonts].some((face) => face.family.replace(/"/g, "") === "${family}" && face.status === "loaded")`,
        ),
      Boolean,
      `${family} to load`,
    )
    await page.evaluate(
      `new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 300))))`,
    )
    expect(
      await page.evaluate<string>(`getComputedStyle(document.querySelector("${selector} p")).fontFamily`),
    ).toContain(`${family} Fallback: Arial`)
    expect(await page.evaluate<number>("window.__cls")).toBeLessThan(0.01)
  } finally {
    release()
    await page.session.send("Fetch.disable").catch(() => {})
  }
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
          await mkdir(join(root, "app/assets/declared"), { recursive: true })
          await copyFile(INTER, join(root, "app/assets/declared/brand.woff2"))
          for (const [name, className, css] of [
            ["fonts-cls", "cls", CSS],
            ["fonts-cls-declared", "cls-declared", DECLARED_CSS],
          ] as const) {
            const { file, source } = page(library, name, className)
            await writeFile(join(root, "app/pages", file), source)
            await writeFile(join(root, `app/pages/${name}.css`), css)
          }
        })
      }, SERVER_TIMEOUT)
      const target = {
        label: `${library}-fonts-cls`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest("the page's CLS while the font is held back is below 0.01", target, (page) =>
        expectStableLayout(page, "/fonts-cls", "Inter", ".cls"),
      )

      browserTest(
        "a page that declares its own font with font-display: swap has a CLS below 0.01 while the file is held back",
        target,
        (page) => expectStableLayout(page, "/fonts-cls-declared", "Brand", ".cls-declared"),
      )
    })
  }
})

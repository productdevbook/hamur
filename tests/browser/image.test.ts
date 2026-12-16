import { beforeAll, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import {
  browserDescribe,
  browserTest,
  editFile,
  LIBRARIES,
  libraryDescribe,
  type Page,
  previewChanged,
  SERVER_TIMEOUT,
} from "./runner.ts"
import { angularPage } from "./angular-page.ts"
import { withUse } from "../utils/config.ts"

const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  "base64",
)

const COUNT = `(window as any).imgLoads = ((window as any).imgLoads ?? 0) + 1`
const PROPS = `src="/a.png" width="1" height="1" alt="" provider="none" loading="eager"`

const BLUR = `data:image/png;base64,${PNG.toString("base64")}`
const PLACEHOLDER_PROPS = `${PROPS} placeholder="${BLUR}" placeholderClass="blur"`

const pageSource = (
  library: string,
  title: string,
  props: string,
  listen: boolean,
): { file: string; source: string } => {
  if (library === "html") {
    return {
      file: `${title}.ts`,
      source: `import { Img } from "@hamur/image/html";\nexport default function Page(): string {\n  return \`<main><h1>${title}</h1>\${Img({ ${props.replace(/(\w+)="([^"]*)"/g, '$1: "$2",')} })}</main>\`;\n}\n`,
    }
  }
  if (library === "angular") {
    return {
      file: `${title}.ts`,
      source: angularPage({
        imports: [`import { Img } from "@hamur/image/angular";`],
        uses: ["Img"],
        template: `<main><h1>${title}</h1><img hamurImg ${props.replace(`src="/a.png"`, `[src]="'/a.png'"`)}${listen ? ` (load)="count()"` : ""} /></main>`,
        body: listen ? [`count(): void { ${COUNT}; }`] : [],
      }),
    }
  }
  if (library === "vue") {
    return {
      file: `${title}.vue`,
      source: `<script setup lang="ts">\nimport { Img } from "@hamur/image/vue";\nconst count = () => { ${COUNT}; };\n</script>\n\n<template>\n  <main><h1>${title}</h1><Img ${props}${listen ? ' @load="count"' : ""} /></main>\n</template>\n`,
    }
  }
  if (library === "svelte") {
    return {
      file: `${title}.svelte`,
      source: `<script lang="ts">\n  import { Img } from "@hamur/image/svelte";\n  const count = () => { ${COUNT}; };\n</script>\n\n<main><h1>${title}</h1><Img ${props}${listen ? " onload={count}" : ""} /></main>\n`,
    }
  }
  return {
    file: `${title}.tsx`,
    source: `import { Img } from "@hamur/image/${library}";\nexport default function Page() {\n  return <main><h1>${title}</h1><Img ${props}${listen ? ` onLoad={() => { ${COUNT}; }}` : ""} /></main>;\n}\n`,
  }
}

browserDescribe("Img events", () => {
  for (const library of LIBRARIES) {
    libraryDescribe(library, `conformance-${library} · preview with @hamur/image`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        const pages = [
          ...(library === "html" ? [] : [pageSource(library, "img-events", PROPS, true)]),
          pageSource(library, "img-placeholder", PLACEHOLDER_PROPS, false),
        ]
        server = await previewChanged(library, "image", async (root) => {
          await editFile(
            root,
            "hamur.config.ts",
            (config) => 'import image from "@hamur/image";\n' + withUse(config, "image()"),
          )
          for (const [path, content] of [
            ["public/a.png", PNG],
            ...pages.map(({ file, source }) => [`app/pages/${file}`, source] as const),
          ] as const) {
            await mkdir(dirname(join(root, path)), { recursive: true })
            await writeFile(join(root, path), content)
          }
        })
      }, SERVER_TIMEOUT)
      const target = { label: `${library}-image`, origin: () => server!.origin, output: () => server?.output() ?? "" }

      const loads = async (page: Page): Promise<number> => {
        await page.waitFor(
          () =>
            page.evaluate<boolean>(
              `(() => { const image = document.querySelector("img"); return image !== null && image.complete && image.naturalWidth > 0; })()`,
            ),
          Boolean,
          "the image to finish loading",
        )
        await Bun.sleep(500)
        return page.evaluate<number>("window.imgLoads ?? 0")
      }

      const settled = (page: Page) =>
        page.waitFor(
          () =>
            page.evaluate<boolean>(
              `(() => { const image = document.querySelector("img"); return image !== null && image.complete && image.naturalWidth > 0; })()`,
            ),
          Boolean,
          "the image to finish loading",
        )

      browserTest(
        `the placeholder style and class ${library === "html" ? "stay" : "are removed after load"}`,
        target,
        async (page) => {
          await page.goto("/img-placeholder")
          await settled(page)
          await Bun.sleep(500)
          const state = await page.evaluate<{ className: string; background: string }>(
            `(() => { const image = document.querySelector("img"); return { className: image.className, background: image.style.backgroundImage }; })()`,
          )
          if (library === "html") {
            expect(state.className).toBe("blur")
            expect(state.background).toContain("data:image/png;base64,")
          } else {
            expect(state.className).toBe("")
            expect(state.background).toBe("")
          }
          expect(page.problems()).toEqual([])
        },
      )

      if (library !== "html") {
        browserTest(
          "an image fires load once after hydration, on a first visit and from the cache",
          target,
          async (page) => {
            await page.goto("/img-events")
            expect(await loads(page)).toBe(1)
            await page.goto("/img-events")
            expect(await loads(page)).toBe(1)
            expect(page.problems()).toEqual([])
          },
        )
      }
    })
  }
})

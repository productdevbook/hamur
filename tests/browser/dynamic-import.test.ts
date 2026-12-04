import { beforeAll, expect } from "bun:test"
import { join } from "node:path"
import { browserDescribe, browserTest, previewChanged, SERVER_TIMEOUT } from "./runner.ts"

const PAGES: Record<string, [string, string]> = {
  react: [
    "dynamic-import.tsx",
    `import { useEffect, useState } from "react";\n\nexport default function Page() {\n  const [name, setName] = useState("loading");\n  useEffect(() => {\n    const lang = new URLSearchParams(location.search).get("lang") ?? "en";\n    import(\`../loc/\${lang}.json\`).then((module) => setName(module.default.name));\n  }, []);\n  return (\n    <main>\n      <h1>Dynamic import</h1>\n      <p id="loc">{name}</p>\n    </main>\n  );\n}\n`,
  ],
  vue: [
    "dynamic-import.vue",
    `<script setup lang="ts">\nimport { onMounted, ref } from "vue";\nconst name = ref("loading");\nonMounted(async () => {\n  const lang = new URLSearchParams(location.search).get("lang") ?? "en";\n  name.value = (await import(\`../loc/\${lang}.json\`)).default.name;\n});\n</script>\n\n<template>\n  <main>\n    <h1>Dynamic import</h1>\n    <p id="loc">{{ name }}</p>\n  </main>\n</template>\n`,
  ],
}

async function addPage(library: string, root: string): Promise<void> {
  const [file, source] = PAGES[library]!
  await Bun.write(join(root, "app/loc/fr.json"), `{"name":"fr"}`)
  await Bun.write(join(root, "app/loc/en.json"), `{"name":"en"}`)
  await Bun.write(join(root, "app/pages", file), source)
}

browserDescribe("variable dynamic imports", () => {
  for (const library of Object.keys(PAGES)) {
    let server: Awaited<ReturnType<typeof previewChanged>> | undefined
    beforeAll(async () => {
      server = await previewChanged(library, "dynamic-import", (root) => addPage(library, root))
    }, SERVER_TIMEOUT)
    const target = {
      label: `${library}-preview-dynamic-import`,
      origin: () => server!.origin,
      output: () => server?.output() ?? "",
    }

    browserTest(
      `conformance-${library} · a client navigation to a page loading a template import renders the file lang names, without a document request`,
      target,
      async (page) => {
        await page.goto("/about")
        await page.evaluate(
          `(() => { const link = document.createElement("a"); link.href = "/dynamic-import?lang=fr"; document.body.append(link); link.click(); link.remove(); })()`,
        )
        await page.waitFor(
          () => page.path(),
          (path) => path.startsWith("/dynamic-import"),
          "/dynamic-import",
        )
        await page.waitFor(
          () => page.evaluate<string>(`document.getElementById("loc")?.textContent ?? ""`),
          (text) => text === "fr",
          "fr",
        )
        expect(page.documents).toHaveLength(1)
        expect(page.problems()).toEqual([])
      },
    )
  }
})

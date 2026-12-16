import { afterAll, beforeAll, describe, expect } from "bun:test"
import { mkdir, writeFile } from "node:fs/promises"
import { dirname, join } from "node:path"
import { pagePath, type ConformanceLibrary } from "../conformance/module-runner.ts"
import {
  browserDescribe,
  browserTest,
  editFile,
  entryLibraries,
  previewChanged,
  SERVER_TIMEOUT,
  type Page,
} from "./runner.ts"
import { withUse } from "../utils/config.ts"

const record = `((window as any).__pageEvents ??= []).push({ ...page, seen: document.title })`

const PAGES = [
  { name: "a", next: "b", label: "Event A", link: "Go to B" },
  { name: "b", next: "c", label: "Event B", link: "Go to C" },
  { name: "c", next: "a", label: "Event C", link: "Go to A" },
] as const

/** Three pages, each titled by `useHead` and each calling `useScriptEventPage`; each links to the next. */
function pages(library: ConformanceLibrary): Record<string, string> {
  const adapter = `@hamur/adapter-${library}`
  const entry = `@hamur/scripts/${library}`
  const files: Record<string, string> = {}
  for (const { name, next, label, link } of PAGES) {
    const title = `Page ${name.toUpperCase()}`
    const path = pagePath(library, `scripts-event-${name}`)
    const to = `/scripts-event-${next}`
    if (library === "html") {
      files[path] = `import { Link, useHead } from "${adapter}";
import { useScriptEventPage } from "${entry}";

export default function Page(): string {
  useHead({ title: "${title}" });
  useScriptEventPage((page) => ${record});
  return \`<main><h1>${label}</h1>\${Link({ to: "${to}", children: "${link}" })}</main>\`;
}
`
    } else if (library === "vue") {
      files[path] = `<script setup lang="ts">
import { Link, useHead } from "${adapter}";
import { useScriptEventPage } from "${entry}";

useHead({ title: "${title}" });
useScriptEventPage((page) => ${record});
</script>

<template>
  <main><h1>${label}</h1><Link to="${to}">${link}</Link></main>
</template>
`
    } else if (library === "svelte") {
      files[path] = `<script lang="ts">
  import { Link, useHead } from "${adapter}";
  import { useScriptEventPage } from "${entry}";

  useHead({ title: "${title}" });
  useScriptEventPage((page) => ${record});
</script>

<main><h1>${label}</h1><Link to="${to}">${link}</Link></main>
`
    } else {
      files[path] = `import { Link, useHead } from "${adapter}";
import { useScriptEventPage } from "${entry}";

export default function Page() {
  useHead({ title: "${title}" });
  useScriptEventPage((page) => ${record});
  return <main><h1>${label}</h1><Link to="${to}">${link}</Link></main>;
}
`
    }
  }
  return files
}

const events = (page: Page) =>
  page.evaluate<{ title: string; path: string; seen: string }[]>("window.__pageEvents ?? []")

browserDescribe("@hamur/scripts page events", () => {
  for (const library of entryLibraries("scripts")) {
    describe(`conformance-${library} · preview with useScriptEventPage`, () => {
      let server: Awaited<ReturnType<typeof previewChanged>> | undefined
      beforeAll(async () => {
        server = await previewChanged(library, "scripts-event-page", async (root) => {
          await editFile(
            root,
            "hamur.config.ts",
            (config) => 'import scripts from "@hamur/scripts";\n' + withUse(config, "scripts()"),
          )
          for (const [path, content] of Object.entries(pages(library as ConformanceLibrary))) {
            await mkdir(dirname(join(root, path)), { recursive: true })
            await writeFile(join(root, path), content)
          }
        })
      }, SERVER_TIMEOUT)
      afterAll(() => server?.stop())
      const target = {
        label: `${library}-scripts-event-page`,
        origin: () => server!.origin,
        output: () => server?.output() ?? "",
      }

      browserTest(
        "two Link navigations call useScriptEventPage twice with the new titles and paths, and the first load calls it never",
        target,
        async (page) => {
          await page.goto("/scripts-event-a")
          await page.waitForPage("Event A", "/scripts-event-a")
          await page.settle()
          await Bun.sleep(300)
          expect(await events(page)).toEqual([])

          await page.click("Go to B")
          await page.waitForPage("Event B", "/scripts-event-b")
          await page.waitFor(
            () => events(page),
            (seen) => seen.length === 1,
            "the first page event",
          )
          await page.click("Go to C")
          await page.waitForPage("Event C", "/scripts-event-c")
          await page.waitFor(
            () => events(page),
            (seen) => seen.length >= 2,
            "the second page event",
          )
          await Bun.sleep(300)

          const seen = await events(page)
          expect(seen.map(({ title, path }) => ({ title, path }))).toEqual([
            { title: "Page B · Conformance", path: "/scripts-event-b" },
            { title: "Page C · Conformance", path: "/scripts-event-c" },
          ])
          expect(seen.map(({ seen: title }) => title)).toEqual(["Page B · Conformance", "Page C · Conformance"])
          expect(page.documents).toHaveLength(1)
          expect(page.problems()).toEqual([])
        },
      )
    })
  }
})

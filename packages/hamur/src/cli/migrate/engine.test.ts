import { afterAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import { componentName, planApp, planFixes, readApp, reportText, type Migration } from "./engine.ts"
import { next } from "./next.ts"
import { nuxt } from "./nuxt.ts"

const made: string[] = []

async function tree(files: Record<string, string>): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "hamur-migrate-"))
  made.push(dir)
  for (const [path, text] of Object.entries(files)) {
    await mkdir(dirname(join(dir, path)), { recursive: true })
    await writeFile(join(dir, path), text)
  }
  return dir
}

afterAll(async () => {
  for (const dir of made) await rm(dir, { recursive: true, force: true })
})

const rows = (migration: Migration): string[] =>
  migration.uses.map(
    (use) => `${use.path}:${use.lines.join(",")} ${use.source} ${use.status} ${use.rewrite ? "yes" : "no"}`,
  )

describe("readApp", () => {
  test("a name in a string, a comment or a template's text is no use", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default defineNuxtConfig({ ssr: false });\n",
      "pages/index.vue":
        '<script setup lang="ts">\n// useState in a comment\nconst text = "useFetch in a string";\n</script>\n\n<template>\n  <p>useHead in the text {{ text }}</p>\n  <!-- <NuxtLink to="/"> in a comment -->\n</template>\n',
    })
    expect(rows(await readApp(dir, nuxt))).toEqual([
      "nuxt.config.ts:1 defineNuxtConfig manual yes",
      "nuxt.config.ts:1 nuxt.config.ts same yes",
      "nuxt.config.ts:1 ssr same yes",
      "pages/index.vue:1 pages/** same yes",
    ])
  })

  test("app.config.ts at the root and in app/ are each a manual row pointing at runtimeConfig.public", async () => {
    for (const path of ["app.config.ts", "app/app.config.ts"]) {
      const dir = await tree({
        "nuxt.config.ts": "export default {};\n",
        [path]: 'export default { theme: "dark" };\n',
      })
      const migration = await readApp(dir, nuxt)
      expect(rows(migration)).toEqual([`${path}:1 ${path} manual no`, "nuxt.config.ts:1 nuxt.config.ts same yes"])
      expect(migration.uses.find((use) => use.path === path)?.hamur).toBe("`runtimeConfig.public`")
    }
  })

  test("a name imported from the source is a use of its import, and the local name is no global", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "app/composables/a.ts":
        'import { useState as state, callWithNuxt } from "#app";\nimport { ref } from "vue";\n\nexport const a = () => [state("a"), ref(1), callWithNuxt(1)];\n',
    })
    expect(rows(await readApp(dir, nuxt))).toEqual([
      "app/composables/a.ts:1 callWithNuxt none no",
      "app/composables/a.ts:1 useState manual yes",
      "nuxt.config.ts:1 nuxt.config.ts same yes",
    ])
  })

  test("server files see Nitro's names, app files Nuxt's, and the app's own composables and components are manual rows", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "app/composables/use-thing.ts": "export default function () {\n  return 1;\n}\n",
      "app/components/base/BaseButton.vue": "<template><button /></template>\n",
      "app/pages/index.vue":
        '<script setup lang="ts">\nconst thing = useThing();\nconst config = useRuntimeConfig();\n</script>\n\n<template>\n  <base-button />\n</template>\n',
      "server/api/a.ts": "export default defineEventHandler(() => useRuntimeConfig().public);\n",
    })
    const migration = await readApp(dir, nuxt)
    expect(rows(migration)).toEqual([
      "app/pages/index.vue:2 useThing manual yes",
      "app/pages/index.vue:3 useRuntimeConfig manual yes",
      "app/pages/index.vue:7 <BaseButton> manual yes",
      "nuxt.config.ts:1 nuxt.config.ts same yes",
      "server/api/a.ts:1 defineEventHandler manual yes",
      "server/api/a.ts:1 server/api/** manual yes",
      "server/api/a.ts:1 useRuntimeConfig manual yes",
    ])
    const hamur = Object.fromEntries(migration.uses.map((use) => [`${use.path} ${use.source}`, use.hamur]))
    expect(hamur["app/pages/index.vue useThing"]).toBe("`useThing` (`#app/composables/use-thing.ts`)")
    expect(hamur["app/pages/index.vue useRuntimeConfig"]).toBe("`useRuntimeConfig` (`@hamur/adapter-vue`)")
    expect(hamur["app/pages/index.vue <BaseButton>"]).toBe("`BaseButton` (`#app/components/base/BaseButton.vue`)")
    expect(hamur["server/api/a.ts useRuntimeConfig"]).toBe("`useRuntimeConfig` (`hamur/server`)")
  })

  test("config keys: through a const, nested, a value that is not a literal, a key and a module that the table lacks", async () => {
    const dir = await tree({
      "nuxt.config.ts": [
        "const config = {",
        "  runtimeConfig: { key: process.env.KEY },",
        '  app: { head: { title: "x" }, rootId: id },',
        "  unknownKey: 1,",
        '  modules: ["@nuxt/image", ["nuxt-unknown", { a: 1 }]],',
        "};",
        "export default config;",
        "",
      ].join("\n"),
    })
    const migration = await readApp(dir, nuxt)
    expect(rows(migration)).toEqual([
      "nuxt.config.ts:1 nuxt.config.ts same yes",
      "nuxt.config.ts:2 runtimeConfig same no",
      "nuxt.config.ts:3 app.head same yes",
      "nuxt.config.ts:3 app.rootId same no",
      "nuxt.config.ts:4 unknownKey none no",
      "nuxt.config.ts:5 @nuxt/image manual no",
      "nuxt.config.ts:5 modules same yes",
      "nuxt.config.ts:5 nuxt-unknown none no",
    ])
    expect(migration.uses.filter((use) => !use.rewrite && use.status === "same").map((use) => use.note)).toEqual([
      "value is not a literal; move it by hand",
      "value is not a literal; move it by hand",
    ])
    expect(migration.uses.find((use) => use.source === "unknownKey")!.note).toBe("not in the migration table")
  })

  test("a config that is no object literal is one manual row", async () => {
    const dir = await tree({ "nuxt.config.ts": "import { make } from './make';\n\nexport default make();\n" })
    const use = (await readApp(dir, nuxt)).uses.find((found) => found.source === "export default")!
    expect([use.lines, use.status, use.note]).toEqual([[3], "manual", "the config is not an object literal"])
  })

  test("an owned dependency without a row is none; another package is not the source's", async () => {
    const dir = await tree({
      "package.json": JSON.stringify(
        { dependencies: { nuxt: "^4.0.0", "@nuxtjs/color-mode": "^3.0.0", zod: "^4.0.0" } },
        null,
        2,
      ),
    })
    expect(rows(await readApp(dir, nuxt))).toEqual([
      "package.json:3 nuxt manual no",
      "package.json:4 @nuxtjs/color-mode none no",
    ])
  })

  test("a symbolic link is listed under Not read and never followed", async () => {
    const outside = await tree({ "secret.ts": "useState();\n" })
    const dir = await tree({ "nuxt.config.ts": "export default defineNuxtConfig({});\n" })
    await mkdir(join(dir, "composables"))
    await symlink(join(outside, "secret.ts"), join(dir, "composables/secret.ts"))
    await symlink(outside, join(dir, "server"), "dir")
    const migration = await readApp(dir, nuxt)
    expect(migration.notRead).toEqual([
      { path: "composables/secret.ts", reason: "a symbolic link" },
      { path: "server", reason: "a symbolic link" },
    ])
    expect(rows(migration)).toEqual([
      "nuxt.config.ts:1 defineNuxtConfig manual yes",
      "nuxt.config.ts:1 nuxt.config.ts same yes",
    ])
    expect(reportText(nuxt, migration)).toEndWith(
      "\n## Not read\n\n- `composables/secret.ts`: a symbolic link\n- `server`: a symbolic link\n",
    )
    expect(await readFile(join(outside, "secret.ts"), "utf8")).toBe("useState();\n")
  })

  test("the report escapes a | in a cell and is the same bytes on a second run", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "server/api/raw.ts": "export default async (event) => readRawBody(event);\n",
    })
    const first = reportText(nuxt, await readApp(dir, nuxt))
    expect(first).toContain(
      "| `readRawBody` | `readBodyBytes` (`hamur/server`) | manual | `server/api/raw.ts:1` | yes | returns `Uint8Array \\| undefined`, not a string; used without an import |",
    )
    expect(reportText(nuxt, await readApp(dir, nuxt))).toBe(first)
  })
})

describe("planApp", () => {
  test("a numbered plugin file moves to app/plugins without its prefix, as a manual row; a name two files would share keeps its prefix", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default defineNuxtConfig({});\n",
      "plugins/01.auth.ts": "export default () => {};\n",
      "plugins/analytics.client.ts": "export default () => {};\n",
      "plugins/3d.ts": "export default () => {};\n",
      "plugins/01.dup.ts": "export default () => {};\n",
      "plugins/02.dup.ts": "export default () => {};\n",
      "app/plugins/05.late.ts": "export default () => {};\n",
    })
    const { migration, changes } = await planApp(dir, nuxt)
    expect(changes.filter((change) => change.path !== "nuxt.config.ts").map(({ path, to }) => [path, to])).toEqual([
      ["app/plugins/05.late.ts", "app/plugins/late.ts"],
      ["plugins/01.auth.ts", "app/plugins/auth.ts"],
      ["plugins/01.dup.ts", "app/plugins/01.dup.ts"],
      ["plugins/02.dup.ts", "app/plugins/02.dup.ts"],
      ["plugins/3d.ts", "app/plugins/3d.ts"],
      ["plugins/analytics.client.ts", "app/plugins/analytics.client.ts"],
    ])
    const use = (path: string) => migration.uses.find((candidate) => candidate.path === path)!
    expect([use("plugins/01.auth.ts").status, use("plugins/01.auth.ts").hamur]).toEqual([
      "manual",
      "`app/plugins/auth.ts`",
    ])
    expect(use("plugins/01.auth.ts").note).toContain("dependsOn")
    expect([use("plugins/3d.ts").status, use("plugins/analytics.client.ts").status]).toEqual(["same", "same"])
    expect(use("plugins/01.dup.ts").note).toContain("it would collide with 02.dup.ts")
    expect(use("plugins/01.dup.ts").hamur).toBe("`app/plugins/01.dup.ts`")
  })

  test("--write leaves a name inside a string, a comment or a template's text byte for byte", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default defineNuxtConfig({});\n",
      "app/composables/label.ts":
        '// useState in a comment\nconst text = "useState in a string";\nexport const useLabel = () => useState("a", () => text);\n',
      "app/pages/index.vue": [
        '<script setup lang="ts">',
        'const label = "NuxtLink and useNuxtApp in a string";',
        "const app = useNuxtApp(); // useNuxtApp in a comment",
        "</script>",
        "",
        "<template>",
        '  <!-- <NuxtLink to="/"> in a comment -->',
        "  <p>NuxtLink and useNuxtApp in the text {{ label }}</p>",
        '  <NuxtLink to="/">Home</NuxtLink>',
        "</template>",
        "",
      ].join("\n"),
    })
    const { changes } = await planApp(dir, nuxt)
    expect(changes.map(({ path, to, after }) => ({ path, to, after }))).toEqual([
      {
        path: "app/composables/label.ts",
        to: "app/composables/label.ts",
        after:
          'import { useState } from "@hamur/adapter-vue";\n\n// useState in a comment\nconst text = "useState in a string";\nexport const useLabel = () => useState("a", () => text);\n',
      },
      {
        path: "app/pages/index.vue",
        to: "app/pages/index.vue",
        after: [
          '<script setup lang="ts">',
          'import { Link, useApp } from "@hamur/adapter-vue";',
          "",
          'const label = "NuxtLink and useNuxtApp in a string";',
          "const app = useApp(); // useNuxtApp in a comment",
          "</script>",
          "",
          "<template>",
          '  <!-- <NuxtLink to="/"> in a comment -->',
          "  <p>NuxtLink and useNuxtApp in the text {{ label }}</p>",
          '  <Link to="/">Home</Link>',
          "</template>",
          "",
        ].join("\n"),
      },
      {
        path: "nuxt.config.ts",
        to: "hamur.config.ts",
        after: 'import { defineConfig } from "hamur";\n\nexport default defineConfig({});\n',
      },
    ])
  })

  test("createError's statusCode and statusMessage and a NuxtLink's href and noPrefetch are rewritten with no row naming them", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "pages/index.vue":
        '<script setup lang="ts">\nthrow createError({ statusCode: 404, statusMessage: "Gone" });\n</script>\n\n<template>\n  <NuxtLink href="/a" noPrefetch>A</NuxtLink>\n  <NuxtLink to="/b" href="/c">B</NuxtLink>\n</template>\n',
      "server/api/x.ts": "export default () => {\n  throw createError({ statusCode: 418 });\n};\n",
    })
    const { changes } = await planApp(dir, nuxt)
    const after = (path: string) => changes.find((change) => change.path === path)!.after
    expect(after("pages/index.vue")).toContain('createError({ status: 404, statusText: "Gone" })')
    expect(after("pages/index.vue")).toContain('<Link to="/a" :prefetch="false">A</Link>')
    expect(after("pages/index.vue")).toContain('<Link to="/b" href="/c">B</Link>')
    expect(after("server/api/x.ts")).toContain("createError({ status: 418 })")
  })

  test("the href of a next/link Link is written to", async () => {
    const dir = await tree({
      "package.json": JSON.stringify({ dependencies: { next: "^15.0.0" } }),
      "pages/index.tsx": 'import Link from "next/link";\nexport default () => <Link href="/a">A</Link>;\n',
    })
    const { changes } = await planApp(dir, next)
    expect(changes.find((change) => change.path === "pages/index.tsx")!.after).toContain('<Link to="/a">A</Link>')
  })

  test("a move whose target exists is not made, and its row says so", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "pages/index.vue": "<template><p>Old</p></template>\n",
      "app/pages/index.vue": "<template><p>New</p></template>\n",
    })
    const { migration, changes } = await planApp(dir, nuxt)
    expect(rows(migration)).toEqual(["nuxt.config.ts:1 nuxt.config.ts same yes", "pages/index.vue:1 pages/** same no"])
    expect(migration.uses[1]!.note).toBe("app/pages/index.vue already exists; move it by hand")
    expect(changes.map(({ path, to }) => `${path} ${to}`)).toEqual(["nuxt.config.ts hamur.config.ts"])
  })
})

test("componentName gives Nuxt's name of a component file", () => {
  expect(["MovieCard", "base/Button", "base/BaseButton", "base/index", "the-header"].map(componentName)).toEqual([
    "MovieCard",
    "BaseButton",
    "BaseButton",
    "Base",
    "TheHeader",
  ])
})

test("planFixes runs each fix over the files below the roots, counts a use per edit and lists the uses left", async () => {
  const dir = await tree({
    "app/a.ts": "export const a = 1;\nexport const b = 1;\n",
    "other/c.ts": "export const c = 1;\n",
  })
  const plan = await planFixes(dir, ["app"], [], {
    "one-to-two": (file) => ({
      edits: [...file.source.matchAll(/= 1/g)].map((found) => ({
        start: found.index,
        end: found.index + 3,
        text: "= 2",
      })),
      left: [{ at: 0, reason: "left" }],
    }),
  })
  expect(plan.changes.map(({ path, after }) => [path, after])).toEqual([
    ["app/a.ts", "export const a = 2;\nexport const b = 2;\n"],
  ])
  expect(plan.fixed).toEqual([{ id: "one-to-two", uses: 2, files: 1 }])
  expect(plan.left).toEqual([{ path: "app/a.ts", line: 1, id: "one-to-two", reason: "left" }])
})

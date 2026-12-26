import { afterAll, describe, expect, test } from "bun:test"
import { mkdir, mkdtemp, readdir, readFile, rm, symlink, writeFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { dirname, join } from "node:path"
import {
  checkPlan,
  componentName,
  planApp,
  planDiff,
  planFixes,
  readApp,
  reportText,
  writeLine,
  writePlan,
  type Migration,
} from "./engine.ts"
import { next } from "./next.ts"
import type { MigrationSource } from "./types.ts"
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
      "nuxt.config.ts:2 runtimeConfig manual no",
      "nuxt.config.ts:3 app.head same yes",
      "nuxt.config.ts:3 app.rootId same no",
      "nuxt.config.ts:4 unknownKey none no",
      "nuxt.config.ts:5 @nuxt/image manual yes",
      "nuxt.config.ts:5 modules same yes",
      "nuxt.config.ts:5 nuxt-unknown none yes",
    ])
    expect(migration.uses.filter((use) => !use.rewrite && use.status === "same").map((use) => use.note)).toEqual([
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
        after: 'import { defineConfig } from "hamur";\n\nexport default defineConfig(() => ({}));\n',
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

  test("defineEventHandler imported from nuxt/server becomes defineHandler of hamur/server, and the route is written", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "server/api/item.ts":
        "import { defineEventHandler, getQuery } from 'nuxt/server'\n\nexport default defineEventHandler((event) => getQuery(event))\n",
      "server/api/other.get.ts":
        "import { defineEventHandler as handler } from 'nuxt/server'\n\nexport default handler(() => ({ a: 1 }))\n",
    })
    const { migration, changes } = await planApp(dir, nuxt)
    const after = (path: string) => changes.find((change) => change.path === path)!.after
    expect(after("server/api/item.ts")).toBe(
      `import { defineHandler, getQuery } from 'hamur/server'\n\nexport const apiItem = defineHandler({ route: "/api/item", method: "*", raw: true, handler: (_, { event }) => getQuery(event) })\n`,
    )
    expect(after("server/api/other.get.ts")).toContain("import { defineHandler as handler } from 'hamur/server'")
    expect(after("server/api/other.get.ts")).toContain("export const getApiOther = handler({")
    expect(after("server/index.ts")).toBe(
      'export { apiItem } from "./api/item.ts";\nexport { getApiOther } from "./api/other.get.ts";\n',
    )
    expect(rows(migration).filter((row) => row.includes("defineEventHandler"))).toEqual([
      "server/api/item.ts:1 defineEventHandler manual yes",
      "server/api/other.get.ts:1 defineEventHandler manual yes",
    ])
  })

  test("a .connect or .trace route file stays as it is, and its row says to delete it", async () => {
    const source = "export default defineEventHandler((event) => getQuery(event));\n"
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "server/api/a.trace.ts": source,
      "server/routes/[id].connect.mjs": source,
      "server/api/b.trace.get.ts": source,
    })
    const { migration, changes } = await planApp(dir, nuxt)
    expect(changes.map((change) => change.path)).toEqual([
      "nuxt.config.ts",
      "server/api/b.trace.get.ts",
      "server/index.ts",
    ])
    for (const path of ["server/api/a.trace.ts", "server/routes/[id].connect.mjs"]) {
      const uses = migration.uses.filter((use) => use.path === path)
      expect(uses.map((use) => use.rewrite)).toEqual(uses.map(() => false))
      expect(uses.find((use) => use.status === "none")?.note).toBe(
        "CONNECT and TRACE cannot be a route's method: Hamur answers them with 501; delete this file",
      )
    }
  })

  test("a config key and a module with no Hamur counterpart leave the config, a module with one is imported, and css stays", async () => {
    const dir = await tree({
      "nuxt.config.ts": [
        "export default defineNuxtConfig({",
        '  modules: ["@nuxt/eslint", "@nuxt/ui", "@nuxt/image", ["@nuxt/image", { a: 1 }], "nuxt-unknown", "@vueuse/nuxt"],',
        '  css: ["~/assets/main.css"],',
        "  ui: { colors: { primary: 'green' } },",
        '  compatibilityDate: "2026-06-30",',
        "  eslint: { config: { stylistic: true } },",
        "  ssr: false,",
        "})",
        "",
      ].join("\n"),
    })
    const { migration, changes } = await planApp(dir, nuxt)
    expect(changes.find((change) => change.to === "hamur.config.ts")!.after).toBe(
      [
        'import image from "@hamur/image";',
        'import { defineConfig } from "hamur";',
        "",
        "export default defineConfig(() => ({",
        "  use: [image()],",
        '  css: ["~/assets/main.css"],',
        "  ssr: false,",
        "}))",
        "",
      ].join("\n"),
    )
    expect(
      rows(migration)
        .filter((row) => row.startsWith("nuxt.config.ts"))
        .sort(),
    ).toEqual([
      "nuxt.config.ts:1 defineNuxtConfig manual yes",
      "nuxt.config.ts:1 nuxt.config.ts same yes",
      "nuxt.config.ts:2 @nuxt/eslint none yes",
      "nuxt.config.ts:2 @nuxt/image manual yes",
      "nuxt.config.ts:2 @nuxt/ui none yes",
      "nuxt.config.ts:2 @vueuse/nuxt none yes",
      "nuxt.config.ts:2 modules same yes",
      "nuxt.config.ts:2 nuxt-unknown none yes",
      "nuxt.config.ts:3 css manual no",
      "nuxt.config.ts:4 ui none yes",
      "nuxt.config.ts:5 compatibilityDate none yes",
      "nuxt.config.ts:6 eslint none yes",
      "nuxt.config.ts:7 ssr same yes",
    ])
  })

  test("a modules list that only holds modules with no counterpart is removed, and a CommonJS config keeps its strings", async () => {
    const dir = await tree({
      "nuxt.config.ts": 'export default defineNuxtConfig({\n  modules: ["@nuxt/ui"],\n  ssr: false,\n})\n',
    })
    expect((await planApp(dir, nuxt)).changes.find((change) => change.to === "hamur.config.ts")!.after).toBe(
      'import { defineConfig } from "hamur";\n\nexport default defineConfig(() => ({\n  ssr: false,\n}))\n',
    )
    const cjs = await tree({ "nuxt.config.js": 'module.exports = { modules: ["@nuxt/image"] }\n' })
    const plan = await planApp(cjs, nuxt)
    expect(plan.changes).toEqual([])
    expect(rows(plan.migration)).toEqual([
      "nuxt.config.js:1 @nuxt/image manual no",
      "nuxt.config.js:1 modules same yes",
    ])
  })

  test("the names Nuxt imports from Vue are imported, and h only when called", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "pages/index.vue": [
        '<script setup lang="ts">',
        'const card = resolveComponent("UCard");',
        'const box = useTemplateRef<HTMLElement>("box");',
        'const node = h(card, { id: "a" });',
        "const items = [1, 2].map((n) => ({ h: n, hours: n }));",
        "const view = { h: 1 };",
        "</script>",
        "",
        '<template><div ref="box" /></template>',
        "",
      ].join("\n"),
    })
    const { migration, changes } = await planApp(dir, nuxt)
    expect(rows(migration).filter((row) => /resolveComponent|useTemplateRef| h /.test(row))).toEqual([
      "pages/index.vue:2 resolveComponent manual yes",
      "pages/index.vue:3 useTemplateRef manual yes",
      "pages/index.vue:4 h manual yes",
    ])
    expect(changes.find((change) => change.to === "app/pages/index.vue")!.after).toContain(
      'import { h, resolveComponent, useTemplateRef } from "vue";',
    )
  })

  test("a name a module adds is reported with where it is used when the app depends on that module", async () => {
    const files = {
      "nuxt.config.ts": "export default {};\n",
      "app/pages/index.vue":
        '<script setup lang="ts">\nimport { breakpointsTailwind } from "@vueuse/core";\nconst toast = useToast();\nconst mode = useColorMode();\nconst breakpoints = useBreakpoints(breakpointsTailwind);\ndefineShortcuts({});\n</script>\n',
    }
    const used = await tree({
      ...files,
      "package.json": JSON.stringify({
        dependencies: { nuxt: "^4.0.0", "@nuxt/ui": "^4.0.0", "@vueuse/nuxt": "^14.0.0" },
      }),
    })
    const { migration, changes } = await planApp(used, nuxt)
    expect(rows(migration).filter((row) => row.startsWith("app/pages"))).toEqual([
      "app/pages/index.vue:3 useToast none no",
      "app/pages/index.vue:4 useColorMode none no",
      "app/pages/index.vue:5 useBreakpoints manual yes",
      "app/pages/index.vue:6 defineShortcuts none no",
    ])
    expect(changes.find((change) => change.path === "app/pages/index.vue")!.after).toContain(
      'import { breakpointsTailwind, useBreakpoints } from "@vueuse/core";',
    )
    const plain = await tree({ ...files, "package.json": JSON.stringify({ dependencies: { nuxt: "^4.0.0" } }) })
    expect(rows(await readApp(plain, nuxt)).filter((row) => row.startsWith("app/pages"))).toEqual([])
    const own = await tree({
      ...files,
      "package.json": JSON.stringify({ dependencies: { nuxt: "^4.0.0", "@nuxt/ui": "^4.0.0" } }),
      "app/composables/useToast.ts": "export const useToast = () => 1;\n",
    })
    expect(rows(await readApp(own, nuxt)).filter((row) => row.includes(" useToast "))).toEqual([
      "app/pages/index.vue:3 useToast manual yes",
    ])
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

  test("a script that does not parse is under Not read with no use, and --write neither edits nor moves it", async () => {
    const broken = '<script setup lang="ts">\nconst a = {\nconst app = useNuxtApp();\n</script>\n'
    const dir = await tree({ "nuxt.config.ts": "export default {};\n", "pages/broken.vue": broken })
    const plan = await planApp(dir, nuxt)
    expect(plan.migration.notRead).toEqual([
      {
        path: "pages/broken.vue",
        reason: "its code could not be told apart from its strings and comments; rewrite it by hand",
      },
    ])
    expect(rows(plan.migration)).toEqual(["nuxt.config.ts:1 nuxt.config.ts same yes"])
    expect(reportText(nuxt, plan.migration)).toEndWith(
      "\n## Not read\n\n- `pages/broken.vue`: its code could not be told apart from its strings and comments; rewrite it by hand\n",
    )
    expect(plan.changes.map(({ path, to }) => `${path} ${to}`)).toEqual(["nuxt.config.ts hamur.config.ts"])
    await checkPlan(dir, dir, plan)
    await writePlan(dir, plan)
    expect(await readFile(join(dir, "pages/broken.vue"), "utf8")).toBe(broken)
  })

  test("an element that keeps its name is renamed at both tags", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "app/pages/index.vue": "<template>\n  <client-only><p>x</p></client-only>\n</template>\n",
    })
    const plan = await planApp(dir, nuxt)
    expect(plan.changes.find((change) => change.path === "app/pages/index.vue")?.after).toContain(
      "<ClientOnly><p>x</p></ClientOnly>",
    )
  })

  test("a write that fails for another reason than a taken target keeps its own error", async () => {
    const dir = await tree({})
    const to = "a".repeat(300)
    await expect(writePlan(dir, { changes: [{ path: "a", to, before: undefined, after: "x" }] })).rejects.toThrow(
      "ENAMETOOLONG",
    )
  })

  test("a global middleware at the root moves into app/ and is told to be registered; a quoted middleware key is rewritten", async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "middleware/auth.global.ts": "export default defineNuxtRouteMiddleware(() => {});\n",
      "pages/index.vue": '<script setup lang="ts">\ndefinePageMeta({ "middleware": "locale" });\n</script>\n',
    })
    const plan = await planApp(dir, nuxt)
    expect(plan.changes.map(({ to }) => to)).toContain("app/middleware/auth.global.ts")
    expect(
      rows(plan.migration).some((row) => row.startsWith("middleware/auth.global.ts:1 middleware/*.global.* manual")),
    ).toBe(true)
    expect(plan.changes.find(({ path }) => path === "pages/index.vue")?.after).toContain('"middleware": [locale]')
  })

  test('a .vue file whose <script setup lang="tsx"> renders an element is rewritten and passes the parse check', async () => {
    const dir = await tree({
      "nuxt.config.ts": "export default {};\n",
      "app/pages/index.vue":
        '<script setup lang="tsx">\nconst app = useNuxtApp();\nconst view = <p class="a">useNuxtApp in the text</p>;\n</script>\n\n<template>\n  <component :is="view" />\n</template>\n',
    })
    const plan = await planApp(dir, nuxt)
    expect(rows(plan.migration).filter((row) => row.includes("useNuxtApp"))).toEqual([
      "app/pages/index.vue:2 useNuxtApp manual yes",
    ])
    await checkPlan(dir, dir, plan)
    expect(plan.changes.find((change) => change.path === "app/pages/index.vue")?.after).toBe(
      '<script setup lang="tsx">\nimport { useApp } from "@hamur/adapter-vue";\n\nconst app = useApp();\nconst view = <p class="a">useNuxtApp in the text</p>;\n</script>\n\n<template>\n  <component :is="view" />\n</template>\n',
    )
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

describe("delete and binary move", () => {
  const source: MigrationSource = {
    id: "nuxt",
    name: "Old",
    config: ["old.config.js"],
    packages: [],
    dirs: ["src"],
    skip: [],
    assets: {
      extensions: [".png"],
      to: (path) => (path.startsWith("assets/") ? `public/${path.slice(7)}` : undefined),
    },
    specifiers: /^$/,
    rows: [
      {
        match: { kind: "file", glob: "old.config.js" },
        hamur: "–",
        status: "same",
        rewrite: { kind: "delete" },
      },
    ],
  }
  const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0xff, 0xfe, 0x80, 0x0a, 0x0d])

  test("a config file is deleted and a PNG moves byte for byte, the empty folder going with it", async () => {
    const dir = await tree({ "old.config.js": "export default {};\n", "package.json": "{}\n" })
    await mkdir(join(dir, "src/assets"), { recursive: true })
    await writeFile(join(dir, "src/assets/logo.png"), PNG)
    const noted = { ...source, dirs: ["src", "assets"] }
    await mkdir(join(dir, "assets/icons"), { recursive: true })
    await writeFile(join(dir, "assets/icons/a.png"), PNG)
    const plan = await planApp(dir, noted)
    expect(plan.changes).toEqual([
      { path: "assets/icons/a.png", to: "public/icons/a.png", after: "", binary: true },
      { path: "old.config.js", to: "old.config.js", before: "export default {};\n", after: "", remove: true },
    ])
    expect(writeLine(plan)).toBe("Rewrote 0 files, moved 1, deleted 1; 0 uses are left to do")
    expect(planDiff(plan)).toEqual([
      "--- assets/icons/a.png",
      "+++ public/icons/a.png",
      "Binary file moved as it is",
      "--- old.config.js",
      "+++ /dev/null",
      "@@ -1,1 +0,0 @@",
      "-export default {};",
    ])
    await checkPlan(dir, dir, plan)
    expect(await readFile(join(dir, "old.config.js"), "utf8")).toBe("export default {};\n")
    await writePlan(dir, plan)
    expect(new Uint8Array(await readFile(join(dir, "public/icons/a.png")))).toEqual(PNG)
    expect((await readdir(dir)).sort()).toEqual(["package.json", "public", "src"])
  })

  test("a move whose target exists is not made and the report names both paths", async () => {
    const dir = await tree({ "old.config.js": "", "public/a.png": "mine" })
    await mkdir(join(dir, "assets"), { recursive: true })
    await writeFile(join(dir, "assets/a.png"), PNG)
    const plan = await planApp(dir, { ...source, dirs: ["assets"] })
    expect(plan.changes.map((change) => change.path)).toEqual(["old.config.js"])
    expect(plan.migration.notRead).toEqual([
      { path: "assets/a.png", reason: "public/a.png exists; move assets/a.png by hand or remove public/a.png" },
    ])
  })
})

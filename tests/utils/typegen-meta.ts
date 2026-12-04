import { expect, test } from "bun:test"
import { mkdir, rm } from "node:fs/promises"
import { dirname, join } from "node:path"
import { badLines, errorLines, type TypegenFixture } from "./typegen.ts"

const REPO = join(import.meta.dir, "../..")

const HEADER = [
  `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
  `const same = <_T extends true>() => {};`,
]

const LAYOUTS: Record<string, { extension: string; source: string }> = {
  jsx: {
    extension: "tsx",
    source: `export default function Layout(props: { children?: unknown }) {\n  return props.children ?? null;\n}\n`,
  },
  html: {
    extension: "ts",
    source: `export default (props: { children?: unknown }) => String(props.children ?? "");\n`,
  },
  vue: { extension: "vue", source: `<template>\n  <slot />\n</template>\n` },
  svelte: {
    extension: "svelte",
    source: `<script lang="ts">\n  let { children } = $props();\n</script>\n\n{@render children?.()}\n`,
  },
}

const MIDDLEWARE = `import { defineRouteMiddleware } from "hamur/app";\nexport default defineRouteMiddleware(() => {});\n`

const META_LINES = [
  `import { defineRouteMiddleware, type PageMeta, type HamurLayouts } from "hamur/app";`,
  `import auth from "./middleware/auth.ts";`,
  ...HEADER,
  `const inline = defineRouteMiddleware(() => {});`,
  `declare const picked: keyof HamurLayouts;`,
  `declare const name: string;`,
  `export const admin = { layout: "admin" } satisfies PageMeta;`,
  `export const none = { layout: false, other: 1 } satisfies PageMeta;`,
  `export const either = { layout: Math.random() > 1 ? "admin" : "default" } satisfies PageMeta;`,
  `export const chosen = { layout: picked } satisfies PageMeta;`,
  `export const imported = { middleware: [auth, inline] } satisfies PageMeta;`,
  `export const one = { middleware: auth } satisfies PageMeta;`,
  `export const arrow = { middleware: (to) => to.path !== "/" } satisfies PageMeta;`,
  `same<Equal<keyof HamurLayouts, "admin" | "default">>();`,
  `export const typo = { layout: "admn" } satisfies PageMeta; // BAD`,
  `export const loose = { layout: name } satisfies PageMeta; // BAD`,
  `export const named = { middleware: "auth" } satisfies PageMeta; // BAD`,
  `export const listed = { middleware: [auth, "auth"] } satisfies PageMeta; // BAD`,
  "",
]

const PAGE_META_LINES = [
  `import { useRoute } from "@hamur/adapter-LIBRARY";`,
  `import type { PageMeta } from "hamur/app";`,
  ...HEADER,
  `declare module "hamur/app" {`,
  `  interface HamurPageMeta {`,
  `    title: string;`,
  `  }`,
  `}`,
  `export function check() {`,
  `  const title = READ(useRoute()).matched[0]!.meta.title;`,
  `  same<Equal<typeof title, string | undefined>>();`,
  `  const merged = READ(useRoute()).meta.title;`,
  `  same<Equal<typeof merged, string | undefined>>();`,
  `  return title;`,
  `}`,
  `export const home = { title: "Home", layout: "admin" } satisfies PageMeta;`,
  `export const typo = { title: "Home", layou: "alt" } satisfies PageMeta; // BAD`,
  `export const untitled = { layout: "admin" } satisfies PageMeta; // BAD`,
  "",
]

const STATE_LINES = [
  `import { clearState, useAsyncData, useLazyAsyncData, useState } from "@hamur/adapter-LIBRARY";`,
  `import { defineState } from "hamur/app";`,
  ...HEADER,
  `interface User {`,
  `  name: string;`,
  `}`,
  `const userState = defineState<User | null>("user", () => null);`,
  `const countState = defineState("count", () => 0);`,
  `const maybeState = defineState<User>("maybe");`,
  `export function check() {`,
  `  const user = VALUE(useState(userState));`,
  `  same<Equal<typeof user, User | null>>();`,
  `  const count = VALUE(useState(countState));`,
  `  same<Equal<typeof count, number>>();`,
  `  const maybe = VALUE(useState(maybeState));`,
  `  same<Equal<typeof maybe, User | undefined>>();`,
  `  const named = VALUE(useState("named", 1));`,
  `  same<Equal<typeof named, number>>();`,
  `  return [user, count, maybe, named];`,
  `}`,
  `export const clearKey = () => clearState(userState);`,
  `export const clearList = () => clearState([userState, "named"]);`,
  `export function unset() { const maybe = VALUE(useState(maybeState)); return maybe.name; } // BAD`,
  `export const mismatched = () => useState<string>(userState); // BAD`,
  `export const extra = () => useState(userState, () => null); // BAD`,
  `export const keyless = () => useState(() => 0); // BAD`,
  `export const keylessData = () => useAsyncData(async () => 1); // BAD`,
  `export const keylessLazy = () => useLazyAsyncData(async () => 1, { server: false }); // BAD`,
  "",
]

/**
 * Once typegen names the layouts, `meta.layout` takes those names; `meta.middleware` takes an imported or inline
 * function or an array of them, and a middleware name is a type error; an app's `HamurPageMeta` types `matched[].meta` and
 * closes `PageMeta` to its keys; `useState(defineState<T>(…))` gives `T` and a string key keeps working, and a call of
 * `useState`, `useAsyncData` or `useLazyAsyncData` without a key fails. Each wrong line fails.
 * `read` turns `useRoute()` into the route, `value` turns `useState(…)` into its value.
 */
export function metaNamesTest(
  fixture: TypegenFixture,
  library: string,
  form: keyof typeof LAYOUTS,
  read: (call: string) => string,
  value: (call: string) => string,
): void {
  test(`${library}'s meta takes the typegen layout names and imported middleware, a middleware name fails, HamurPageMeta types meta, useState reads a defineState key, and a call without a key fails`, async () => {
    const root = fixture.root()
    const layout = LAYOUTS[form]!
    const added: Record<string, string> = {
      [`app/layouts/default.${layout.extension}`]: layout.source,
      [`app/layouts/admin.${layout.extension}`]: layout.source,
      "app/middleware/auth.ts": MIDDLEWARE,
    }
    for (const [path, content] of Object.entries(added)) {
      await mkdir(dirname(join(root, path)), { recursive: true })
      await Bun.write(join(root, path), content)
    }
    const typegen = () => fixture.run([process.execPath, join(REPO, "packages/hamur/bin/hamur.ts"), "typegen", root])
    try {
      expect((await typegen()).code).toBe(0)
      const fill = (lines: string[]) =>
        lines
          .map((line) =>
            line
              .replaceAll("LIBRARY", library)
              .replace(/READ\((useRoute\(\))\)/g, (_, call: string) => read(call))
              .replace(/VALUE\((useState\([^;]*\))\);/g, (_, call: string) => `${value(call)};`),
          )
          .join("\n")
      const metaFile = "app/meta-names.ts"
      const stateFile = "app/state-key.ts"
      const meta = fill(META_LINES)
      const state = fill(STATE_LINES)
      await Bun.write(join(root, metaFile), meta)
      await Bun.write(join(root, stateFile), state)
      const first = await fixture.tsc()
      await rm(join(root, metaFile))
      await rm(join(root, stateFile))
      expect(errorLines(first.stdout, metaFile)).toEqual(badLines(meta))
      expect(errorLines(first.stdout, stateFile)).toEqual(badLines(state))
      expect(
        first.stdout
          .split("\n")
          .filter((line) => /error TS/.test(line) && !line.startsWith(metaFile) && !line.startsWith(stateFile)),
      ).toEqual([])

      const pageMetaFile = "app/page-meta.ts"
      const pageMeta = fill(PAGE_META_LINES)
      await Bun.write(join(root, pageMetaFile), pageMeta)
      const second = await fixture.tsc()
      await rm(join(root, pageMetaFile))
      expect(errorLines(second.stdout, pageMetaFile)).toEqual(badLines(pageMeta))
      expect(
        second.stdout.split("\n").filter((line) => /error TS/.test(line) && !line.startsWith(pageMetaFile)),
      ).toEqual([])
    } finally {
      for (const path of Object.keys(added)) await rm(join(root, path), { force: true })
      expect((await typegen()).code).toBe(0)
    }
  }, 240_000)
}

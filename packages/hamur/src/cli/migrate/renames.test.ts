import { expect, test } from "bun:test"
import { applyEdits } from "../../build/source-scan.ts"
import { sourceFile } from "./engine.ts"
import { createErrorKeys, nextLinkHref, nuxtLinkProps } from "./renames.ts"
import type { FixResult } from "./types.ts"

function apply(fix: (file: ReturnType<typeof sourceFile>) => FixResult, path: string, source: string): string {
  return applyEdits(source, fix(sourceFile(path, source)).edits)
}

test("createErrorKeys: statusCode and statusMessage of the literal become status and statusText, a shorthand keeps its value", () => {
  const source =
    'const statusCode = 404;\nthrow createError({ statusCode, statusMessage: "Gone" });\nthrow createError({ "statusCode": 410, data: { statusCode: 1 } });\nthrow createError({\n  // why\n  statusCode: 404,\n  statusMessage: "x",\n});\n'
  expect(apply(createErrorKeys, "server/a.ts", source)).toBe(
    'const statusCode = 404;\nthrow createError({ status: statusCode, statusText: "Gone" });\nthrow createError({ "status": 410, data: { statusCode: 1 } });\nthrow createError({\n  // why\n  status: 404,\n  statusText: "x",\n});\n',
  )
})

test("createErrorKeys: strings, comments, spreads, computed keys, other callees and a literal that has the new key are untouched", () => {
  const source =
    '// createError({ statusCode: 1 })\nconst text = "createError({ statusCode: 1 })";\nother({ statusCode: 2 });\ncreateError({ ...base, ["statusCode"]: 3 });\ncreateError(options);\ncreateError({ status: 500, statusCode: 500, statusMessage: "a", statusText: "b" });\n'
  expect(apply(createErrorKeys, "app/a.ts", source)).toBe(source)
})

test("createErrorKeys: a createError in a .vue script block is rewritten and its template text is not", () => {
  const source =
    '<script setup lang="ts">\nthrow createError({ statusCode: 404 });\n</script>\n\n<template><p>createError({ statusCode: 1 })</p></template>\n'
  expect(apply(createErrorKeys, "pages/a.vue", source)).toBe(
    '<script setup lang="ts">\nthrow createError({ status: 404 });\n</script>\n\n<template><p>createError({ statusCode: 1 })</p></template>\n',
  )
})

test('nuxtLinkProps: href becomes to and a bare noPrefetch becomes :prefetch="false" on a NuxtLink, with any prefix', () => {
  const source =
    '<template>\n  <NuxtLink href="/a" noPrefetch>A</NuxtLink>\n  <nuxt-link :href="path" no-prefetch />\n  <NuxtLink v-bind:href="p">C</NuxtLink>\n</template>\n'
  expect(apply(nuxtLinkProps, "pages/a.vue", source)).toBe(
    '<template>\n  <NuxtLink to="/a" :prefetch="false">A</NuxtLink>\n  <nuxt-link :to="path" :prefetch="false" />\n  <NuxtLink v-bind:to="p">C</NuxtLink>\n</template>\n',
  )
})

test("nuxtLinkProps: a tag with to or prefetch, a bound noPrefetch, another tag and a comment are left", () => {
  const source =
    '<template>\n  <NuxtLink to="/a" href="/b">A</NuxtLink>\n  <NuxtLink href="/c" noPrefetch prefetch>C</NuxtLink>\n  <NuxtLink :no-prefetch="off">D</NuxtLink>\n  <a href="/e" noPrefetch>E</a>\n  <!-- <NuxtLink href="/f"> -->\n</template>\n'
  expect(apply(nuxtLinkProps, "pages/a.vue", source)).toBe(
    '<template>\n  <NuxtLink to="/a" href="/b">A</NuxtLink>\n  <NuxtLink to="/c" noPrefetch prefetch>C</NuxtLink>\n  <NuxtLink :no-prefetch="off">D</NuxtLink>\n  <a href="/e" noPrefetch>E</a>\n  <!-- <NuxtLink href="/f"> -->\n</template>\n',
  )
})

test("nextLinkHref: href of the Link imported from next/link becomes to; another Link is untouched", () => {
  const source =
    'import Link from "next/link";\nimport Other from "./link";\nexport const a = <Link href="/a">A</Link>;\nexport const b = <Other href="/b">B</Other>;\nexport const c = <p>{\'<Link href="/c">\'}</p>;\nexport const d = <Link to="/d" href="/e" />;\n'
  expect(apply(nextLinkHref, "pages/a.tsx", source)).toBe(
    'import Link from "next/link";\nimport Other from "./link";\nexport const a = <Link to="/a">A</Link>;\nexport const b = <Other href="/b">B</Other>;\nexport const c = <p>{\'<Link href="/c">\'}</p>;\nexport const d = <Link to="/d" href="/e" />;\n',
  )
})

test("nextLinkHref: a Link in a string is left, also after a closing tag on its line", () => {
  const source =
    'import Link from "next/link";\nexport const a = <p><b>x</b><Link href="/a">A</Link>{\'<Link href="/c">\'}</p>;\n'
  expect(apply(nextLinkHref, "app/a.tsx", source)).toBe(
    'import Link from "next/link";\nexport const a = <p><b>x</b><Link to="/a">A</Link>{\'<Link href="/c">\'}</p>;\n',
  )
})

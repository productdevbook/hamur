import { expect, test } from "bun:test"
import { rm } from "node:fs/promises"
import { join } from "node:path"
import { badLines, errorLines, SVELTE_CHECK, type LinkForm, type TypegenFixture } from "./typegen.ts"

const ROUTE_NAME_LINES = [
  `import { useRoute, type RouteValue } from "@hamur/adapter-LIBRARY";`,
  `import type { Accessor } from "solid-js";`,
  `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
  `const same = <_T extends true>() => {};`,
  `export function ok() {`,
  `  const post = READ(useRoute("blog-slug"));`,
  `  const slug: string = post.params.slug;`,
  `  if (post.name === "blog-slug") same<Equal<typeof post.params.slug, string>>();`,
  `  const path: string[] = READ(useRoute("docs-path")).params.path;`,
  `  const typed: string[] = READ(useRoute<"docs-path">()).params.path;`,
  `  const any = READ(useRoute());`,
  `  same<Equal<typeof any, RouteValue>>();`,
  `  same<Equal<ReturnType<typeof useRoute>, EXPECTED>>();`,
  `  const union = READ(useRoute(Math.random() > 1 ? "blog-slug" : "docs-path"));`,
  `  return [slug, path, typed, any, union];`,
  `}`,
  `export const maybe = () => READ(useRoute(Math.random() > 1 ? "index" : undefined)); // BAD`,
  `export const wrongName = () => READ(useRoute("nope")); // BAD`,
  `export const wrongParam = (): number => READ(useRoute("blog-slug")).params.slug; // BAD`,
  `export const wrongType = (): string => READ(useRoute<"docs-path">()).params.path; // BAD`,
  "",
]

const CUSTOM_LINKS: Record<LinkForm, { consumer: string; files(library: string): Record<string, string> }> = {
  jsx: {
    consumer: "app/custom-links.tsx",
    files: (library) => ({
      "app/custom-links.tsx": [
        `import { Link } from "@hamur/adapter-${library}";`,
        `import type { LinkTarget } from "hamur/app";`,
        `export function NavItem<T extends string>(props: { to: LinkTarget<T> }) {`,
        `  return <Link to={props.to}>item</Link>;`,
        `}`,
        `export const menu = (`,
        `  <nav>`,
        `    <NavItem to="/blog/a?x=1#c" />`,
        `    <NavItem to="https://example.com" />`,
        `    <NavItem to="about" />`,
        `    <NavItem to={{ name: "blog-slug", params: { slug: "a" } }} />`,
        `    <NavItem to="/blgo/a" /> {/* BAD */}`,
        `    <NavItem to={{ name: "nope" }} /> {/* BAD */}`,
        `  </nav>`,
        `);`,
        "",
      ].join("\n"),
    }),
  },
  html: {
    consumer: "app/custom-links.ts",
    files: () => ({
      "app/custom-links.ts": [
        `import { Link } from "@hamur/adapter-html";`,
        `import type { LinkTarget } from "hamur/app";`,
        `export function navItem<T extends string>(props: { to: LinkTarget<T> }) {`,
        `  return Link({ to: props.to, children: "item" });`,
        `}`,
        `export const menu = [`,
        `  navItem({ to: "/blog/a?x=1#c" }),`,
        `  navItem({ to: "https://example.com" }),`,
        `  navItem({ to: "about" }),`,
        `  navItem({ to: { name: "blog-slug", params: { slug: "a" } } }),`,
        `  navItem({ to: "/blgo/a" }), // BAD`,
        `  navItem({ to: { name: "nope" } }), // BAD`,
        `];`,
        "",
      ].join("\n"),
    }),
  },
  vue: {
    consumer: "app/custom-links.vue",
    files: () => ({
      "app/NavItem.vue": [
        `<script setup lang="ts" generic="T extends string">`,
        `import { Link } from "@hamur/adapter-vue";`,
        `import type { LinkTarget } from "hamur/app";`,
        `defineProps<{ to: LinkTarget<T> }>();`,
        `</script>`,
        ``,
        `<template>`,
        `  <Link :to="to">item</Link>`,
        `</template>`,
        "",
      ].join("\n"),
      "app/custom-links.vue": [
        `<script setup lang="ts">`,
        `import NavItem from "./NavItem.vue";`,
        `</script>`,
        ``,
        `<template>`,
        `  <nav>`,
        `    <NavItem to="/blog/a?x=1#c" />`,
        `    <NavItem to="https://example.com" />`,
        `    <NavItem to="about" />`,
        `    <NavItem :to="{ name: 'blog-slug', params: { slug: 'a' } }" />`,
        `    <NavItem to="/blgo/a" /> <!-- BAD -->`,
        `    <NavItem :to="{ name: 'nope' }" /> <!-- BAD -->`,
        `  </nav>`,
        `</template>`,
        "",
      ].join("\n"),
    }),
  },
  svelte: {
    consumer: "app/custom-links.svelte",
    files: () => ({
      "app/NavItem.svelte": [
        `<script lang="ts" generics="T extends string">`,
        `  import { Link } from "@hamur/adapter-svelte";`,
        `  import type { LinkTarget } from "hamur/app";`,
        `  const { to }: { to: LinkTarget<T> } = $props();`,
        `</script>`,
        ``,
        `<Link {to}>item</Link>`,
        "",
      ].join("\n"),
      "app/custom-links.svelte": [
        `<script lang="ts">`,
        `  import NavItem from "./NavItem.svelte";`,
        `</script>`,
        ``,
        `<nav>`,
        `  <NavItem to="/blog/a?x=1#c" />`,
        `  <NavItem to="https://example.com" />`,
        `  <NavItem to="about" />`,
        `  <NavItem to={{ name: "blog-slug", params: { slug: "a" } }} />`,
        `  <NavItem to="/blgo/a" /> <!-- BAD -->`,
        `  <NavItem to={{ name: "nope" }} /> <!-- BAD -->`,
        `</nav>`,
        "",
      ].join("\n"),
    }),
  },
}

/**
 * `useRoute("name")` gives the route with that name's `params`, `useRoute<"name">()` the same without a check, and
 * `useRoute()` stays the union; a name that is no route, a wrong param type and a wrong use of the type argument fail on their line.
 * A custom link component typed `to: LinkTarget<T>` checks its prop as `Link` does (`generic=` in Vue, `generics=` in Svelte).
 * `accessor` is Solid, whose `useRoute` returns an `Accessor`.
 */
export function routeNameTest(
  fixture: TypegenFixture,
  library: string,
  form: LinkForm,
  options: { accessor?: boolean; svelteCheck?: boolean } = {},
): void {
  test(`${library}'s useRoute(name) types params, and a custom link component checks its to prop as Link does`, async () => {
    const read = (call: string) => (options.accessor ? `${call}()` : call)
    const expected = options.accessor ? "Accessor<RouteValue>" : "RouteValue"
    const source = ROUTE_NAME_LINES.filter((line) => options.accessor || !line.includes("solid-js"))
      .map((line) =>
        line
          .replaceAll("LIBRARY", library)
          .replaceAll("EXPECTED", expected)
          .replace(/READ\((useRoute\([^()]*(?:\([^()]*\)[^()]*)*\)|useRoute<[^>]*>\(\))\)/g, (_, call: string) =>
            read(call),
          ),
      )
      .join("\n")
    const routeFile = "app/route-name.ts"
    await Bun.write(join(fixture.root(), routeFile), source)
    const custom = CUSTOM_LINKS[form]
    const files = custom.files(library)
    for (const [path, content] of Object.entries(files)) await Bun.write(join(fixture.root(), path), content)
    const result = await fixture.tsc()
    const checked = options.svelteCheck
      ? await fixture.run([
          SVELTE_CHECK,
          "--tsconfig",
          "./tsconfig.json",
          "--output",
          "machine",
          "--threshold",
          "error",
        ])
      : result
    for (const path of [routeFile, ...Object.keys(files)]) await rm(join(fixture.root(), path))
    expect(errorLines(result.stdout, routeFile)).toEqual(badLines(source))
    for (const [path, content] of Object.entries(files))
      expect([path, errorLines(checked.stdout, path)], checked.stdout).toEqual([path, badLines(content)])
    expect(result.stdout).not.toContain("excessively deep")
  }, 120_000)
}

const ROUTE_ERROR_LINES = [
  `import { useError } from "@hamur/adapter-LIBRARY";`,
  `type Equal<A, B> = (<T>() => T extends A ? 1 : 2) extends <T>() => T extends B ? 1 : 2 ? true : false;`,
  `const same = <_T extends true>() => {};`,
  `declare module "hamur/app" {`,
  `  interface HamurErrors {`,
  `    "blog-slug": { 404: { slug: string }; 409: { at: Date } };`,
  `  }`,
  `}`,
  `export function ok() {`,
  `  const error = READ(useError());`,
  `  if (error?.route === "blog-slug" && error.status === 404) return error.data?.slug;`,
  `  if (error?.route === "blog-slug" && error.status === 409) return error.data?.at.toISOString();`,
  `  if (error?.route === "blog-slug" && error.status === 500) same<Equal<typeof error.data, unknown>>();`,
  `  if (error?.route === "index" && error.status === 404) same<Equal<typeof error.data, unknown>>();`,
  `  if (error && error.route === undefined && error.status === 404) same<Equal<typeof error.data, unknown>>();`,
  `  if (error && error.status >= 500) return error.message;`,
  `  const status: number | undefined = error?.status;`,
  `  return error?.route ?? status;`,
  `}`,
  `export const required = () => { const e = READ(useError()); return e?.route === "blog-slug" && e.status === 404 ? e.data.slug : ""; }; // BAD`,
  `export const field = () => { const e = READ(useError()); return e?.route === "blog-slug" && e.status === 404 ? e.data?.nope : ""; }; // BAD`,
  `export const undeclared = () => { const e = READ(useError()); return e?.route === "index" && e.status === 404 ? e.data?.slug : ""; }; // BAD`,
  `export const unknownRoute = () => READ(useError())?.route === "nope"; // BAD`,
  "",
]

/**
 * `useError()` is a union discriminated by `route` and `status` once a page declares `Errors`; a declared status narrows
 * `data`, which stays optional; every other route, status and the no-route case leave `data: unknown`; a route that is not one fails.
 * `read` turns the adapter's return (a `ShallowRef`, an `Accessor`, `{ value }`) into the value.
 */
export function routeErrorTest(
  fixture: TypegenFixture,
  library: string,
  read: (call: string) => string = (call) => call,
): void {
  test(`${library}'s useError() narrows data by error.route and status from HamurErrors`, async () => {
    const source = ROUTE_ERROR_LINES.map((line) =>
      line.replaceAll("LIBRARY", library).replaceAll("READ(useError())", read("useError()")),
    ).join("\n")
    const file = "app/route-error.ts"
    await Bun.write(join(fixture.root(), file), source)
    const result = await fixture.tsc()
    await rm(join(fixture.root(), file))
    expect(errorLines(result.stdout, file)).toEqual(badLines(source))
  }, 120_000)
}

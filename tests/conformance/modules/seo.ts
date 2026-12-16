import { pagePath, type ConformanceCheck, type ConformanceLibrary } from "../module-runner.ts"

export const module = "@hamur/seo"

export const options = { schemaOrg: { identity: { "@type": "Organization", name: "Acme" } } }

export const config = {
  site: { url: "https://example.com" },
}

const ARTICLE = `useSchemaOrg({ "@type": "Article", headline: "A" });`
const MERGED = `useSchemaOrg({ "@type": "Article", "@id": "https://example.com/seo-merge#article", headline: "\\u003c/script>\\u003cscript>alert(1)\\u003c/script>" });
useSchemaOrg({ "@type": "Article", "@id": "https://example.com/seo-merge#article", description: "second" });`

const HELPERS_ARTICLE = `useSchemaOrg(defineArticle({ "@id": "https://example.com/schema-article#article", headline: "Helper article", author: "Ada", datePublished: "2026-11-25" }));`
const HELPERS_CRUMBS = `useSchemaOrg(defineBreadcrumbList({ itemListElement: [{ name: "Home", item: "https://example.com/" }, { name: "Docs", item: "https://example.com/docs" }, { name: "Here" }] }));`

/** The same calls in each library's form, in a page that only renders a heading. */
function page(library: ConformanceLibrary, calls: string): string {
  const helpers = calls.includes("define")
    ? `import { ${calls.includes("defineArticle") ? "defineArticle" : "defineBreadcrumbList"} } from "@hamur/seo/schema";`
    : ""
  if (library === "html")
    return `import { useSchemaOrg } from "@hamur/seo/html";\n${helpers}\nexport default function Page(): string {\n  ${calls.replaceAll("\n", "\n  ")}\n  return "<main><h1>Schema</h1></main>";\n}\n`
  if (library === "vue")
    return `<script setup lang="ts">\nimport { useSchemaOrg } from "@hamur/seo/vue";\n${helpers}\n${calls}\n</script>\n\n<template>\n  <main><h1>Schema</h1></main>\n</template>\n`
  if (library === "svelte")
    return `<script lang="ts">\n  import { useSchemaOrg } from "@hamur/seo/svelte";\n  ${helpers}\n  ${calls.replaceAll("\n", "\n  ")}\n</script>\n\n<main><h1>Schema</h1></main>\n`
  return `import { useSchemaOrg } from "@hamur/seo/${library}";\n${helpers}\nexport default function Page() {\n  ${calls.replaceAll("\n", "\n  ")}\n  return <main><h1>Schema</h1></main>;\n}\n`
}

const SHOW =
  'const show = (list: { label: string; to: string | undefined; current: boolean }[]): string => list.map((item) => `${item.label}:${item.to ?? "none"}${item.current ? ":current" : ""}`).join(",");'
const FULL = "useBreadcrumbItems()"
const SHORT = 'useBreadcrumbItems({ hideRoot: true, overrides: [undefined, { label: "Guide" }], schemaOrg: false })'

/** A page that prints the crumbs of the default call and of a call with `hideRoot`, an override and no node. */
function crumbsPage(library: ConformanceLibrary): string {
  const out = (name: string) => `show(${name}${library === "solid" ? "()" : ""})`
  if (library === "vue") {
    return `<script setup lang="ts">\nimport { useBreadcrumbItems } from "@hamur/seo/vue";\n${SHOW}\nconst all = ${FULL};\nconst short = ${SHORT};\n</script>\n\n<template>\n  <main>\n    <h1>Crumbs</h1>\n    <p id="all">{{ show(all) }}</p>\n    <p id="short">{{ show(short) }}</p>\n  </main>\n</template>\n`
  }
  if (library === "svelte") {
    return `<script lang="ts">\n  import { useBreadcrumbItems } from "@hamur/seo/svelte";\n  ${SHOW}\n  const all = ${FULL};\n  const short = ${SHORT};\n</script>\n\n<main>\n  <h1>Crumbs</h1>\n  <p id="all">{show(all)}</p>\n  <p id="short">{show(short)}</p>\n</main>\n`
  }
  const head = `import { useBreadcrumbItems } from "@hamur/seo/${library}";\n${SHOW}\nexport default function Page()${library === "html" ? ": string" : ""} {\n  const all = ${FULL};\n  const short = ${SHORT};\n`
  if (library === "html")
    return `${head}  return \`<main><h1>Crumbs</h1><p id="all">\${${out("all")}}</p><p id="short">\${${out("short")}}</p></main>\`;\n}\n`
  return `${head}  return (\n    <main>\n      <h1>Crumbs</h1>\n      <p id="all">{${out("all")}}</p>\n      <p id="short">{${out("short")}}</p>\n    </main>\n  );\n}\n`
}

/** The index page of `/seo-crumbs`, with a literal `meta.title`. */
function crumbsIndex(library: ConformanceLibrary): string {
  if (library === "vue")
    return `<script lang="ts">\nexport const meta = { title: "Docs" };\n</script>\n\n<template>\n  <main><h1>Docs</h1></main>\n</template>\n`
  if (library === "svelte")
    return `<script module>\n  export const meta = { title: "Docs" };\n</script>\n\n<main><h1>Docs</h1></main>\n`
  if (library === "html")
    return `export const meta = { title: "Docs" };\n\nexport default function Page(): string {\n  return "<main><h1>Docs</h1></main>";\n}\n`
  return `export const meta = { title: "Docs" };\n\nexport default function Page() {\n  return <main><h1>Docs</h1></main>;\n}\n`
}

export const files = (library: ConformanceLibrary): Record<string, string> => ({
  [pagePath(library, "seo-crumbs/index")]: crumbsIndex(library),
  [pagePath(library, "seo-crumbs/getting-started/install")]: crumbsPage(library),
  [pagePath(library, "blog/a")]: page(library, ARTICLE),
  [pagePath(library, "seo-merge")]: page(library, MERGED),
  [pagePath(library, "schema-article")]: page(library, HELPERS_ARTICLE),
  [pagePath(library, "schema-breadcrumb")]: page(library, HELPERS_CRUMBS),
})

const SCRIPT = /<script\b[^>]*type="application\/ld\+json"/
const ONE = /application\/ld\+json[\s\S]*application\/ld\+json/

export const checks: ConformanceCheck[] = [
  {
    name: "K118 · /blog/a holds one ld+json script whose graph is the website, the web page and the article, linked by @id",
    path: "/blog/a",
    contains: [
      SCRIPT,
      '{"@context":"https://schema.org","@graph":[',
      '"@id":"https://example.com/#website"',
      '"@id":"https://example.com/#identity"',
      '"@id":"https://example.com/blog/a#webpage"',
      '"isPartOf":{"@id":"https://example.com/#website"}',
      '"@id":"https://example.com/blog/a#article"',
      '"mainEntityOfPage":{"@id":"https://example.com/blog/a#webpage"}',
      '"publisher":{"@id":"https://example.com/#identity"}',
    ],
    excludes: [ONE],
  },
  {
    name: "K118 · two calls with one @id are one node, and a headline that closes the script stays inside it with its < escaped",
    path: "/seo-merge",
    contains: [
      '"@id":"https://example.com/seo-merge#article"',
      '"description":"second"',
      "\\u003c/script>\\u003cscript>alert(1)\\u003c/script>",
    ],
    excludes: [ONE, "<script>alert(1)", /"@type":"Article"[\s\S]*"@type":"Article"/],
  },
  {
    name: "K119 · defineArticle renders an Article node with its fields in the graph",
    path: "/schema-article",
    contains: [
      SCRIPT,
      '"@type":"Article"',
      '"@id":"https://example.com/schema-article#article"',
      '"headline":"Helper article"',
      "Ada",
      "2026-11-25",
    ],
    excludes: [ONE],
  },
  {
    name: "K119 · defineBreadcrumbList renders a BreadcrumbList whose items are numbered ListItem nodes",
    path: "/schema-breadcrumb",
    contains: [
      SCRIPT,
      '"@type":"BreadcrumbList"',
      '"@type":"ListItem","position":1,"name":"Home","item":"https://example.com/"',
      '"position":2,"name":"Docs","item":"https://example.com/docs"',
      '"position":3,"name":"Here"',
    ],
    excludes: [ONE],
  },
  {
    name: "K120 · useBreadcrumbItems lists one crumb per prefix, titled by meta.title or the segment, with no link for a prefix without a page",
    path: "/seo-crumbs/getting-started/install",
    contains: [
      '<p id="all">Home:/,Docs:/seo-crumbs,Getting started:none,Install:/seo-crumbs/getting-started/install:current</p>',
    ],
  },
  {
    name: "K120 · hideRoot drops the root and overrides[1] renames the second crumb of the list as returned",
    path: "/seo-crumbs/getting-started/install",
    contains: ['<p id="short">Docs:/seo-crumbs,Guide:none,Install:/seo-crumbs/getting-started/install:current</p>'],
  },
  {
    name: "K120 · the graph gains one BreadcrumbList of four numbered ListItems, linked from the WebPage; schemaOrg false adds none",
    path: "/seo-crumbs/getting-started/install",
    contains: [
      '"@id":"https://example.com/seo-crumbs/getting-started/install#breadcrumblist"',
      '"@type":"BreadcrumbList"',
      '"@type":"ListItem","position":1,"name":"Home","item":"https://example.com/"',
      '"position":2,"name":"Docs","item":"https://example.com/seo-crumbs"',
      '"position":3,"name":"Getting started"}',
      '"position":4,"name":"Install","item":"https://example.com/seo-crumbs/getting-started/install"',
      '"breadcrumb":{"@id":"https://example.com/seo-crumbs/getting-started/install#breadcrumblist"}',
    ],
    excludes: [ONE, "#breadcrumblist-2", '"position":5'],
  },
]

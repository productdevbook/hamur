import { readFileSync } from "node:fs"
import { join } from "node:path"
import { PAGE_EXTENSIONS, pagePath, type ConformanceCheck, type ModuleLibrary } from "../module-runner.ts"

export const module = "@hamur/content"

/** The key the draft cookie is signed with; a test value, never a secret. */
export const env = { HAMUR_KEY: Buffer.from(new Uint8Array(32).fill(9)).toString("base64url") }

const CONFIG = `import { defineCollection, defineContentConfig } from "@hamur/content";

export default defineContentConfig({
  collections: { notes: defineCollection({ type: "page", source: "notes/*.md" }) },
});
`

const ROUTE = `import store from "#hamur/content/store";
import { appGrant } from "@hamur/content/db";
import { defineHandler } from "hamur/server";

export const contentNotes = defineHandler({
  route: "/content-notes",
  method: "GET",
  async handler() {
    return (await store.entries(appGrant("notes"))).map((entry) => ({ id: entry.id, path: entry.path, title: entry.title, body: entry.body }));
  },
});
`

/** The fixture's own `server/index.ts` with the route added, so its other routes stay. */
const serverIndex = (library: ModuleLibrary): string =>
  `${readFileSync(join(import.meta.dir, `../../fixtures/conformance-${library}/server/index.ts`), "utf8")}\nexport { contentNotes } from "./content-notes.ts";\nexport { contentDraft } from "./content-draft.ts";\nexport { lateDocument, laterDocument } from "./late-documents.ts";\n`

const DRAFT = `import { defineHandler, sendRedirect, useDraftMode } from "hamur/server";

export const contentDraft = defineHandler({
  route: "/api/content-draft",
  method: "GET",
  raw: true,
  handler(_, { event }) {
    useDraftMode(event).enable();
    return sendRedirect(event, "/");
  },
});
`

type Late = "late" | "later"

/** A component no other page names, so the first render of its page loads it: `Late` in a streamed page, `Later` in a prerendered one. */
const lateComponent = (library: ModuleLibrary, name: Late): string => {
  const pascal = name === "late" ? "Late" : "Later"
  const jsx = (type: string) =>
    `export default function ${pascal}(props: { children?: ${type} }) {\n  return <b data-${name}="">{props.children}</b>\n}\n`
  return {
    react: jsx(`import("react").ReactNode`),
    preact: jsx(`import("preact").ComponentChildren`),
    solid: jsx(`import("@solidjs/web").JSX.Element`),
    vue: `<template>\n  <b data-${name}=""><slot /></b>\n</template>\n`,
    svelte: `<script lang="ts">\n  import type { Snippet } from "svelte"\n\n  let { children }: { children?: Snippet } = $props()\n</script>\n\n<b data-${name}="">{@render children?.()}</b>\n`,
    html: `export default function ${pascal}({ children = "" }: { children?: string }): string {\n  return \`<b data-${name}="">\${children}</b>\`\n}\n`,
    angular: `import { Component } from "@angular/core"\n\n@Component({ template: '<b data-${name}=""><ng-content /></b>' })\nexport default class ${pascal} {}\n`,
    qwik: `import { Slot, component$ } from "@qwik.dev/core"\n\nexport default component$(() => (\n  <b data-${name}="">\n    <Slot />\n  </b>\n))\n`,
  }[library]
}

const LATE_DOCUMENTS = `import type { MdRoot } from "hamur/markdown"
import { defineHandler } from "hamur/server"

const arriving = (name: string) =>
  new Promise<MdRoot>((resolve) => setTimeout(() => resolve(["root", {}, [name, {}, "Arrived"]]), 100))

export const lateDocument = defineHandler({ method: "GET", handler: () => arriving("late") })
export const laterDocument = defineHandler({ method: "GET", handler: () => arriving("later") })
`

/** A page whose document is a deferred value. The one html prerenders is no read's, which the render would not wait for. */
const latePage = (library: ModuleLibrary, name: Late): string => {
  const adapter = `@hamur/adapter-${library}`
  const meta = `export const meta = { rules: { ${name === "late" ? "stream" : "prerender"}: true } }`
  const types = 'import type { MdRoot } from "hamur/markdown"'
  const door = `import { ${name}Document } from "#server"`
  const reads = `export const reads = { doc: read(${name}Document, undefined, { lazy: true }) }`
  const imports = (names: string) =>
    `import { ${names} } from "${adapter}"\nimport { MarkdownRenderer } from "${adapter}/markdown"`
  const jsx = (read: string) =>
    `${imports("Await, read, useData")}\n${door}\n\n${meta}\n\n${reads}\n\nexport default function Page() {\n  const data = useData(reads)\n  return (\n    <main>\n      <h1>Deferred document</h1>\n      <Await resolve={${read}.doc} fallback={<p>Waiting</p>}>\n        {(value) => <MarkdownRenderer value={value} />}\n      </Await>\n    </main>\n  )\n}\n`
  return {
    react: jsx("data"),
    preact: jsx("data"),
    solid: jsx("data()"),
    vue: `<script lang="ts">\nimport { read } from "${adapter}"\n${door}\n\n${meta}\n\n${reads}\n</script>\n\n<script setup lang="ts">\n${imports("Await, useData")}\n\nconst data = useData(reads)\n</script>\n\n<template>\n  <main>\n    <h1>Deferred document</h1>\n    <Await :resolve="data.doc">\n      <template #fallback><p>Waiting</p></template>\n      <template #default="{ value }"><MarkdownRenderer :value="value" /></template>\n    </Await>\n  </main>\n</template>\n`,
    svelte: `<script module lang="ts">\n  import { read } from "${adapter}"\n  ${door}\n\n  ${meta}\n\n  ${reads}\n</script>\n\n<script lang="ts">\n${imports("Await, useData")}\n\n  const data = useData(reads)\n</script>\n\n<main>\n  <h1>Deferred document</h1>\n  <Await resolve={data.value.doc}>\n    {#snippet fallback()}<p>Waiting</p>{/snippet}\n    {#snippet children(value)}<MarkdownRenderer {value} />{/snippet}\n  </Await>\n</main>\n`,
    html:
      name === "late"
        ? `${imports("Await, read, useData")}\n${door}\n\n${meta}\n\n${reads}\n\nexport default function Page(): string {\n  const { doc } = useData(reads)\n  return \`<main><h1>Deferred document</h1>\${Await(doc, { fallback: "<p>Waiting</p>", then: (value) => MarkdownRenderer({ value }) })}</main>\`\n}\n`
        : `${imports("Await")}\n${types}\n\n${meta}\n\nexport default function Page(): string {\n  const doc = new Promise<MdRoot>((resolve) => setTimeout(() => resolve(["root", {}, ["later", {}, "Arrived"]]), 50))\n  return \`<main><h1>Deferred document</h1>\${Await(doc, { fallback: "<p>Waiting</p>", then: (value) => MarkdownRenderer({ value }) })}</main>\`\n}\n`,
    angular: `import { Component } from "@angular/core"\n${imports("injectData, injectDeferred, read")}\n${door}\n\n${meta}\n\n${reads}\n\n@Component({\n  imports: [MarkdownRenderer],\n  template: \`<main><h1>Deferred document</h1>@if (doc.hasValue()) {<hamur-markdown [value]="doc.value()!" />} @else {<p>Waiting</p>}</main>\`,\n})\nexport default class Page {\n  readonly doc = injectDeferred(injectData(reads)().doc)\n}\n`,
    qwik: `import { component$ } from "@qwik.dev/core"\nimport { Await, read, useData } from "${adapter}"\n${door}\nimport DeferredDocument from "../components/DeferredDocument.tsx"\n\n${meta}\n\n${reads}\n\nexport default component$(() => {\n  const data = useData(reads)\n  return (\n    <main>\n      <h1>Deferred document</h1>\n      <Await value={data.value.doc} fallback={<p>Waiting</p>}>\n        <DeferredDocument value={data.value.doc} />\n      </Await>\n    </main>\n  )\n})\n`,
  }[library]
}

const QWIK_DOCUMENT = `import { component$ } from "@qwik.dev/core"
import { useDeferred } from "@hamur/adapter-qwik"
import { MarkdownRenderer } from "@hamur/adapter-qwik/markdown"
import type { MdRoot } from "hamur/markdown"

export default component$((props: { value: Promise<MdRoot> }) => {
  const doc = useDeferred(props.value)
  return <>{MarkdownRenderer({ value: doc.value })}</>
})
`

const lateFiles = (library: ModuleLibrary): Record<string, string> => ({
  ...Object.fromEntries(
    (["late", "later"] as const).flatMap((name) => [
      [
        `app/components/content/${name === "late" ? "Late" : "Later"}.${PAGE_EXTENSIONS[library]}`,
        lateComponent(library, name),
      ],
      [pagePath(library, `${name}-document`), latePage(library, name)],
    ]),
  ),
  ...(library === "qwik" ? { "app/components/DeferredDocument.tsx": QWIK_DOCUMENT } : {}),
})

export const files = (library: ModuleLibrary): Record<string, string> => ({
  ...lateFiles(library),
  "content.config.ts": CONFIG,
  "content/notes/1.first.md": "---\ntitle: First note\n---\n\nOne.\n",
  "content/notes/2.second.md": "# Second note\n\nTwo.\n",
  "server/content-notes.ts": ROUTE,
  "server/content-draft.ts": DRAFT,
  "server/late-documents.ts": LATE_DOCUMENTS,
  "server/index.ts": serverIndex(library),
})

/** The page is `app/pages/content-renderer.<ext>` of each conformance fixture. The libraries differ in hydration comments, `_hk`, whitespace between tags and Solid's space after a class value; the elements, text and attributes that matter are the same. */
const GAP = String.raw`(?:\s|<!--(?:(?!-->).)*-->)*`
const text = (value: string): string => `>${GAP}${value}${GAP}</`
const DOCUMENT = new RegExp(
  [
    String.raw`<div[^>]*>`,
    String.raw`<h2[^>]*\bid="intro"[^>]*${text("Intro")}h2>`,
    String.raw`<p[^>]*>${GAP}See${GAP}<a\b[^>]*href="/about"[^>]*${text("Content about")}a>${GAP}and${GAP}<strong[^>]*${text("bold")}strong>${GAP}\.${GAP}</p>`,
    String.raw`<pre[^>]*>${GAP}<code[^>]*class="language-ts\s?"[^>]*${text("let a = 1;")}code>${GAP}</pre>`,
    "</div>",
  ].join(GAP),
  "i",
)

const FILE_COMPONENTS: ConformanceCheck = {
  name: "ContentRenderer renders a component of app/components/content it was given no list for, with its named slot and another one in its default slot; MarkdownRenderer takes the one its components hold; an unknown name writes its slot",
  path: "/run-time-components",
  contains: [
    "Run-time components",
    /<div\b[^>]*\bdata-type="info"[^>]*>/,
    new RegExp(`class="alert-title ?"[^]*${text("Heads up")}p>[^]*class="alert-body ?"`),
    new RegExp(`Count[^]*<button\\b[^>]*\\bclass="tally ?"[^>]*>${GAP}Tally${GAP} ?${GAP}0${GAP}</button>[^]*here\\.`),
    new RegExp(`Unknown${GAP}kept text${GAP}\\.`),
    new RegExp(`Own[^]*<em\\b[^>]*\\bdata-own\\b[^>]*>[^]*?Mine[^]*?</em>`),
  ],
  excludes: ["data-color", /<(?:alert|tally|gone|badge)\b/],
}

const arrived = (name: Late): RegExp => new RegExp(`<b\\b[^>]*\\bdata-${name}\\b[^>]*>[^]*?Arrived[^]*?</b>`)

/** Qwik resumes the document, so its payload names no component. */
const HYDRATED: readonly ModuleLibrary[] = ["react", "vue", "preact", "svelte", "solid", "html", "angular"]

export const checks: ConformanceCheck[] = [
  {
    name: "a two-file collection is in the store in source order, with paths without number prefixes and body ASTs",
    path: "/content-notes",
    contains: [
      '{"id":"notes/1.first","path":"/notes/first","title":"First note","body":["root",{},["p",{},"One."]]}',
      '{"id":"notes/2.second","path":"/notes/second","title":"Second note"',
      /"notes\/1\.first".*"notes\/2\.second"/,
    ],
  },
  {
    name: "ContentRenderer renders a Markdown AST in a div as MarkdownRenderer does, an internal link through Link",
    path: "/content-renderer",
    contains: [
      "Content renderer",
      DOCUMENT,
      /<a\b[^>]*href="\/about"[^>]*data-hamur-prefetch|<a\b[^>]*data-hamur-prefetch[^>]*href="\/about"/,
    ],
  },
  {
    name: "the app's ProseA and ProsePre files replace the defaults in a ContentRenderer: the internal link carries the file's data-prose-a and Link's markup on one element, and the pre gets its language as a prop",
    path: "/content-renderer",
    contains: [
      /<a\b(?=[^>]*\bdata-prose-a\b)(?=[^>]*\bhref="\/about")(?=[^>]*\bdata-hamur-prefetch\b)[^>]*>/,
      /<pre\b[^>]*\bdata-language="ts"[^>]*>/,
    ],
  },
  {
    name: "K85 · the app's ProsePre gets the pre's filename and highlights as props",
    path: "/content-renderer",
    contains: [/<pre\b[^>]*\bdata-filename="a\.ts"[^>]*>/, /<pre\b[^>]*\bdata-highlights="1,3"[^>]*>/],
  },
  FILE_COMPONENTS,
  { ...FILE_COMPONENTS, name: `on the second request too, ${FILE_COMPONENTS.name}` },
  {
    name: "a page links the stylesheet of a component its document names in front of its own",
    path: "/run-time-components",
    stylesheets: true,
    contains: [/\.tally\s*\{[^}]*padding-left:\s*11px[^]*\.tally\s*\{[^}]*(?:#090807|rgb\(9,\s*8,\s*7\))/],
  },
  {
    name: "the payload names each component the document took from a file, and not the one the page passes",
    path: "/run-time-components",
    libraries: HYDRATED,
    contains: ['"documentComponents":["alert","tally"]', 'rel="modulepreload"'],
  },
  {
    name: "the payload of a resumed page names no component",
    path: "/run-time-components",
    libraries: ["qwik"],
    excludes: ["documentComponents"],
  },
  {
    name: "another document of the page names its own component only",
    path: "/run-time-components?doc=next",
    libraries: HYDRATED,
    contains: [
      '"documentComponents":["badge"]',
      new RegExp(`Next[^]*<span\\b[^>]*\\bdata-color="green"[^>]*>[^]*?New`),
    ],
  },
  {
    name: "the first streamed answer of a page holds the component of a document that arrives with a deferred value",
    path: "/late-document",
    // A streamed answer of svelte holds the fallback; the browser renders the value.
    libraries: ["react", "vue", "preact", "solid", "html", "angular", "qwik"],
    contains: ["Deferred document", arrived("late")],
  },
  {
    name: "a prerendered page holds the component of a document that arrives with a promise",
    path: "/later-document",
    contains: ["Deferred document", '"prerendered":true', arrived("later")],
    excludes: ["<p>Waiting</p>"],
  },
  {
    name: "an entry renders as the page does without draft mode: no data-hamur-edit",
    path: "/content-entry",
    contains: ["Content entry", DOCUMENT],
    excludes: ["data-hamur-edit"],
  },
  {
    name: "under draft mode the entry's wrapper and each block carry data-hamur-edit, and the document is the same",
    path: "/content-entry",
    cookiesFrom: "/api/content-draft",
    init: { headers: { accept: "text/html" } },
    contains: [
      "Content entry",
      DOCUMENT,
      /<div\b[^>]*\bdata-hamur-edit="notes\/intro#body"/,
      /<h2\b[^>]*\bdata-hamur-edit="notes\/intro#body\.children\[0\]"/,
      /<p\b[^>]*\bdata-hamur-edit="notes\/intro#body\.children\[1\]"/,
      /<pre\b[^>]*\bdata-hamur-edit="notes\/intro#body\.children\[2\]"/,
    ],
  },
]

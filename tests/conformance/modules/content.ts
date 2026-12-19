import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { ConformanceCheck, ModuleLibrary } from "../module-runner.ts"

export const module = "@hamur/content"

/** The key the draft cookie is signed with; a test value, never a secret. */
export const env = { HAMUR_KEY: Buffer.from(new Uint8Array(32).fill(9)).toString("base64url") }

const CONFIG = `import { defineCollection, defineContentConfig } from "@hamur/content";

export default defineContentConfig({
  collections: { notes: defineCollection({ type: "page", source: "notes/*.md" }) },
});
`

const ROUTE = `import store from "#hamur/content/store";
import { defineHandler } from "hamur/server";

export const contentNotes = defineHandler({
  route: "/content-notes",
  method: "GET",
  async handler() {
    return (await store.entries("notes")).map((entry) => ({ id: entry.id, path: entry.path, title: entry.title, body: entry.body }));
  },
});
`

/** The fixture's own `server/index.ts` with the route added, so its other routes stay. */
const serverIndex = (library: ModuleLibrary): string =>
  `${readFileSync(join(import.meta.dir, `../../fixtures/conformance-${library}/server/index.ts`), "utf8")}\nexport { contentNotes } from "./content-notes.ts";\nexport { contentDraft } from "./content-draft.ts";\n`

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

export const files = (library: ModuleLibrary): Record<string, string> => ({
  "content.config.ts": CONFIG,
  "content/notes/1.first.md": "---\ntitle: First note\n---\n\nOne.\n",
  "content/notes/2.second.md": "# Second note\n\nTwo.\n",
  "server/content-notes.ts": ROUTE,
  "server/content-draft.ts": DRAFT,
  "server/index.ts": serverIndex(library),
})

/** The page is `app/pages/content-renderer.<ext>` of each conformance fixture. The libraries differ in hydration comments, `_hk`, whitespace between tags and Solid's space after a class value; the elements, text and attributes that matter are the same. */
const GAP = String.raw`(?:\s|<!--.*?-->)*`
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

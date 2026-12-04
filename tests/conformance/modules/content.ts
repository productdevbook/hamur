import { readFileSync } from "node:fs"
import { join } from "node:path"
import type { ConformanceCheck, ConformanceLibrary } from "../module-runner.ts"

export const module = "@hamur/content"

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
const serverIndex = (library: ConformanceLibrary): string =>
  `${readFileSync(join(import.meta.dir, `../../fixtures/conformance-${library}/server/index.ts`), "utf8")}\nexport { contentNotes } from "./content-notes.ts";\n`

export const files = (library: ConformanceLibrary): Record<string, string> => ({
  "content.config.ts": CONFIG,
  "content/notes/1.first.md": "---\ntitle: First note\n---\n\nOne.\n",
  "content/notes/2.second.md": "# Second note\n\nTwo.\n",
  "server/content-notes.ts": ROUTE,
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
    name: "the app's ProseA and ProsePre files replace the defaults in a ContentRenderer: every link has data-prose-a and the pre gets its language as a prop",
    path: "/content-renderer",
    contains: [/<a\b[^>]*\bdata-prose-a\b[^>]*>/, /<pre\b[^>]*\bdata-language="ts"[^>]*>/],
  },
  {
    name: "K85 · the app's ProsePre gets the pre's filename and highlights as props",
    path: "/content-renderer",
    contains: [/<pre\b[^>]*\bdata-filename="a\.ts"[^>]*>/, /<pre\b[^>]*\bdata-highlights="1,3"[^>]*>/],
  },
]

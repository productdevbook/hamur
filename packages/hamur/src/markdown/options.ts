import type { HighlightTheme } from "./highlight/themes.ts"

/** The `markdown` config key, read by every caller of `parseMarkdown`. */
export interface MarkdownOptions {
  /** Keep raw HTML in the source as `html` nodes; `false` (default) makes Bun read it as text. */
  html?: boolean
  /** Bun's `autolinks`; default `true`. */
  autolinks?: boolean | { url?: boolean; www?: boolean; email?: boolean }
  hardSoftBreaks?: boolean
  underline?: boolean
  latexMath?: boolean
  wikiLinks?: boolean
  /** `title` falls back to the text of the first `h1`; default `true`. */
  contentHeading?: boolean
  /** Which heading depths enter `toc`; default `{ depth: [2, 3], searchDepth: 2 }`. */
  /** Adds an anchor to each heading in `headingLinkDepth`; default `false`. */
  headingLinks?: false | "prepend" | "wrap"
  /** Heading depths that get a link; default `[2, 3, 4]`. */
  headingLinkDepth?: number[]
  /** Links to another origin than `site.url` (any absolute `http(s)` link without it) get `target` and `rel`; default `false`. */
  externalLinks?: false | { target?: string; rel?: string[] }
  /** Reading speed for `readingTime`; a positive number, default `200`. */
  wordsPerMinute?: number
  toc?: false | { depth?: [number, number]; searchDepth?: number }
  /** Imported unified attachers run on the mdast view; the build runs them, `parseMarkdown` alone runs none. */
  remarkPlugins?: MarkdownPluginEntry[]
  /** As `remarkPlugins`, on the hast view, after heading ids and external links. */
  rehypePlugins?: MarkdownPluginEntry[]
  /** Hamur's tokenizer for code blocks: on for its languages by default; `false` turns it off, `langs` and `excludeLangs` pick languages by name or alias, `theme` names the shipped themes of the CSS the build writes; without it no theme CSS is written. */
  highlight?: false | { langs?: string[]; excludeLangs?: string[]; theme?: HighlightTheme }
}

/** An imported unified attacher, or one and the parameters it is called with. */
export type MarkdownPluginEntry = MarkdownAttacher | [attacher: MarkdownAttacher, ...settings: unknown[]]

export type MarkdownAttacher = (...args: any[]) => unknown

export interface ParseMarkdownOptions extends MarkdownOptions {
  /** Path shown in errors; relative to the app root. */
  file?: string
  /** `site.url`'s origin, which `externalLinks` compares against. */
  siteUrl?: string
}

export const TOC_DEFAULTS = { depth: [2, 3] as [number, number], searchDepth: 2 }
export const EXTERNAL_LINKS_DEFAULTS = { target: "_blank", rel: ["noopener", "noreferrer"] }
export const HEADING_LINK_DEPTH = [2, 3, 4]
export const WORDS_PER_MINUTE = 200

import { markdownProse } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import type { PageFields } from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5375 } from "../diagnostics/HAMUR_E5375.ts"
import { HAMUR_E5399 } from "../diagnostics/HAMUR_E5399.ts"
import { editMark, isEditTarget, markBlocks } from "./edit.ts"

let files: Readonly<Record<string, unknown>> | undefined

/** Hands over the app's `Prose<Tag>` files; the content module's plugin calls it, so no adapter entry imports a file that may import the entry. */
export function setProseFiles(prose: Readonly<Record<string, unknown>>): void {
  files = prose
}

const pascal = (tag: string): string => `Prose${tag[0]!.toUpperCase()}${tag.slice(1)}`
const INTERNAL = /^\/(?!\/)/

/** An `href` that is an app path (`/…`, not `//…`), which `MarkdownRenderer` writes as `Link`. */
export const isInternal = (href: unknown): href is string => typeof href === "string" && INTERNAL.test(href)

export interface PrepareOptions<Component> {
  value: PageFields | MdRoot | undefined
  components: Record<string, Component> | false | undefined
  /** The default prose component of each tag (`a`, `h1`, …); the app's `Prose<Tag>` file and a `Prose<Tag>` in `components` win, in that order. */
  defaults: Readonly<Record<string, Component>>
  excerpt: boolean | undefined
  unwrap: string | undefined
  /** Prop names a library spells differently from the attribute (`class` → `className`). */
  rename?: Record<string, string>
  /** Writes the edit markup of an entry's body: `root` has each block marked and `edit` is the mark of the body itself. Nothing for an AST, an excerpt or an `unwrap`ped body, whose blocks are not the entry's. */
  edit?: boolean
}

export interface Prepared<Component> {
  root: MdRoot
  /** `components` for `MarkdownRenderer`: the Markdown components, and each prose component under its tag's key. */
  components: Record<string, Component>
  /** The `data-hamur-edit` value of the element that wraps the body; set under `edit` for an entry's body. */
  edit?: string
}

/** What `ContentRenderer` hands to `MarkdownRenderer`; undefined when there is nothing to render. */
export function prepare<Component>({
  value,
  components,
  defaults,
  excerpt,
  unwrap,
  rename,
  edit,
}: PrepareOptions<Component>): Prepared<Component> | undefined {
  if (value === undefined || value === null) {
    if ((import.meta as { dev?: boolean }).dev === true) throw new DiagnosticError(HAMUR_E5375, {})
    return undefined
  }
  const source = Array.isArray(value) ? (excerpt ? undefined : value) : excerpt ? value.excerpt : value.body
  if (!source) return undefined
  if (!files) throw new DiagnosticError(HAMUR_E5399, {})
  const named = {
    ...Object.fromEntries(Object.entries(defaults).map(([tag, component]) => [pascal(tag), component])),
    ...(files as Record<string, Component>),
    ...components,
  }
  const drop = new Set((unwrap ?? "").split(/\s+/).filter(Boolean))
  const prose = markdownProse(source, named, { drop, ...(rename ? { rename } : {}) })
  const target = edit === true && !Array.isArray(value) && !excerpt && isEditTarget(value) ? value : undefined
  if (!target) return { root: prose.value as MdRoot, components: prose.components }
  return {
    root: drop.size === 0 ? markBlocks(prose.value as MdRoot, target) : (prose.value as MdRoot),
    components: prose.components,
    edit: editMark(target, "body"),
  }
}

/// <reference path="../env.d.ts" />
import { markdownProse } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import { prose as files } from "#hamur/markdown-components"
import type { PageFields } from "../types.ts"
import { DiagnosticError } from "hamur/adapter"
import { HAMUR_E5375 } from "hamur/diagnostics/content/HAMUR_E5375"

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
}

export interface Prepared<Component> {
  root: MdRoot
  /** `components` for `MarkdownRenderer`: the Markdown components, and each prose component under its tag's key. */
  components: Record<string, Component>
}

/** What `ContentRenderer` hands to `MarkdownRenderer`; undefined when there is nothing to render. */
export function prepare<Component>({
  value,
  components,
  defaults,
  excerpt,
  unwrap,
  rename,
}: PrepareOptions<Component>): Prepared<Component> | undefined {
  if (value === undefined || value === null) {
    if ((import.meta as { dev?: boolean }).dev === true) throw new DiagnosticError(HAMUR_E5375, {})
    return undefined
  }
  const source = Array.isArray(value) ? (excerpt ? undefined : value) : excerpt ? value.excerpt : value.body
  if (!source) return undefined
  const named = {
    ...Object.fromEntries(Object.entries(defaults).map(([tag, component]) => [pascal(tag), component])),
    ...(files as Record<string, Component>),
    ...components,
  }
  const prose = markdownProse(source, named, {
    drop: new Set((unwrap ?? "").split(/\s+/).filter(Boolean)),
    ...(rename ? { rename } : {}),
  })
  return { root: prose.value as MdRoot, components: prose.components }
}

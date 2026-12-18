import { createElement, type ComponentChildren, type ComponentType, type VNode } from "preact"
import { useEffect, useState } from "preact/hooks"
import { Link, MarkdownRenderer, useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-preact"
import { previewDraft } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import type { CollectionName } from "../index.ts"
import type { PageEntry, PageFields } from "../types.ts"
import { EDIT_ATTRIBUTE, editAttributes, type EditTarget } from "./edit.ts"
import { checkPageCollection, loadPage, pageHead, pageKey, pageSeo, settledPage, type ContentPage } from "./page.ts"
import { isInternal, prepare } from "./prose.ts"
import {
  ignore,
  searchCollectionOf,
  type SearchHit,
  type SearchOptions,
  type SearchStatus,
  type UseSearchCollectionOptions,
} from "./search.ts"

export type { ContentPage, SearchHit, SearchOptions, SearchStatus, UseSearchCollectionOptions }

export interface ContentRendererProps {
  /** A page entry, which renders its `body`, or a Markdown AST. */
  value: PageFields | MdRoot
  /** Markdown components by kebab-case name and prose components by `Prose<Tag>` name; `false` registers none. */
  components?: Record<string, ComponentType<any>> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
}

export type ProseProps = Record<string, unknown> & { children?: ComponentChildren }

const plain =
  (tag: string) =>
  (props: ProseProps): VNode =>
    createElement(tag, props as unknown as Record<string, string>)

export const ProseH1 = plain("h1")
export const ProseH2 = plain("h2")
export const ProseH3 = plain("h3")
export const ProseH4 = plain("h4")
export const ProseH5 = plain("h5")
export const ProseH6 = plain("h6")
export const ProseP = plain("p")
export const ProseUl = plain("ul")
export const ProseOl = plain("ol")
export const ProseLi = plain("li")
export const ProseBlockquote = plain("blockquote")
export const ProseCode = plain("code")
export const ProseImg = plain("img")
export const ProseTable = plain("table")
export const ProseHr = plain("hr")
export const ProseStrong = plain("strong")
export const ProseEm = plain("em")

/** An internal `href` is a `Link`, as `MarkdownRenderer` writes it. */
export function ProseA({ href, ...rest }: ProseProps): VNode {
  return isInternal(href)
    ? createElement(
        Link as unknown as (props: Record<string, unknown>) => VNode,
        { ...rest, to: href } as unknown as Record<string, unknown>,
      )
    : createElement("a", { href, ...rest } as unknown as Record<string, string>)
}

export function ProsePre({
  language: _language,
  highlights: _highlights,
  code: _code,
  filename,
  ...rest
}: ProseProps): VNode {
  return createElement(
    "pre",
    (typeof filename === "string" ? { ...rest, "data-filename": filename } : rest) as unknown as Record<string, string>,
  )
}

const DEFAULTS = {
  a: ProseA,
  h1: ProseH1,
  h2: ProseH2,
  h3: ProseH3,
  h4: ProseH4,
  h5: ProseH5,
  h6: ProseH6,
  p: ProseP,
  ul: ProseUl,
  ol: ProseOl,
  li: ProseLi,
  blockquote: ProseBlockquote,
  pre: ProsePre,
  code: ProseCode,
  img: ProseImg,
  table: ProseTable,
  hr: ProseHr,
  strong: ProseStrong,
  em: ProseEm,
}

/** A page entry's body, or a Markdown AST, through `MarkdownRenderer` with the prose components of `components`. */
export function ContentRenderer({
  value,
  components,
  tag = "div",
  excerpt,
  unwrap,
}: ContentRendererProps): VNode | null {
  const draft = previewDraft(useApp())
  const prepared = prepare({ value, components, defaults: DEFAULTS, excerpt, unwrap, edit: draft })
  const attributes: Record<string, string> | null = prepared?.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : null
  return prepared
    ? createElement(
        tag,
        attributes,
        createElement(MarkdownRenderer, { value: prepared.root, components: prepared.components }),
      )
    : null
}

/** `{ "data-hamur-edit": "<collection>/<id>#<field>" }` under draft mode and `{}` otherwise, to spread on the element that renders an entry's `field` (a frontmatter field, or a path such as `body.children[2]`). */
export function editAttrs(entry: EditTarget, field: string): Record<string, string> {
  return previewDraft(useApp()) ? editAttributes(entry, field) : {}
}

export interface UseSearchCollectionResult {
  status: SearchStatus
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  init(): Promise<void>
}

/** The collection's search index, loaded on the first `search()` or `init()`, or at mount with `immediate`; `status` is state. */
export function useSearchCollection(
  name: string,
  { immediate = false }: UseSearchCollectionOptions = {},
): UseSearchCollectionResult {
  const collection = searchCollectionOf(name)
  const [status, setStatus] = useState<SearchStatus>(collection.status)
  useEffect(() => {
    setStatus(collection.status)
    const stop = collection.subscribe(() => setStatus(collection.status))
    if (immediate) collection.init().catch(ignore)
    return stop
  }, [collection, immediate])
  return { status, search: collection.search, init: collection.init }
}

/** The entry of `collection` whose `path` is the route path, `undefined` while it loads; throws the 404 when there is none. */
export function useContentPage<N extends CollectionName>(collection: N): ContentPage<N> | undefined {
  checkPageCollection(collection)
  const { path } = useRoute()
  const { data, error, status } = useAsyncData<PageEntry | null>(pageKey(collection, path), () =>
    loadPage(collection, path),
  )
  const page = settledPage(path, { data, error, status })
  useSeoMeta(pageSeo(page))
  useHead(pageHead(page))
  return page as unknown as ContentPage<N> | undefined
}

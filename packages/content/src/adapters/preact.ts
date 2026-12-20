// First, so that an app's `Prose<Tag>` file that this module reaches can extend a default of it.
export {
  ProseA,
  ProseBlockquote,
  ProseCode,
  ProseEm,
  ProseH1,
  ProseH2,
  ProseH3,
  ProseH4,
  ProseH5,
  ProseH6,
  ProseHr,
  ProseImg,
  ProseLi,
  ProseOl,
  ProseP,
  ProsePre,
  ProseStrong,
  ProseTable,
  ProseUl,
} from "./preact-prose.ts"
export type { ProseProps } from "./preact-prose.ts"
import { createElement, type ComponentType, type VNode } from "preact"
import { useEffect, useState } from "preact/hooks"
import { useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-preact"
import { MarkdownRenderer } from "@hamur/adapter-preact/markdown"
import { MarkdownTree } from "@hamur/adapter-preact/markdown-tree"
import { previewDraft } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import type { CollectionName } from "../index.ts"
import type { PageEntry, PageFields } from "../types.ts"
import { EDIT_ATTRIBUTE, editAttributes, type EditTarget } from "./edit.ts"
import { checkPageCollection, loadPage, pageHead, pageKey, pageSeo, settledPage, type ContentPage } from "./page.ts"
import { prepare } from "./prose.ts"
import { DEFAULTS } from "./preact-prose.ts"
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
  /** Markdown components by kebab-case name, each in place of its file in `app/components/content`, and prose components by `Prose<Tag>` name; `false` registers none. */
  components?: Record<string, ComponentType<any>> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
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
        createElement(components === false ? MarkdownTree : MarkdownRenderer, {
          value: prepared.root,
          components: prepared.components,
        }),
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
  const { path, fullPath } = useRoute()
  const { data, error, status } = useAsyncData<PageEntry | null>(pageKey(collection, path), () =>
    loadPage(collection, path, fullPath),
  )
  const page = settledPage(path, { data, error, status })
  useSeoMeta(pageSeo(page))
  useHead(pageHead(page))
  return page as unknown as ContentPage<N> | undefined
}

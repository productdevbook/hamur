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
} from "./html-prose.ts"
export type { ProseProps } from "./html-prose.ts"
import { useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-html"
import { MarkdownRenderer } from "@hamur/adapter-html/markdown"
import { MarkdownTree } from "@hamur/adapter-html/markdown-tree"
import { previewDraft } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import type { CollectionName } from "../index.ts"
import type { PageEntry, PageFields } from "../types.ts"
import { EDIT_ATTRIBUTE, editAttributes, type EditTarget } from "./edit.ts"
import { checkPageCollection, loadPage, pageHead, pageKey, pageSeo, settledPage, type ContentPage } from "./page.ts"
import { prepare } from "./prose.ts"
import { DEFAULTS, element, type ProseProps } from "./html-prose.ts"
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
  /** Markdown components by kebab-case name, each in place of its file in `app/components/content`, and prose components by `Prose<Tag>` name, each called with the node's props and `children` as a string; `false` registers none. */
  components?: Record<string, (props: ProseProps) => string> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
}

/** A page entry's body, or a Markdown AST, through `MarkdownRenderer` with the prose components of `components`. */
export function ContentRenderer({ value, components, tag = "div", excerpt, unwrap }: ContentRendererProps): string {
  const prepared = prepare({ value, components, defaults: DEFAULTS, excerpt, unwrap, edit: previewDraft(useApp()) })
  return prepared
    ? element(tag, {
        ...(prepared.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : {}),
        children: (components === false ? MarkdownTree : MarkdownRenderer)({
          value: prepared.root,
          components: prepared.components,
        }),
      })
    : ""
}

/** `{ "data-hamur-edit": "<collection>/<id>#<field>" }` under draft mode and `{}` otherwise, to spread on the element that renders an entry's `field` (a frontmatter field, or a path such as `body.children[2]`). */
export function editAttrs(entry: EditTarget, field: string): Record<string, string> {
  return previewDraft(useApp()) ? editAttributes(entry, field) : {}
}

export interface UseSearchCollectionResult {
  readonly status: SearchStatus
  /** Calls `listener` with the new status on each change; returns the function that stops it. */
  onStatus(listener: (status: SearchStatus) => void): () => void
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  init(): Promise<void>
}

/** The collection's search index, loaded on the first `search()` or `init()`, or at once in the browser with `immediate`; `status` is a getter. */
export function useSearchCollection(
  name: string,
  { immediate = false }: UseSearchCollectionOptions = {},
): UseSearchCollectionResult {
  const collection = searchCollectionOf(name)
  if (immediate && !import.meta.server) collection.init().catch(ignore)
  return {
    get status() {
      return collection.status
    },
    onStatus: (listener) => collection.subscribe(() => listener(collection.status)),
    search: collection.search,
    init: collection.init,
  }
}

/** The entry of `collection` whose `path` is the route path, `undefined` while it loads; throws the 404 when there is none. */
export function useContentPage<N extends CollectionName>(collection: N): ContentPage<N> | undefined {
  checkPageCollection(collection)
  const { path, fullPath } = useRoute()
  const { data, error, status } = useAsyncData<PageEntry | null>(pageKey(collection, path), () =>
    loadPage(collection, path, fullPath),
  )
  const page = settledPage(path, { data, error, status })
  if (page) {
    useSeoMeta(pageSeo(page))
    useHead(pageHead(page))
  }
  return page as unknown as ContentPage<N> | undefined
}

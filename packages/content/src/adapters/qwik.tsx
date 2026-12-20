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
} from "./qwik-prose.tsx"
export type { ProseProps } from "./qwik-prose.tsx"
import {
  $,
  component$,
  useComputed$,
  useSignal,
  useVisibleTask$,
  type Component,
  type QRL,
  type Signal,
} from "@qwik.dev/core"
import { useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-qwik"
import { MarkdownRenderer } from "@hamur/adapter-qwik/markdown"
import { MarkdownTree } from "@hamur/adapter-qwik/markdown-tree"
import { previewDraft } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import type { CollectionName } from "../index.ts"
import type { PageEntry, PageFields } from "../types.ts"
import { EDIT_ATTRIBUTE, editAttributes, type EditTarget } from "./edit.ts"
import { checkPageCollection, loadPage, pageHead, pageKey, pageSeo, settledPage, type ContentPage } from "./page.ts"
import { prepare } from "./prose.ts"
import { DEFAULTS } from "./qwik-prose.tsx"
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
  /** Markdown components by kebab-case name, each in place of its file in `app/components/content`, and prose components by `Prose<Tag>` name, each a `component$`; `false` registers none. */
  components?: Record<string, Component<any>> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
}

/** A page entry's body, or a Markdown AST, through `MarkdownRenderer` with the prose components of `components`. */
export const ContentRenderer = component$((props: ContentRendererProps) => {
  const app = useApp()
  const prepared = prepare<Component<any>>({
    value: props.value,
    components: props.components,
    defaults: DEFAULTS,
    excerpt: props.excerpt,
    unwrap: props.unwrap,
    edit: previewDraft(app),
  })
  if (!prepared) return null
  const Wrapper = (props.tag ?? "div") as "div"
  return (
    <Wrapper {...(prepared.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : {})}>
      {(props.components === false ? MarkdownTree : MarkdownRenderer)({
        value: prepared.root,
        components: prepared.components,
      })}
    </Wrapper>
  )
})

/** `{ "data-hamur-edit": "<collection>/<id>#<field>" }` under draft mode and `{}` otherwise, to spread on the element that renders an entry's `field` (a frontmatter field, or a path such as `body.children[2]`). */
export function editAttrs(entry: EditTarget, field: string): Record<string, string> {
  return previewDraft(useApp()) ? editAttributes(entry, field) : {}
}

export interface UseSearchCollectionResult {
  status: Readonly<Signal<SearchStatus>>
  search: QRL<(query: string, options?: SearchOptions) => Promise<SearchHit[]>>
  init: QRL<() => Promise<void>>
}

/** The collection's search index, loaded on the first `search()` or `init()`, or once the document is ready with `immediate`; `status` is a read-only signal. */
export function useSearchCollection(
  name: string,
  { immediate = false }: UseSearchCollectionOptions = {},
): UseSearchCollectionResult {
  const status = useSignal<SearchStatus>(searchCollectionOf(name).status)
  useVisibleTask$(
    ({ cleanup }) => {
      const collection = searchCollectionOf(name)
      status.value = collection.status
      cleanup(collection.subscribe(() => (status.value = collection.status)))
      if (immediate) collection.init().catch(ignore)
    },
    { strategy: "document-ready" },
  )
  const search = $((query: string, options?: SearchOptions) => searchCollectionOf(name).search(query, options))
  const init = $(() => searchCollectionOf(name).init())
  return { status, search, init }
}

/** A read-only signal of the entry of `collection` whose `path` is the route path, `undefined` while it loads; calling it throws the 404 when there is none. */
export function useContentPage<N extends CollectionName>(collection: N): Readonly<Signal<ContentPage<N> | undefined>> {
  checkPageCollection(collection)
  const route = useRoute()
  const { path, fullPath } = route
  const result = useAsyncData<PageEntry | null>(
    pageKey(collection, path),
    $(() => loadPage(collection, path, fullPath)),
  )
  const entry = result.data
  settledPage(path, { data: entry, error: result.error, status: result.status })
  useSeoMeta(pageSeo(entry))
  useHead(pageHead(entry) as Parameters<typeof useHead>[0])
  return useComputed$(() =>
    settledPage(route.path, { data: result.data, error: result.error, status: result.status }),
  ) as unknown as Readonly<Signal<ContentPage<N> | undefined>>
}

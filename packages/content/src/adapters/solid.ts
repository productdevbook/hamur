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
} from "./solid-prose.ts"
export type { ProseProps } from "./solid-prose.ts"
import {
  createComponent,
  createMemo,
  createSignal,
  onCleanup,
  onSettled,
  type Accessor,
  type Component,
} from "solid-js"
import type { JSX } from "@solidjs/web"
import { useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-solid"
import { MarkdownRenderer } from "@hamur/adapter-solid/markdown"
import { MarkdownTree } from "@hamur/adapter-solid/markdown-tree"
import { previewDraft } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import type { CollectionName } from "../index.ts"
import type { PageEntry, PageFields } from "../types.ts"
import { EDIT_ATTRIBUTE, editAttributes, type EditTarget } from "./edit.ts"
import { checkPageCollection, loadPage, pageHead, pageKey, pageSeo, settledPage, type ContentPage } from "./page.ts"
import { prepare } from "./prose.ts"
import { DEFAULTS, element } from "./solid-prose.ts"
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
  components?: Record<string, Component<any>> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
}

/** A page entry's body, or a Markdown AST, through `MarkdownRenderer` with the prose components of `components`. */
export function ContentRenderer(props: ContentRendererProps): JSX.Element {
  const app = useApp()
  const prepared = createMemo(() =>
    prepare({
      value: props.value,
      components: props.components,
      defaults: DEFAULTS,
      excerpt: props.excerpt,
      unwrap: props.unwrap,
      edit: previewDraft(app),
    }),
  )
  const shown = createMemo(() => prepared() !== undefined)
  const edit = createMemo(() => prepared()?.edit)
  const bare = createMemo(() => props.components === false)
  // A new value keeps the element and its renderer, which shows the old document until the files of the new one are loaded.
  return createMemo(() => {
    if (!shown()) return undefined
    const mark = edit()
    const Renderer = bare() ? MarkdownTree : MarkdownRenderer
    return createComponent(element(props.tag ?? "div"), {
      ...(mark ? { [EDIT_ATTRIBUTE]: mark } : {}),
      get children() {
        return createComponent(Renderer, {
          get value() {
            return prepared()?.root ?? []
          },
          get components() {
            return prepared()?.components
          },
        })
      },
    })
  }) as unknown as JSX.Element
}

/** `{ "data-hamur-edit": "<collection>/<id>#<field>" }` under draft mode and `{}` otherwise, to spread on the element that renders an entry's `field` (a frontmatter field, or a path such as `body.children[2]`). */
export function editAttrs(entry: EditTarget, field: string): Record<string, string> {
  return previewDraft(useApp()) ? editAttributes(entry, field) : {}
}

export interface UseSearchCollectionResult {
  status: Accessor<SearchStatus>
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  init(): Promise<void>
}

/** The collection's search index, loaded on the first `search()` or `init()`, or at mount with `immediate`; `status` is a signal. */
export function useSearchCollection(
  name: string,
  { immediate = false }: UseSearchCollectionOptions = {},
): UseSearchCollectionResult {
  const collection = searchCollectionOf(name)
  const [status, setStatus] = createSignal<SearchStatus>(collection.status)
  onCleanup(collection.subscribe(() => setStatus(() => collection.status)))
  if (immediate) onSettled(() => void collection.init().catch(ignore))
  return { status, search: collection.search, init: collection.init }
}

/** An accessor of the entry of `collection` whose `path` is the route path, `undefined` while it loads; reading it throws the 404 when there is none. */
export function useContentPage<N extends CollectionName>(collection: N): Accessor<ContentPage<N> | undefined> {
  checkPageCollection(collection)
  const route = useRoute()
  const { data, error, status } = useAsyncData<PageEntry | null>(
    () => pageKey(collection, route().path),
    () => loadPage(collection, route().path, route().fullPath),
  )
  const page = () => settledPage(route().path, { data: data(), error: error(), status: status() })
  useSeoMeta(() => pageSeo(page()))
  useHead(() => pageHead(page()))
  return page as unknown as Accessor<ContentPage<N> | undefined>
}

import {
  createComponent,
  createMemo,
  createSignal,
  merge,
  omit,
  onCleanup,
  onSettled,
  type Accessor,
  type Component,
} from "solid-js"
import { dynamic, type JSX } from "@solidjs/web"
import { Link, MarkdownRenderer, useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-solid"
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
  components?: Record<string, Component<any>> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
}

export type ProseProps = Record<string, unknown> & { children?: JSX.Element }

const elements = new Map<string, Component<Record<string, unknown>>>()

function element(tag: string): Component<Record<string, unknown>> {
  let made = elements.get(tag)
  if (!made) elements.set(tag, (made = dynamic(() => tag, { static: true }) as Component<Record<string, unknown>>))
  return made
}

const plain =
  (tag: string) =>
  (props: ProseProps): JSX.Element =>
    createComponent(element(tag), props)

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
export function ProseA(props: ProseProps): JSX.Element {
  const rest = omit(props, "href")
  return createMemo(() =>
    isInternal(props.href)
      ? createComponent(
          Link as unknown as Component<Record<string, unknown>>,
          merge(rest, {
            get to() {
              return props.href
            },
          }),
        )
      : createComponent(
          element("a"),
          merge(rest, {
            get href() {
              return props.href
            },
          }),
        ),
  ) as unknown as JSX.Element
}

export function ProsePre(props: ProseProps): JSX.Element {
  const rest = omit(props, "language", "highlights", "code", "filename")
  return createComponent(
    element("pre"),
    merge(rest, {
      get "data-filename"() {
        return typeof props.filename === "string" ? props.filename : undefined
      },
    }),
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
export function ContentRenderer(props: ContentRendererProps): JSX.Element {
  const app = useApp()
  return createMemo(() => {
    const prepared = prepare({
      value: props.value,
      components: props.components,
      defaults: DEFAULTS,
      excerpt: props.excerpt,
      unwrap: props.unwrap,
      edit: previewDraft(app),
    })
    if (!prepared) return undefined
    return createComponent(element(props.tag ?? "div"), {
      ...(prepared.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : {}),
      get children() {
        return createComponent(MarkdownRenderer, { value: prepared.root, components: prepared.components })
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
    () => loadPage(collection, route().path),
  )
  const page = () => settledPage(route().path, { data: data(), error: error(), status: status() })
  useSeoMeta(() => pageSeo(page()))
  useHead(() => pageHead(page()))
  return page as unknown as Accessor<ContentPage<N> | undefined>
}

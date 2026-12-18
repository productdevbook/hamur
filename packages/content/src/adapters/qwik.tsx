import {
  $,
  Slot,
  component$,
  useComputed$,
  useSignal,
  useVisibleTask$,
  type Component,
  type QRL,
  type Signal,
} from "@qwik.dev/core"
import { Link, MarkdownRenderer, useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-qwik"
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
  /** Markdown components by kebab-case name and prose components by `Prose<Tag>` name, each a `component$`; `false` registers none. */
  components?: Record<string, Component<any>> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
}

export type ProseProps = Record<string, unknown>

export const ProseH1 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h1 {...rest}>
    <Slot />
  </h1>
))
export const ProseH2 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h2 {...rest}>
    <Slot />
  </h2>
))
export const ProseH3 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h3 {...rest}>
    <Slot />
  </h3>
))
export const ProseH4 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h4 {...rest}>
    <Slot />
  </h4>
))
export const ProseH5 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h5 {...rest}>
    <Slot />
  </h5>
))
export const ProseH6 = component$(({ children: _children, ...rest }: ProseProps) => (
  <h6 {...rest}>
    <Slot />
  </h6>
))
export const ProseP = component$(({ children: _children, ...rest }: ProseProps) => (
  <p {...rest}>
    <Slot />
  </p>
))
export const ProseUl = component$(({ children: _children, ...rest }: ProseProps) => (
  <ul {...rest}>
    <Slot />
  </ul>
))
export const ProseOl = component$(({ children: _children, ...rest }: ProseProps) => (
  <ol {...rest}>
    <Slot />
  </ol>
))
export const ProseLi = component$(({ children: _children, ...rest }: ProseProps) => (
  <li {...rest}>
    <Slot />
  </li>
))
export const ProseBlockquote = component$(({ children: _children, ...rest }: ProseProps) => (
  <blockquote {...rest}>
    <Slot />
  </blockquote>
))
export const ProseCode = component$(({ children: _children, ...rest }: ProseProps) => (
  <code {...rest}>
    <Slot />
  </code>
))
export const ProseTable = component$(({ children: _children, ...rest }: ProseProps) => (
  <table {...rest}>
    <Slot />
  </table>
))
export const ProseStrong = component$(({ children: _children, ...rest }: ProseProps) => (
  <strong {...rest}>
    <Slot />
  </strong>
))
export const ProseEm = component$(({ children: _children, ...rest }: ProseProps) => (
  <em {...rest}>
    <Slot />
  </em>
))
export const ProseImg = component$(({ children: _children, ...rest }: ProseProps) => <img {...rest} />)
export const ProseHr = component$(({ children: _children, ...rest }: ProseProps) => <hr {...rest} />)

/** An internal `href` is a `Link`, as `MarkdownRenderer` writes it. */
export const ProseA = component$(({ children: _children, href, ...rest }: ProseProps) =>
  isInternal(href) ? (
    <Link {...rest} to={href}>
      <Slot />
    </Link>
  ) : (
    <a {...rest} href={href as string | undefined}>
      <Slot />
    </a>
  ),
)

export const ProsePre = component$(
  ({
    children: _children,
    language: _language,
    highlights: _highlights,
    code: _code,
    filename,
    ...rest
  }: ProseProps) => (
    <pre {...rest} data-filename={typeof filename === "string" ? filename : undefined}>
      <Slot />
    </pre>
  ),
)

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
      {MarkdownRenderer({ value: prepared.root, components: prepared.components })}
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
  const path = route.path
  const result = useAsyncData<PageEntry | null>(
    pageKey(collection, path),
    $(() => loadPage(collection, path)),
  )
  const entry = result.data
  settledPage(path, { data: entry, error: result.error, status: result.status })
  useSeoMeta(pageSeo(entry))
  useHead(pageHead(entry) as Parameters<typeof useHead>[0])
  return useComputed$(() =>
    settledPage(route.path, { data: result.data, error: result.error, status: result.status }),
  ) as unknown as Readonly<Signal<ContentPage<N> | undefined>>
}

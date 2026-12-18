import { Link, MarkdownRenderer, useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-html"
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

export type ProseProps = Record<string, unknown> & { children?: string }

export interface ContentRendererProps {
  /** A page entry, which renders its `body`, or a Markdown AST. */
  value: PageFields | MdRoot
  /** Markdown components by kebab-case name and prose components by `Prose<Tag>` name, each called with the node's props and `children` as a string; `false` registers none. */
  components?: Record<string, (props: ProseProps) => string> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
}

const VOID = new Set(["hr", "img"])
const ESCAPES: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }

function element(tag: string, props: Record<string, unknown>): string {
  const { children = "", ...attrs } = props
  let open = `<${tag}`
  for (const [name, value] of Object.entries(attrs)) {
    if (value === true) open += ` ${name}`
    else if (typeof value === "string") open += ` ${name}="${value.replace(/[&<>"']/g, (char) => ESCAPES[char]!)}"`
  }
  return VOID.has(tag) ? `${open} />` : `${open}>${String(children)}</${tag}>`
}

const plain =
  (tag: string) =>
  (props: ProseProps): string =>
    element(tag, props)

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
export function ProseA({ href, ...rest }: ProseProps): string {
  return isInternal(href) ? Link({ ...rest, to: href } as Parameters<typeof Link>[0]) : element("a", { href, ...rest })
}

export function ProsePre({
  language: _language,
  highlights: _highlights,
  code: _code,
  filename,
  ...rest
}: ProseProps): string {
  return element("pre", typeof filename === "string" ? { ...rest, "data-filename": filename } : rest)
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
export function ContentRenderer({ value, components, tag = "div", excerpt, unwrap }: ContentRendererProps): string {
  const prepared = prepare({ value, components, defaults: DEFAULTS, excerpt, unwrap, edit: previewDraft(useApp()) })
  return prepared
    ? element(tag, {
        ...(prepared.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : {}),
        children: MarkdownRenderer({ value: prepared.root, components: prepared.components }),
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
  const { path } = useRoute()
  const { data, error, status } = useAsyncData<PageEntry | null>(pageKey(collection, path), () =>
    loadPage(collection, path),
  )
  const page = settledPage(path, { data, error, status })
  if (page) {
    useSeoMeta(pageSeo(page))
    useHead(pageHead(page))
  }
  return page as unknown as ContentPage<N> | undefined
}

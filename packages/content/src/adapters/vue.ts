import {
  computed,
  defineComponent,
  getCurrentScope,
  h,
  onMounted,
  onScopeDispose,
  shallowRef,
  type Component,
  type ComputedRef,
  type PropType,
} from "vue"
import {
  Link,
  MarkdownRenderer,
  useApp,
  useAsyncData,
  useHead,
  usePreviewMode,
  useRoute,
  useSeoMeta,
} from "@hamur/adapter-vue"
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
  components?: Record<string, Component> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
}

const plain = (tag: string, name: string) =>
  defineComponent({
    name,
    setup(_props, { slots }) {
      return () => h(tag, null, slots.default?.())
    },
  })

export const ProseH1 = plain("h1", "ProseH1")
export const ProseH2 = plain("h2", "ProseH2")
export const ProseH3 = plain("h3", "ProseH3")
export const ProseH4 = plain("h4", "ProseH4")
export const ProseH5 = plain("h5", "ProseH5")
export const ProseH6 = plain("h6", "ProseH6")
export const ProseP = plain("p", "ProseP")
export const ProseUl = plain("ul", "ProseUl")
export const ProseOl = plain("ol", "ProseOl")
export const ProseLi = plain("li", "ProseLi")
export const ProseBlockquote = plain("blockquote", "ProseBlockquote")
export const ProseCode = plain("code", "ProseCode")
export const ProseImg = plain("img", "ProseImg")
export const ProseTable = plain("table", "ProseTable")
export const ProseHr = plain("hr", "ProseHr")
export const ProseStrong = plain("strong", "ProseStrong")
export const ProseEm = plain("em", "ProseEm")

/** An internal `href` is a `Link`, as `MarkdownRenderer` writes it. */
export const ProseA = defineComponent({
  name: "ProseA",
  inheritAttrs: false,
  props: { href: { type: String, default: undefined } },
  setup(props, { attrs, slots }) {
    return () =>
      isInternal(props.href)
        ? h(Link, { ...attrs, to: props.href }, { default: slots.default })
        : h("a", { href: props.href, ...attrs }, slots.default?.())
  },
})

export const ProsePre = defineComponent({
  name: "ProsePre",
  props: {
    language: { type: String, default: undefined },
    filename: { type: String, default: undefined },
    highlights: { type: Array as PropType<number[]>, default: undefined },
    code: { type: String, default: undefined },
  },
  setup(props, { slots }) {
    return () => h("pre", props.filename === undefined ? null : { "data-filename": props.filename }, slots.default?.())
  },
})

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
export const ContentRenderer = defineComponent({
  name: "ContentRenderer",
  props: {
    value: { type: [Array, Object] as PropType<PageFields | MdRoot>, default: undefined },
    components: { type: [Object, Boolean] as PropType<Record<string, Component> | false>, default: undefined },
    tag: { type: String, default: "div" },
    excerpt: { type: Boolean, default: false },
    unwrap: { type: String, default: undefined },
  },
  setup(props) {
    const preview = usePreviewMode()
    return () => {
      const prepared = prepare({
        value: props.value,
        components: props.components,
        defaults: DEFAULTS,
        excerpt: props.excerpt,
        unwrap: props.unwrap,
        edit: preview.enabled,
      })
      return prepared
        ? h(props.tag, prepared.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : null, [
            h(MarkdownRenderer, { value: prepared.root, components: prepared.components }),
          ])
        : null
    }
  },
})

/** `{ "data-hamur-edit": "<collection>/<id>#<field>" }` under preview mode and `{}` otherwise, to spread on the element that renders an entry's `field` (a frontmatter field, or a path such as `body.children[2]`). */
export function editAttrs(entry: EditTarget, field: string): Record<string, string> {
  return usePreviewMode().enabled ? editAttributes(entry, field) : {}
}

export interface UseSearchCollectionResult {
  status: ComputedRef<SearchStatus>
  search(query: string, options?: SearchOptions): Promise<SearchHit[]>
  init(): Promise<void>
}

/** The collection's search index, loaded on the first `search()` or `init()`, or at mount with `immediate`; `status` is a read-only ref. */
export function useSearchCollection(
  name: string,
  { immediate = false }: UseSearchCollectionOptions = {},
): UseSearchCollectionResult {
  const collection = searchCollectionOf(name)
  const status = shallowRef<SearchStatus>(collection.status)
  const stop = collection.subscribe(() => {
    status.value = collection.status
  })
  if (getCurrentScope()) onScopeDispose(stop)
  if (immediate) onMounted(() => void collection.init().catch(ignore))
  return { status: computed(() => status.value), search: collection.search, init: collection.init }
}

/** Awaited in `setup`, resolves to a ref of the entry of `collection` whose `path` is the route path; rejects with the 404 when there is none. */
export async function useContentPage<N extends CollectionName>(collection: N): Promise<ComputedRef<ContentPage<N>>> {
  checkPageCollection(collection)
  const route = useRoute()
  const store = useApp().asyncData
  const key = () => pageKey(collection, route.path)
  const { data, error, status } = useAsyncData<PageEntry | null>(key, () => loadPage(collection, route.path))
  // A head entry made after an await has no component to belong to, so it is made first and reads what has settled.
  useSeoMeta(() => pageSeo(status.value === "success" ? data.value : undefined))
  useHead(() => pageHead(status.value === "success" ? data.value : undefined))
  await store.get(key())?.promise
  let last: PageEntry | undefined
  const page = computed(() => {
    last = settledPage(route.path, { data: data.value, error: error.value, status: status.value }) ?? last
    return last
  })
  void page.value
  return page as unknown as ComputedRef<ContentPage<N>>
}

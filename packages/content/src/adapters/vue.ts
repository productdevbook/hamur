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
} from "./vue-prose.ts"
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
import { useApp, useAsyncData, useHead, useRoute, useSeoMeta } from "@hamur/adapter-vue"
import { MarkdownRenderer } from "@hamur/adapter-vue/markdown"
import { MarkdownTree } from "@hamur/adapter-vue/markdown-tree"
import { previewDraft } from "hamur/adapter"
import type { MdRoot } from "hamur/markdown"
import type { CollectionName } from "../index.ts"
import type { PageEntry, PageFields } from "../types.ts"
import { EDIT_ATTRIBUTE, editAttributes, type EditTarget } from "./edit.ts"
import { checkPageCollection, loadPage, pageHead, pageKey, pageSeo, settledPage, type ContentPage } from "./page.ts"
import { prepare } from "./prose.ts"
import { DEFAULTS } from "./vue-prose.ts"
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
  components?: Record<string, Component> | false
  /** The wrapper element; `"div"` by default. */
  tag?: string
  /** Renders the entry's `excerpt` instead of its `body`. */
  excerpt?: boolean
  /** Space-separated tags whose element is dropped and whose children are kept. */
  unwrap?: string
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
    const app = useApp()
    return () => {
      const prepared = prepare({
        value: props.value,
        components: props.components,
        defaults: DEFAULTS,
        excerpt: props.excerpt,
        unwrap: props.unwrap,
        edit: previewDraft(app),
      })
      return prepared
        ? h(props.tag, prepared.edit ? { [EDIT_ATTRIBUTE]: prepared.edit } : null, [
            props.components === false
              ? h(MarkdownTree, { value: prepared.root, components: prepared.components })
              : h(MarkdownRenderer, { value: prepared.root, components: prepared.components }),
          ])
        : null
    }
  },
})

/** `{ "data-hamur-edit": "<collection>/<id>#<field>" }` under draft mode and `{}` otherwise, to spread on the element that renders an entry's `field` (a frontmatter field, or a path such as `body.children[2]`). */
export function editAttrs(entry: EditTarget, field: string): Record<string, string> {
  return previewDraft(useApp()) ? editAttributes(entry, field) : {}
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
  const { data, error, status } = useAsyncData<PageEntry | null>(key, () =>
    loadPage(collection, route.path, route.fullPath),
  )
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

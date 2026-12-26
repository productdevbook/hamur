import type {
  SearchHighlightCountChangeDetails,
  SearchHighlightIndexChangeDetails,
  SearchHighlightLabels,
  SearchHighlightSource,
  SearchHighlightState as CoreSearchHighlightState,
  SearchHighlightStepState as CoreSearchHighlightStepState,
} from '@hamur/ui-core'
import { getBoundOptions } from '@hamur/ui-dom/bound-root'
import {
  searchHighlightCountText,
  searchHighlightPrimitive,
  searchHighlightSearch,
  searchHighlightTags,
} from '@hamur/ui-dom/search-highlight'
import type { SearchHighlightActions } from '@hamur/ui-dom/search-highlight'
import { createTextVNode, defineComponent, h } from 'vue'
import type { VNode } from 'vue'
import { provideDefaultContexts } from '../internals'
import { createParts, injectInstance, useOption, usePart } from '../primitive'
import type { PartLife, Parts, RootCapability } from '../primitive'
import { SearchFieldRoot } from '../search-field'
import type { SearchFieldRootState } from '../search-field'

export interface SearchHighlightRootState extends CoreSearchHighlightState {}
export interface SearchHighlightContentState extends CoreSearchHighlightState {}
export interface SearchHighlightCountState extends CoreSearchHighlightState {}
export interface SearchHighlightPreviousState extends CoreSearchHighlightStepState {}
export interface SearchHighlightNextState extends CoreSearchHighlightStepState {}
export interface SearchHighlightSearchState extends SearchFieldRootState {}
export type SearchHighlightRootActions = SearchHighlightActions
export type {
  SearchHighlightCountChangeDetails,
  SearchHighlightIndexChangeDetails,
  SearchHighlightLabels,
  SearchHighlightSource,
}

const searchHighlightRoot: RootCapability = {
  // Moving the pending Suspense branch into the document collapses live ranges.
  late: true,
  props: {},
  setup(instance) {
    const status = usePart(instance, 'status', 'div')
    return {
      attrs: (rest) => rest,
      end: () => [status({}, {})] as VNode[],
      after: () => [],
    }
  },
}

const countLife: PartLife = (instance) => {
  const text = useOption(instance, searchHighlightCountText)
  return {
    children: (slot) =>
      slot ? ({ state }) => slot({ ...state, state }) : () => [createTextVNode(text.value)],
  }
}

/** The `aria-*` names are attributes to Vue; the slot takes them as props. */
const stepLife: PartLife = (_instance, props, attrs) => ({
  props: new Proxy(props, {
    get: (target, key) =>
      key === 'ariaLabel'
        ? attrs['aria-label']
        : key === 'ariaLabelledby'
          ? attrs['aria-labelledby']
          : target[key as string],
  }),
})

type SearchHighlightParts = Parts<typeof searchHighlightPrimitive, typeof searchHighlightTags>

const parts: SearchHighlightParts = createParts(
  searchHighlightPrimitive,
  searchHighlightTags,
  searchHighlightRoot,
  { count: countLife, previous: stepLife, next: stepLife },
)

/**
 * Finds a text in the Content, marks its matches and moves between them.
 * Renders a `<div>` element, with the status region as its last child.
 */
export const SearchHighlightRoot: SearchHighlightParts['Root'] = parts.Root

const selectQuery = (state: { query: string }) => state.query

/**
 * A Search Field whose value is the query: put its Input, Icon and Clear inside. Enter goes to the
 * next match and Shift+Enter to the previous one.
 * Renders a `<div>` element.
 */
export const SearchHighlightSearch = /* @__PURE__ */ defineComponent({
  name: 'SearchHighlightSearch',
  inheritAttrs: false,
  setup(_props, { attrs, slots }) {
    const instance = injectInstance(searchHighlightPrimitive)
    if (!instance) {
      throw new Error(
        'Base UI: SearchHighlightRootContext is missing. SearchHighlight parts must be placed within <SearchHighlight.Root>.',
      )
    }
    // The search is no field of a form: it takes nothing of a Field, Form or Fieldset around it.
    provideDefaultContexts()
    const query = useOption(instance, selectQuery)
    return () => {
      void query.value
      return h(
        SearchFieldRoot as never,
        { ...attrs, ...getBoundOptions(instance, searchHighlightSearch) },
        slots,
      )
    }
  },
}) as unknown as typeof SearchFieldRoot

/**
 * The region that is searched. Its elements are not changed; an element with
 * `data-search-highlight-ignore` is left out.
 * Renders a `<div>` element.
 */
export const SearchHighlightContent: SearchHighlightParts['Content'] = parts.Content

/**
 * The position of the current match and the number of matches, hidden from assistive technology.
 * Renders a `<div>` element.
 */
export const SearchHighlightCount: SearchHighlightParts['Count'] = parts.Count

/**
 * Goes to the previous match.
 * Renders a `<button>` element.
 */
export const SearchHighlightPrevious: SearchHighlightParts['Previous'] = parts.Previous

/**
 * Goes to the next match.
 * Renders a `<button>` element.
 */
export const SearchHighlightNext: SearchHighlightParts['Next'] = parts.Next

export const SearchHighlight = {
  Root: SearchHighlightRoot,
  Search: SearchHighlightSearch,
  Content: SearchHighlightContent,
  Count: SearchHighlightCount,
  Previous: SearchHighlightPrevious,
  Next: SearchHighlightNext,
}

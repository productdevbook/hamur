import type {
  SearchHighlightCountChangeDetails,
  SearchHighlightIndexChangeDetails,
  SearchHighlightLabels,
  SearchHighlightSource,
  SearchHighlightState as CoreSearchHighlightState,
  SearchHighlightStepState as CoreSearchHighlightStepState,
} from '@hamur/ui-core'
import type { SearchHighlightActions } from '@hamur/ui-dom/search-highlight'
import type { Snippet } from 'svelte'
import type { PartProps } from '../internals/primitive.svelte'
import type {
  SearchFieldRootChangeEventDetails,
  SearchFieldRootProps,
  SearchFieldRootState,
} from '../search-field/types'

export type { SearchHighlightLabels, SearchHighlightSource }

export type SearchHighlightRootActions = SearchHighlightActions
export type SearchHighlightRootQueryChangeEventDetails = SearchFieldRootChangeEventDetails
export type SearchHighlightRootIndexChangeEventDetails = SearchHighlightIndexChangeDetails
export type SearchHighlightRootCountChangeEventDetails = SearchHighlightCountChangeDetails

export interface SearchHighlightRootState extends CoreSearchHighlightState {}

export interface SearchHighlightRootProps extends Omit<PartProps<SearchHighlightRootState>, 'ref'> {
  ref?: HTMLDivElement | null | undefined
  /**
   * The searched text. To render an uncontrolled component, use `defaultQuery` instead.
   */
  query?: string | undefined
  /**
   * The searched text when it is initially rendered.
   * @default ''
   */
  defaultQuery?: string | undefined
  /** Event handler called when the query changes. */
  onQueryChange?:
    | ((query: string, eventDetails: SearchHighlightRootQueryChangeEventDetails) => void)
    | undefined
  /**
   * The current match, from 0; `-1` without one. To render an uncontrolled component, use
   * `defaultIndex` instead.
   */
  index?: number | undefined
  /**
   * The current match when the Content is first searched.
   * @default -1
   */
  defaultIndex?: number | undefined
  /** Event handler called when the current match changes. */
  onIndexChange?:
    | ((index: number, eventDetails: SearchHighlightRootIndexChangeEventDetails) => void)
    | undefined
  /** Event handler called when the number of matches changes. */
  onCountChange?:
    | ((count: number, eventDetails: SearchHighlightRootCountChangeEventDetails) => void)
    | undefined
  /**
   * Whether upper and lower case differ.
   * @default false
   */
  caseSensitive?: boolean | undefined
  /**
   * Whether a letter with an accent differs from the one without it.
   * @default false
   */
  accentSensitive?: boolean | undefined
  /**
   * Whether only whole words match.
   * @default false
   */
  wholeWord?: boolean | undefined
  /** The language of the content, for its lower case and its words: the document's by default. */
  locale?: string | undefined
  /**
   * The number of characters from which the query is searched.
   * @default 1
   */
  minLength?: number | undefined
  /**
   * The most matches marked and counted. With more, the count reads "1000+".
   * @default 1000
   */
  maxMatches?: number | undefined
  /**
   * Whether the first match follows the last one.
   * @default true
   */
  loop?: boolean | undefined
  /**
   * The space kept clear above and below a match that is scrolled to, for sticky bars, in px.
   * @default 0
   */
  scrollInsetBlock?: number | undefined
  /**
   * The data of a windowed list in the Content, so the rows that are not rendered are searched too.
   * Each row has its index in `data-index`. Keep the object the same while the data is.
   */
  source?: SearchHighlightSource | undefined
  /**
   * Event handler called on a step with the element that holds the match, before it is scrolled to:
   * open what folds it. Elements with `hidden="until-found"` and `<details>` are open already.
   */
  onReveal?: ((element: Element) => void) | undefined
  /**
   * The name of the highlight, for `::highlight()`. The current match has `-current` after it.
   * @default 'search-highlight'
   */
  highlightName?: string | undefined
  /**
   * The buttons' names, the Count's text and the announcements, in English by default. An empty
   * text announces nothing.
   */
  labels?: Partial<SearchHighlightLabels> | undefined
  /**
   * A ref to imperative actions: `next()`, `previous()`, `goTo(index)` and `refresh()`.
   */
  actionsRef?: { current: SearchHighlightRootActions | null } | undefined
}

export interface SearchHighlightSearchState extends SearchFieldRootState {}

export interface SearchHighlightSearchProps extends Omit<
  SearchFieldRootProps,
  'value' | 'defaultValue' | 'onValueChange' | 'onSearch'
> {}

export interface SearchHighlightContentState extends CoreSearchHighlightState {}

export interface SearchHighlightContentProps extends Omit<
  PartProps<SearchHighlightContentState>,
  'ref'
> {
  ref?: HTMLDivElement | null | undefined
}

export interface SearchHighlightCountState extends CoreSearchHighlightState {}

export interface SearchHighlightCountProps extends Omit<
  PartProps<SearchHighlightCountState>,
  'ref' | 'children'
> {
  ref?: HTMLDivElement | null | undefined
  /** Replaces the text: content of your own, or a snippet of the state. */
  children?: Snippet<[SearchHighlightCountState]> | undefined
}

export interface SearchHighlightPreviousState extends CoreSearchHighlightStepState {}

export interface SearchHighlightPreviousProps extends Omit<
  PartProps<SearchHighlightPreviousState>,
  'ref'
> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the component renders a native `<button>` element.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface SearchHighlightNextState extends CoreSearchHighlightStepState {}

export interface SearchHighlightNextProps extends Omit<PartProps<SearchHighlightNextState>, 'ref'> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the component renders a native `<button>` element.
   * @default true
   */
  nativeButton?: boolean | undefined
}

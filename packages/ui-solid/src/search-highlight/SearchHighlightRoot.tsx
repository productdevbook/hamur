import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { searchHighlightPrimitive, searchHighlightTags } from '@hamur/ui-dom/search-highlight'
import type { SearchHighlightActions } from '@hamur/ui-dom/search-highlight'
import type {
  SearchHighlightCountChangeDetails,
  SearchHighlightIndexChangeDetails,
  SearchHighlightLabels,
  SearchHighlightSource,
  SearchHighlightState as CoreSearchHighlightState,
} from '@hamur/ui-core'
import { FieldsetRootContext } from '../fieldset/context'
import type { PartProps } from '../internals/Element'
import { followedBy } from '../internals/children'
import { FieldRootContext, FormRootContext, LabelableRootContext } from '../internals/field'
import { createParts, usePart } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { withProps } from '../internals/withProps'
import type { SearchFieldRootChangeEventDetails } from '../search-field/SearchFieldRoot'

const searchHighlightRoot: RootCapability = (instance, _options, props) => {
  const status = usePart(instance, 'status', {}, 'div')
  return {
    props: withProps(props, {
      children: {
        get: () => (
          <FieldsetRootContext value={null as never}>
            <FormRootContext value={null}>
              <LabelableRootContext value={null}>
                <FieldRootContext value={null}>
                  {followedBy(props.children, status) as JSX.Element}
                </FieldRootContext>
              </LabelableRootContext>
            </FormRootContext>
          </FieldsetRootContext>
        ),
        enumerable: true,
      },
    }),
  }
}

export const searchHighlightParts = createParts(
  searchHighlightPrimitive,
  searchHighlightTags,
  searchHighlightRoot,
)

/**
 * Finds a text in the Content, marks its matches and moves between them.
 * Renders a `<div>` element, with the status region as its last child.
 */
export function SearchHighlightRoot(props: SearchHighlightRootProps): JSX.Element {
  return createComponent(searchHighlightParts.Root, props as never)
}

export interface SearchHighlightRootState extends CoreSearchHighlightState {}

export type SearchHighlightRootActions = SearchHighlightActions
export type SearchHighlightRootQueryChangeEventDetails = SearchFieldRootChangeEventDetails
export type SearchHighlightRootIndexChangeEventDetails = SearchHighlightIndexChangeDetails
export type SearchHighlightRootCountChangeEventDetails = SearchHighlightCountChangeDetails

export interface SearchHighlightRootProps
  extends
    PartProps<SearchHighlightRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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

export namespace SearchHighlightRoot {
  export type State = SearchHighlightRootState
  export type Props = SearchHighlightRootProps
  export type Actions = SearchHighlightRootActions
  export type QueryChangeEventDetails = SearchHighlightRootQueryChangeEventDetails
  export type IndexChangeEventDetails = SearchHighlightRootIndexChangeEventDetails
  export type CountChangeEventDetails = SearchHighlightRootCountChangeEventDetails
  export type Labels = SearchHighlightLabels
  export type Source = SearchHighlightSource
}

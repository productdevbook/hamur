'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createFieldBoundary } from '@hamur/ui-dom/field-boundary'
import { searchHighlightPrimitive, searchHighlightTags } from '@hamur/ui-dom/search-highlight'
import type { SearchHighlightActions } from '@hamur/ui-dom/search-highlight'
import type {
  SearchHighlightCountChangeDetails,
  SearchHighlightIndexChangeDetails,
  SearchHighlightLabels,
  SearchHighlightSource,
  SearchHighlightState as CoreSearchHighlightState,
} from '@hamur/ui-core'
import { FieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { FieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { FormContext } from '../../internals/form-context/FormContext'
import { LabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { createParts, usePart } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { SearchFieldRootChangeEventDetails } from '../../search-field/root/SearchFieldRoot'

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

function Boundary(props: { children?: React.ReactNode }) {
  const [boundary] = React.useState(() => createFieldBoundary())
  return (
    <FieldsetRootContext.Provider value={boundary.fieldsetDisabled}>
      <FormContext.Provider value={boundary.form as unknown as FormContext}>
        <LabelableContext.Provider value={boundary.labelable as unknown as LabelableContext}>
          <FieldRootContext.Provider value={boundary.field as unknown as FieldRootContext}>
            {props.children}
          </FieldRootContext.Provider>
        </LabelableContext.Provider>
      </FormContext.Provider>
    </FieldsetRootContext.Provider>
  )
}

const searchHighlightRoot: RootCapability = (instance, _options, props) => ({
  props: {
    ...props,
    children: (
      <Boundary>
        {props.children as React.ReactNode}
        <Status instance={instance} />
      </Boundary>
    ),
  },
})

export const searchHighlightParts = createParts(
  searchHighlightPrimitive,
  searchHighlightTags,
  searchHighlightRoot,
)

/**
 * Finds a text in the Content, marks its matches and moves between them.
 * Renders a `<div>` element, with the status region as its last child.
 */
export const SearchHighlightRoot =
  searchHighlightParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<SearchHighlightRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface SearchHighlightRootState extends CoreSearchHighlightState {}

export type SearchHighlightRootActions = SearchHighlightActions
export type SearchHighlightRootQueryChangeEventDetails = SearchFieldRootChangeEventDetails
export type SearchHighlightRootIndexChangeEventDetails = SearchHighlightIndexChangeDetails
export type SearchHighlightRootCountChangeEventDetails = SearchHighlightCountChangeDetails

export interface SearchHighlightRootProps extends BaseUIComponentProps<
  'div',
  SearchHighlightRootState
> {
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
  actionsRef?: React.RefObject<SearchHighlightRootActions | null> | undefined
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

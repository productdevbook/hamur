import {
  createComponent,
  createContext,
  createMemo,
  createUniqueId,
  merge,
  omit,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { citationPrimitive } from '@hamur/ui-dom/citation'
import type { PartProps } from '../internals/primitive-popup'
import { useRootInstance } from '../internals/primitive'
import { parts } from './CitationRoot'
import { markersOf, referencesOf, sourcesOf, useCitationText } from './useCitationText'

const SourceContext = createContext<(() => string) | null>(null)

export interface CitationListState {}

export interface CitationListProps extends PartProps<CitationListState> {
  [attribute: string]: any
}

/** The list of the sources. Renders an `<ol>`. */
export function CitationList(props: CitationListProps): JSX.Element {
  return createComponent(parts.List, props as never)
}

export interface CitationListItemState {
  /** Whether the entry was last navigated from or to. */
  active: boolean
  /** The number of the source. */
  number: number | undefined
  /** How many markers cite the source. */
  references: number
}

export interface CitationListItemProps extends PartProps<CitationListItemState> {
  /** The id of the source the entry describes. */
  source: string
  [attribute: string]: any
}

/** The entry of a source, with its number as `value`. Renders an `<li>`. */
export function CitationListItem(props: CitationListItemProps): JSX.Element {
  const key = createUniqueId()
  return createComponent(SourceContext, {
    value: () => props.source,
    get children() {
      return createComponent(parts.ListItem, merge(props, { key }) as never)
    },
  })
}

export interface CitationBackLinkState {}

export interface CitationBackLinkProps extends PartProps<CitationBackLinkState> {
  /** Which of the markers that cite the source it goes to, from 1. */
  reference?: number | undefined
  [attribute: string]: any
}

/**
 * A link from an entry back to a marker in the text. It renders nothing while no marker cites the
 * source. Renders an `<a>`.
 */
export function CitationBackLink(props: CitationBackLinkProps): JSX.Element {
  const instance = useRootInstance(citationPrimitive, 'Citation')
  const source = useContext(SourceContext)
  if (!source) {
    throw new Error('Base UI: <Citation.BackLink> must be placed within <Citation.ListItem>.')
  }
  const key = createUniqueId()
  const text = useCitationText(instance, 'backLink', [sourcesOf, referencesOf, markersOf], () => ({
    source: source(),
    reference: props.reference,
  }))
  const children = createMemo(() => props.children)
  return createComponent(
    parts.BackLink,
    merge(omit(props, 'children'), {
      key,
      get source() {
        return source()
      },
      get children() {
        return children() ?? text()
      },
    }) as never,
  )
}

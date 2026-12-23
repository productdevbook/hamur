'use client'
import * as React from 'react'
import { citationTags, getCitationText } from '@hamur/ui-dom/citation'
import { usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { CitationContext, parts } from '../root/CitationRoot'

const SourceContext = React.createContext<string | null>(null)

type Part<Props> = React.ForwardRefExoticComponent<Props & React.RefAttributes<HTMLElement>>

/**
 * The list of the sources.
 * Renders an `<ol>` element.
 */
export const CitationList = parts.List as unknown as Part<CitationListProps>

/**
 * The entry of a source, with its number as `value` and the id the markers link to.
 * Renders an `<li>` element.
 */
export function CitationListItem(
  componentProps: CitationListItem.Props,
): React.ReactElement | null {
  const instance = useRootInstance(CitationContext, 'Citation')
  const key = React.useId()
  const children = (
    <SourceContext.Provider value={componentProps.source}>
      {componentProps.children}
    </SourceContext.Provider>
  )
  const own = { ...componentProps, partKey: key, children } as UsePartProps
  return usePart(instance, 'listItem', own, citationTags.listItem)
}

/**
 * A link from an entry back to a marker in the text. It renders nothing while no marker cites
 * the source.
 * Renders an `<a>` element.
 */
export function CitationBackLink(
  componentProps: CitationBackLink.Props,
): React.ReactElement | null {
  const instance = useRootInstance(CitationContext, 'Citation')
  const source = React.useContext(SourceContext)
  if (source === null) {
    throw new Error('Base UI: <Citation.BackLink> must be placed within <Citation.ListItem>.')
  }
  const key = React.useId()
  const { reference } = componentProps
  const text = useSelect(instance, (state, options) =>
    getCitationText('backLink', state, options, { source, reference }),
  )
  const children = componentProps.children ?? text
  const own = { ...componentProps, source, partKey: key, children } as UsePartProps
  return usePart(instance, 'backLink', own, citationTags.backLink)
}

export interface CitationListState {}

export interface CitationListProps extends BaseUIComponentProps<'ol', CitationListState> {}

export interface CitationListItemState {
  /**
   * Whether the entry was last navigated from or to.
   */
  active: boolean
  /**
   * The number of the source.
   */
  number: number | undefined
  /**
   * How many markers cite the source.
   */
  references: number
}

export interface CitationListItemProps extends BaseUIComponentProps<'li', CitationListItemState> {
  /**
   * The id of the source the entry describes.
   */
  source: string
}

export interface CitationBackLinkState {}

export interface CitationBackLinkProps extends BaseUIComponentProps<'a', CitationBackLinkState> {
  /**
   * Which of the markers that cite the source it goes to, from 1. It renders nothing while there
   * is no such marker. Without it the link goes to the marker last used, else to the first.
   */
  reference?: number | undefined
}

export namespace CitationList {
  export type Props = CitationListProps
  export type State = CitationListState
}
export namespace CitationListItem {
  export type Props = CitationListItemProps
  export type State = CitationListItemState
}
export namespace CitationBackLink {
  export type Props = CitationBackLinkProps
  export type State = CitationBackLinkState
}

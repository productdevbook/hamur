'use client'
import type * as React from 'react'
import type { TableOfContentsLabels } from '@hamur/ui-core'
import { tableOfContentsPrimitive, tableOfContentsTags } from '@hamur/ui-dom/table-of-contents'
import type { TableOfContentsChangeReason } from '@hamur/ui-dom/table-of-contents'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const tableOfContentsParts = createParts(tableOfContentsPrimitive, tableOfContentsTags)

/**
 * The navigation landmark with the links to the sections of the page. It follows the scroll, and
 * keeps the current Link in view when it scrolls itself.
 * Renders a `<nav>` element.
 */
export const TableOfContentsRoot =
  tableOfContentsParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<TableOfContentsRoot.Props, 'ref'> & React.RefAttributes<HTMLElement>
  >

export interface TableOfContentsRootState {
  /**
   * The `id` of the current section, or `null`.
   */
  value: string | null
}

export interface TableOfContentsRootProps extends BaseUIComponentProps<
  'nav',
  TableOfContentsRootState
> {
  /**
   * The `id` of the current section, or `null` while no Link has a section in the page. The server
   * marks the default one.
   */
  value?: string | null | undefined
  /**
   * The current section when uncontrolled, until the page is read.
   * @default null
   */
  defaultValue?: string | null | undefined
  /**
   * Called when the current section changes: on a scroll, a press of a Link, a change of the URL's
   * fragment, or the first reading of the page. `eventDetails.cancel()` keeps the old value.
   */
  onValueChange?:
    | ((value: string | null, eventDetails: TableOfContentsRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether a section that cannot take focus gets `tabindex="-1"` when its Link is pressed, until it
   * loses focus, so the browser moves focus to it.
   * @default true
   */
  focusTarget?: boolean | undefined
  /**
   * The texts of the table of contents: `root`, the landmark's name when it has no `aria-label` or
   * `aria-labelledby` ("On this page").
   */
  labels?: Partial<TableOfContentsLabels> | undefined
}

export type TableOfContentsRootChangeEventReason = TableOfContentsChangeReason
export type TableOfContentsRootChangeEventDetails =
  BaseUIChangeEventDetails<TableOfContentsRootChangeEventReason>

export namespace TableOfContentsRoot {
  export type State = TableOfContentsRootState
  export type Props = TableOfContentsRootProps
  export type ChangeEventReason = TableOfContentsRootChangeEventReason
  export type ChangeEventDetails = TableOfContentsRootChangeEventDetails
}

/**
 * A list of Items. One inside an Item holds the sections below its own.
 * Renders a `<ul>` element.
 */
export const TableOfContentsList =
  tableOfContentsParts.List as unknown as React.ForwardRefExoticComponent<
    Omit<TableOfContentsList.Props, 'ref'> & React.RefAttributes<HTMLUListElement>
  >

export interface TableOfContentsListState {}

export interface TableOfContentsListProps extends BaseUIComponentProps<
  'ul',
  TableOfContentsList.State
> {}

export namespace TableOfContentsList {
  export type State = TableOfContentsListState
  export type Props = TableOfContentsListProps
}

import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { TableOfContentsLabels } from '@hamur/ui-core'
import { tableOfContentsPrimitive, tableOfContentsTags } from '@hamur/ui-dom/table-of-contents'
import type {
  TableOfContentsChangeDetails,
  TableOfContentsChangeReason,
} from '@hamur/ui-dom/table-of-contents'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const tableOfContentsParts = createParts(tableOfContentsPrimitive, tableOfContentsTags)

export interface TableOfContentsRootState {
  /**
   * The `id` of the current section, or `null`.
   */
  value: string | null
}

/**
 * The navigation landmark with the links to the sections of the page. It follows the scroll, and
 * keeps the current Link in view when it scrolls itself.
 * Renders a `<nav>` element.
 */
export function TableOfContentsRoot(props: TableOfContentsRootProps): JSX.Element {
  return createComponent(tableOfContentsParts.Root, props as never)
}

export interface TableOfContentsRootProps
  extends
    PartProps<TableOfContentsRootState>,
    Omit<JSX.HTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children'> {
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
export type TableOfContentsRootChangeEventDetails = TableOfContentsChangeDetails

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
export function TableOfContentsList(props: TableOfContentsListProps): JSX.Element {
  return createComponent(tableOfContentsParts.List, props as never)
}

export interface TableOfContentsListState {}

export interface TableOfContentsListProps
  extends
    PartProps<TableOfContentsListState>,
    Omit<JSX.HTMLAttributes<HTMLUListElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace TableOfContentsList {
  export type State = TableOfContentsListState
  export type Props = TableOfContentsListProps
}

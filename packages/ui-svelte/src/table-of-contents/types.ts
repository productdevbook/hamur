import type { HTMLAnchorAttributes } from 'svelte/elements'
import type { TableOfContentsLabels } from '@hamur/ui-core'
import type {
  TableOfContentsChangeDetails,
  TableOfContentsChangeReason,
} from '@hamur/ui-dom/table-of-contents'
import type { PartProps } from '../internals/primitive.svelte'

export interface TableOfContentsRootState {
  /** The `id` of the current section, or `null`. */
  value: string | null
}

export interface TableOfContentsRootProps extends PartProps<TableOfContentsRootState> {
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

export interface TableOfContentsListState {}

export interface TableOfContentsListProps extends PartProps<TableOfContentsListState> {}

export interface TableOfContentsItemState {
  /** Whether the Link goes to the current section. */
  active: boolean
}

export interface TableOfContentsItemProps extends PartProps<TableOfContentsItemState> {}

export type TableOfContentsLinkState = TableOfContentsItemState

export interface TableOfContentsLinkProps
  extends PartProps<TableOfContentsLinkState>, Omit<HTMLAnchorAttributes, keyof PartProps> {
  /**
   * The section the link goes to: `#` and its `id`, or a URL with that fragment, which is followed
   * while it is the current page.
   */
  href: string
  [attribute: string]: unknown
}

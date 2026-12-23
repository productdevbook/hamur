import { TableOfContentsItem, TableOfContentsLink } from './item'
import { TableOfContentsList, TableOfContentsRoot } from './parts'

export { TableOfContentsItem, TableOfContentsLink, TableOfContentsList, TableOfContentsRoot }
export type { TableOfContentsListState, TableOfContentsRootState } from './parts'
export type { TableOfContentsItemState, TableOfContentsLinkState } from './item'

/** Every part of the table of contents, for `imports: [TableOfContents]`. */
export const TableOfContents = [
  TableOfContentsRoot,
  TableOfContentsList,
  TableOfContentsItem,
  TableOfContentsLink,
] as const

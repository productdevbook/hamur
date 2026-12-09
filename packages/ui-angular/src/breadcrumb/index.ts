import type { BreadcrumbEntry, BreadcrumbLabels } from '@hamur/ui-core'
import { BreadcrumbCollection } from './collection'
import {
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbRoot,
  BreadcrumbSeparator,
} from './parts'

export {
  BreadcrumbCollection,
  BreadcrumbEllipsis,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbRoot,
  BreadcrumbSeparator,
}
export type { BreadcrumbCollectionContext } from './collection'
export type {
  BreadcrumbEllipsisState,
  BreadcrumbItemState,
  BreadcrumbLinkState,
  BreadcrumbListState,
  BreadcrumbPageState,
  BreadcrumbRootState,
  BreadcrumbSeparatorState,
} from './parts'
export type { BreadcrumbEntry, BreadcrumbLabels }

/** Every part of the breadcrumb, for `imports: [Breadcrumb]`. */
export const Breadcrumb = [
  BreadcrumbRoot,
  BreadcrumbList,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbPage,
  BreadcrumbSeparator,
  BreadcrumbEllipsis,
  BreadcrumbCollection,
] as const

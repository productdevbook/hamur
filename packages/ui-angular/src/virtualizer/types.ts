import type {
  VirtualizerActiveItem,
  VirtualizerAlign,
  VirtualizerItemAria,
  VirtualizerItemMetrics,
  VirtualizerLayout,
  VirtualizerOrientation,
  VirtualizerRange,
  VirtualizerScrollToIndexOptions,
  VirtualizerSizeEstimate,
  VirtualizerSnapshot,
} from '@hamur/ui-core'
import { getVirtualizerHeaderProps } from '@hamur/ui-dom'
import type { VirtualizerItemProps, VirtualizerScrollElement } from '@hamur/ui-dom'

export type {
  VirtualizerActiveItem,
  VirtualizerAlign,
  VirtualizerItemAria,
  VirtualizerItemMetrics,
  VirtualizerItemProps,
  VirtualizerLayout,
  VirtualizerOrientation,
  VirtualizerRange,
  VirtualizerScrollElement,
  VirtualizerScrollToIndexOptions,
  VirtualizerSizeEstimate,
  VirtualizerSnapshot,
}

export interface VirtualizerGroup<Item = unknown> {
  items: readonly Item[]
}

export interface VirtualizerActions {
  scrollToIndex(index: number, options?: VirtualizerScrollToIndexOptions): void
  getItemMetrics(index: number): VirtualizerItemMetrics | null
  getIndexAtOffset(offset: number): number | null
  remeasure(): void
  getSnapshot(): VirtualizerSnapshot
}

export type VirtualizerHeaderProps = ReturnType<typeof getVirtualizerHeaderProps>

export type VirtualizerActiveIndex =
  | number
  | {
      index: number
      scroll?: boolean | undefined
      align?: VirtualizerAlign | undefined
      paddingStart?: number | undefined
      paddingEnd?: number | undefined
    }

/** What `<ng-template hamurVirtualizerItem let-item let-index="index" let-props="props">` receives. */
export interface VirtualizerItemContext<Item = any> {
  $implicit: Item
  index: number
  props: VirtualizerItemProps
}

/** What `<ng-template hamurVirtualizerGroupHeader let-group let-groupIndex="groupIndex" let-props="props">` receives. */
export interface VirtualizerGroupHeaderContext<Item = any> {
  $implicit: VirtualizerGroup<Item>
  groupIndex: number
  props: VirtualizerHeaderProps
}

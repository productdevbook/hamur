import { closest } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import {
  COMPOSITE_COLS_WARNING,
  COMPOSITE_GRID_PROPS_WITHOUT_COLS_WARNING,
  getCompositeItemSizesWarning,
  isCompositeGridCols,
} from '@hamur/ui-core'
import {
  createGridCellMap,
  getGridCellIndexOfCorner,
  getGridCellIndices,
  getGridNavigatedIndex,
  isListIndexDisabled,
} from './listIndex'
import { ARROW_DOWN, ARROW_LEFT, ARROW_RIGHT } from './constants'
import type { KeyboardEventLike, RefLike } from './types'

export interface CompositeGridItemSize {
  width: number
  height: number
}

export interface CompositeGridConfig {
  cols: number
  dense?: boolean | undefined
  itemSizes?: CompositeGridItemSize[] | undefined
}

export interface CompositeGridNavigationState<Event extends KeyboardEventLike = any> {
  event: Event
  elementsRef: RefLike<Array<HTMLElement | null>>
  highlightedIndex: number
  minIndex: number
  maxIndex: number
  orientation: 'horizontal' | 'vertical' | 'both'
  loopFocus: boolean
  onLoop?: ((event: Event, prevIndex: number, nextIndex: number) => number) | undefined
  disabledIndices?: number[] | undefined
  rtl: boolean
}

export type CompositeGridNavigator = (state: CompositeGridNavigationState) => number

/**
 * Builds the grid navigation handler a composite root takes as `grid`. Calling it is the opt-in:
 * a composite that passes no `grid` never references the grid helpers, so bundlers drop them.
 */
export function gridNavigation(config: CompositeGridConfig): CompositeGridNavigator {
  const { cols, dense = false, itemSizes } = config

  return (state) => {
    const {
      disabledIndices,
      elementsRef,
      event,
      highlightedIndex,
      loopFocus,
      maxIndex,
      minIndex,
      onLoop,
      orientation,
      rtl,
    } = state
    const elements = elementsRef.current

    const isDisabled = (index: number) => isListIndexDisabled(elements, index, disabledIndices)
    // Without sizes every item is one cell and the cell index is the item index.
    const sizes = itemSizes ? getSizes(itemSizes, elements.length) : null
    const cellMap = sizes ? createGridCellMap(sizes, cols, dense) : null
    const toItem = (cellIndex: number) => (cellMap ? cellMap[cellIndex] : cellIndex)
    const cellCount = cellMap ? cellMap.length : elements.length

    let minGridIndex = -1
    let maxGridIndex = -1
    for (let cellIndex = 0; cellIndex < cellCount; cellIndex += 1) {
      const itemIndex = toItem(cellIndex)
      if (itemIndex != null && !isDisabled(itemIndex)) {
        if (minGridIndex === -1) {
          minGridIndex = cellIndex
        }
        maxGridIndex = cellIndex
      }
    }

    const disabledItems =
      disabledIndices ||
      elements.flatMap((_, index) => (isListIndexDisabled(elements, index) ? [index] : []))
    const prevIndex = highlightedIndex > maxIndex ? minIndex : highlightedIndex

    if (!cellMap && event.key === ARROW_DOWN) {
      const shortRowIndex = getShortRowIndex(elements, prevIndex, cols, isDisabled)
      if (shortRowIndex !== -1) {
        return shortRowIndex
      }
    }
    // The corner closest to the movement keeps a spanning item from resolving back to itself.
    // eslint-disable-next-line no-nested-ternary
    const corner =
      event.key === ARROW_DOWN ? 'bl' : event.key === (rtl ? ARROW_LEFT : ARROW_RIGHT) ? 'tr' : 'tl'

    const prevCell =
      sizes && cellMap
        ? getGridCellIndexOfCorner(prevIndex, sizes, cellMap, cols, corner)
        : prevIndex
    let loopedCell: number | undefined
    const cellIndex = getGridNavigatedIndex(
      cellMap
        ? cellMap.map((itemIndex) => (itemIndex != null ? elements[itemIndex] : null))
        : elements,
      {
        event,
        orientation,
        loopFocus,
        onLoop: onLoop
          ? (loopEvent, loopPrev, loopNext) => {
              loopedCell = onLoop(loopEvent, loopPrev, loopNext)
              return loopedCell
            }
          : undefined,
        cols,
        // Gaps in the cell map count as disabled so navigation cannot land in them.
        disabledIndices: cellMap
          ? getGridCellIndices([...disabledItems, undefined], cellMap)
          : disabledItems,
        minIndex: minGridIndex,
        maxIndex: maxGridIndex,
        prevIndex: prevCell,
        rtl,
      },
    )

    // The row move drops an `onLoop` result in another row; the app asked for it (a row-to-row wrap).
    if (loopedCell !== undefined && cellIndex === prevCell && loopedCell !== prevCell) {
      return toItem(loopedCell) as number
    }
    return toItem(cellIndex) as number
  }
}

/**
 * Down from a cell whose column the next row is too short to have: the last available cell of
 * that row, or `-1` when the move is not into a short last row.
 */
function getShortRowIndex(
  elements: Array<HTMLElement | null>,
  prevIndex: number,
  cols: number,
  isDisabled: (index: number) => boolean,
) {
  const element = elements[prevIndex]
  if (prevIndex < 0 || !element || closest(element, '[role="row"]')) {
    return -1
  }
  const nextRowStart = (Math.floor(prevIndex / cols) + 1) * cols
  const lastIndex = elements.length - 1
  if (prevIndex + cols <= lastIndex || nextRowStart > lastIndex) {
    return -1
  }
  for (let index = lastIndex; index >= nextRowStart; index -= 1) {
    if (!isDisabled(index)) {
      return index
    }
  }
  return -1
}

function getSizes(itemSizes: CompositeGridItemSize[], count: number) {
  if (itemSizes.length >= count) {
    return itemSizes
  }
  return [...itemSizes, ...Array.from({ length: count - itemSizes.length }, () => ONE_CELL)]
}

const ONE_CELL = { width: 1, height: 1 }

/**
 * The navigator of a public composite root from its grid props, or `undefined` for a flat list.
 * Warns about the props it ignores.
 */
export function getCompositeGrid(config: {
  cols?: number | undefined
  itemSizes?: CompositeGridItemSize[] | undefined
  dense?: boolean | undefined
}): CompositeGridNavigator | undefined {
  const { cols, itemSizes, dense } = config
  if (cols == null) {
    if (process.env.NODE_ENV !== 'production' && (itemSizes != null || dense)) {
      warn(COMPOSITE_GRID_PROPS_WITHOUT_COLS_WARNING)
    }
    return undefined
  }
  if (!isCompositeGridCols(cols)) {
    if (process.env.NODE_ENV !== 'production') {
      warn(COMPOSITE_COLS_WARNING)
    }
    return undefined
  }
  return gridNavigation({ cols, itemSizes, dense })
}

/** Warns when `itemSizes` does not give one size per registered item. */
export function checkCompositeItemSizes(
  itemSizes: CompositeGridItemSize[] | undefined,
  itemCount: number,
) {
  if (process.env.NODE_ENV === 'production' || itemSizes == null || itemCount === 0) {
    return
  }
  if (itemSizes.length !== itemCount) {
    warn(getCompositeItemSizesWarning(itemSizes.length, itemCount))
  }
}

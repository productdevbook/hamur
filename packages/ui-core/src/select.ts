import { SCROLL_EDGE_TOLERANCE_PX, getMaxScrollOffset, normalizeScrollOffset } from './scroll-edges'
import {
  compareItemEquality,
  findItemIndex,
  removeItem,
  resolveSelectedIndex,
} from './item-equality'
import type { ItemEqualityComparer } from './item-equality'
import { stringifyAsLabel, stringifyAsValue } from './value-label'

/** The clicks Select commits only after they started on the item or were virtual. */
export const SELECT_SELECTED_DELAY = 400

/** The squared pointer travel (px) over an unselected item that counts as a drag selection. */
const DRAG_SELECTION_DISTANCE_SQUARED = 64

export type SelectionMode = 'single' | 'multiple' | 'none'

/** Whether the select has a value a person can see: a value serializing to `''` counts as empty. */
export function hasSelectedValue(
  selectedValue: unknown,
  selectionMode: SelectionMode,
  itemToStringValue: ((item: any) => string) | undefined,
): boolean {
  if (selectedValue == null) {
    return false
  }
  if (selectionMode === 'multiple' && Array.isArray(selectedValue)) {
    return selectedValue.length > 0
  }
  return stringifyAsValue(selectedValue, itemToStringValue) !== ''
}

/**
 * What the hidden input holds. In multiple mode the shared input is nameless (the entries are
 * submitted one by one), so its value is irrelevant and a user `itemToStringValue` must not be
 * called with the array.
 */
export function getSerializedSelectValue(
  value: unknown,
  multiple: boolean,
  itemToStringValue: ((item: any) => string) | undefined,
): string {
  if (multiple) {
    return ''
  }
  return stringifyAsValue(value, itemToStringValue)
}

/** What the Field reads as the control's value. */
export function getSelectFieldStringValue(
  value: unknown,
  multiple: boolean,
  itemToStringValue: ((item: any) => string) | undefined,
): string | string[] {
  if (multiple && Array.isArray(value)) {
    return value.map((currentValue) => stringifyAsValue(currentValue, itemToStringValue))
  }
  return stringifyAsValue(value, itemToStringValue)
}

/** Whether `itemValue` is selected. The value is the source of truth, not `selectedIndex`. */
export function isItemValueSelected(
  selectedValue: unknown,
  itemValue: unknown,
  multiple: boolean,
  comparer: ItemEqualityComparer,
): boolean {
  if (multiple) {
    return (
      Array.isArray(selectedValue) &&
      selectedValue.some((selectedItem) => compareItemEquality(itemValue, selectedItem, comparer))
    )
  }
  return compareItemEquality(itemValue, selectedValue, comparer)
}

/** The index of the first value whose serialized value or label is the autofill value, or -1. */
export function findSerializedMatchIndex(
  values: readonly unknown[],
  autofillValue: string,
  itemToStringValue: ((item: any) => string) | undefined,
  itemToStringLabel: ((item: any) => string) | undefined,
): number {
  const lower = autofillValue.toLowerCase()
  return values.findIndex(
    (candidate) =>
      stringifyAsValue(candidate, itemToStringValue).toLowerCase() === lower ||
      stringifyAsLabel(candidate, itemToStringLabel).toLowerCase() === lower,
  )
}

/** The index of the first item whose rendered text is the autofill value, or -1. */
export function findRenderedLabelMatchIndex(
  renderedLabels: ReadonlyArray<string | null | undefined>,
  count: number,
  autofillValue: string,
): number {
  const lower = autofillValue.toLowerCase()
  for (let index = 0; index < count; index += 1) {
    const renderedLabel = renderedLabels[index]
    if (renderedLabel != null && renderedLabel.toLowerCase() === lower) {
      return index
    }
  }
  return -1
}

/**
 * The index of the item a browser autofill value points at: the serialized value or the label of a
 * value first, then the text the item rendered.
 */
export function findAutofillMatchIndex(
  values: readonly unknown[],
  renderedLabels: ReadonlyArray<string | null | undefined>,
  autofillValue: string,
  itemToStringValue: ((item: any) => string) | undefined,
  itemToStringLabel: ((item: any) => string) | undefined,
): number {
  const index = findSerializedMatchIndex(
    values,
    autofillValue,
    itemToStringValue,
    itemToStringLabel,
  )
  if (index !== -1) {
    return index
  }
  return findRenderedLabelMatchIndex(renderedLabels, values.length, autofillValue)
}

/** The value after an item press in multiple mode. */
export function toggleSelectedItem(
  selectedValue: unknown,
  itemValue: unknown,
  selected: boolean,
  comparer: ItemEqualityComparer,
): unknown[] {
  const currentValue = Array.isArray(selectedValue) ? selectedValue : []
  return selected ? removeItem(currentValue, itemValue, comparer) : [...currentValue, itemValue]
}

/** Whether the pointer travelled far enough over an item to count as a drag selection. */
export function isDragSelectionDistance(dragY: number): boolean {
  return dragY ** 2 >= DRAG_SELECTION_DISTANCE_SQUARED
}

export interface SelectItemClaim {
  /** The selected index after this item registered. */
  nextIndex: number | null
  /** Whether this item is the one that aligns the popup. */
  claims: boolean
  /** Whether the item was the holder and lost it. */
  releasesText: boolean
}

/** What an item does to the select's selected index when it registers or its value changes. */
export function claimSelectedIndex(params: {
  index: number
  itemValue: unknown
  values: readonly unknown[]
  selectedValue: unknown
  multiple: boolean
  comparer: ItemEqualityComparer
  currentIndex: number | null
}): SelectItemClaim {
  const { index, itemValue, values, selectedValue, multiple, comparer, currentIndex } = params
  if (multiple && Array.isArray(selectedValue)) {
    const nextIndex = resolveSelectedIndex(
      index,
      itemValue,
      values,
      selectedValue,
      comparer,
      currentIndex,
    )
    const claims = nextIndex === index
    return { nextIndex, claims, releasesText: index === currentIndex && !claims }
  }
  const claims =
    selectedValue !== undefined && compareItemEquality(itemValue, selectedValue, comparer)
  return { nextIndex: claims ? index : currentIndex, claims, releasesText: false }
}

export interface SelectItemsChange {
  /** The value to set, or `undefined` when the value stays. */
  nextValue?: unknown
  /** Whether the selected index and the aligned text must be cleared. */
  clearSelection: boolean
}

/**
 * What the select does with its value when the registered items change and the selected value is
 * no longer among them: it falls back to the initial value when that is registered, else clears.
 */
export function resolveItemsChange(params: {
  previousSize: number
  values: readonly unknown[]
  value: unknown
  initialValue: unknown
  multiple: boolean
  comparer: ItemEqualityComparer
}): SelectItemsChange | null {
  const { previousSize, values, value, initialValue, multiple, comparer } = params
  if (previousSize === 0) {
    return null
  }

  if (!multiple && value != null) {
    if (findItemIndex(values, value, comparer) === -1) {
      const hasInitial =
        initialValue != null && findItemIndex(values, initialValue, comparer) !== -1
      const nextValue = hasInitial ? initialValue : null
      return { nextValue, clearSelection: nextValue === null }
    }
    return null
  }

  if (multiple && Array.isArray(value)) {
    const nextValue = value.filter((selected) => findItemIndex(values, selected, comparer) !== -1)
    if (nextValue.length !== value.length) {
      return { nextValue, clearSelection: nextValue.length === 0 }
    }
  }

  return null
}

export interface ScrollArrowVisibility {
  up: boolean
  down: boolean
}

/** Which scroll arrows show for a scroller at its current offset. */
export function getScrollArrowVisibility(
  scrollTop: number,
  scrollHeight: number,
  clientHeight: number,
): ScrollArrowVisibility {
  const maxScrollTop = getMaxScrollOffset(scrollHeight, clientHeight)
  const normalized = normalizeScrollOffset(scrollTop, maxScrollTop)
  return { up: normalized > 0, down: normalized < maxScrollTop }
}

interface ItemBox {
  offsetTop: number
  offsetHeight: number
}

/**
 * Where a scroll arrow scrolls to next: the offset that brings the next whole item into view
 * under the arrow, or the end of the scroller.
 */
export function getScrollArrowTargetScrollTop(
  items: ReadonlyArray<ItemBox | null>,
  isUp: boolean,
  scrollTop: number,
  clientHeight: number,
  scrollArrowHeight: number,
  maxScrollTop: number,
): number {
  if (isUp) {
    let firstVisibleIndex = 0
    const visibleTop = scrollTop + scrollArrowHeight - SCROLL_EDGE_TOLERANCE_PX

    for (let i = 0; i < items.length; i += 1) {
      const item = items[i]
      if (item && item.offsetTop >= visibleTop) {
        firstVisibleIndex = i
        break
      }
    }

    const targetIndex = Math.max(0, firstVisibleIndex - 1)
    const targetItem = items[targetIndex]
    return targetIndex < firstVisibleIndex && targetItem
      ? normalizeScrollOffset(targetItem.offsetTop - scrollArrowHeight, maxScrollTop)
      : 0
  }

  let lastVisibleIndex = items.length - 1
  const visibleBottom = scrollTop + clientHeight - scrollArrowHeight + SCROLL_EDGE_TOLERANCE_PX

  for (let i = 0; i < items.length; i += 1) {
    const item = items[i]
    if (item && item.offsetTop + item.offsetHeight > visibleBottom) {
      lastVisibleIndex = Math.max(0, i - 1)
      break
    }
  }

  const targetIndex = Math.min(items.length - 1, lastVisibleIndex + 1)
  const targetItem = items[targetIndex]
  return targetIndex > lastVisibleIndex && targetItem
    ? normalizeScrollOffset(
        targetItem.offsetTop + targetItem.offsetHeight - clientHeight + scrollArrowHeight,
        maxScrollTop,
      )
    : maxScrollTop
}

/** The popup's max height when it is a pixel value, else unbounded. */
export function parseMaxPopupHeight(maxHeight: string): number {
  return maxHeight.endsWith('px') ? parseFloat(maxHeight) || Infinity : Infinity
}

export interface AlignedRect {
  top: number
  bottom: number
  left: number
  right: number
  width: number
  height: number
}

export interface AlignedPopupBoxParams {
  direction: 'ltr' | 'rtl'
  triggerRect: AlignedRect
  positionerRect: AlignedRect
  /** The rects of the value shown in the trigger and of the selected item's text. */
  valueRect?: AlignedRect
  textRect?: AlignedRect
  /** The computed styles, as `parseFloat` read them (an unset value is `NaN`). */
  marginTop: number
  marginBottom: number
  minHeight: number
  borderBottom: number
  viewportHeight: number
  viewportWidth: number
}

export interface AlignedPopupBox {
  left: number
  height: number
  idealHeight: number
  scrollTop: number
  viewportHeight: number
  /** The margins and the minimum height with their defaults. */
  marginTop: number
  marginBottom: number
  minHeight: number
}

const ALIGNED_PADDING_X = 5
const TRIGGER_COLLISION_THRESHOLD = 20

/**
 * The first pass of the item-aligned placement: the positioner's left, its height and the offset
 * the list has to be scrolled to so the selected item's text sits over the trigger's value.
 * The `|| N` fallbacks cover an unset value (`NaN`); a literal `0` also takes the default.
 */
export function getAlignedPopupBox(params: AlignedPopupBoxParams): AlignedPopupBox {
  const { direction, triggerRect, positionerRect, valueRect, textRect } = params
  const marginTop = params.marginTop || 10
  const marginBottom = params.marginBottom || 10
  const minHeight = params.minHeight || 100

  const viewportHeight = params.viewportHeight - marginTop - marginBottom
  const availableSpaceBeneathTrigger = viewportHeight - triggerRect.bottom + triggerRect.height

  let alignedLeft =
    direction === 'rtl' ? triggerRect.right - positionerRect.width : triggerRect.left
  let offsetY = 0

  if (textRect && valueRect) {
    alignedLeft =
      positionerRect.left +
      (direction === 'rtl' ? valueRect.right - textRect.right : valueRect.left - textRect.left)
    const valueCenterFromTriggerTop = valueRect.top - triggerRect.top + valueRect.height / 2
    const textCenterFromPositionerTop = textRect.top - positionerRect.top + textRect.height / 2
    offsetY = textCenterFromPositionerTop - valueCenterFromTriggerTop
  }

  const idealHeight = availableSpaceBeneathTrigger + offsetY + marginBottom + params.borderBottom
  const height = Math.min(viewportHeight, idealHeight)
  const maxRight = params.viewportWidth - ALIGNED_PADDING_X
  const maxLeft = maxRight - positionerRect.width
  // `clamp` of the utils package: the bounds win in this order.
  const left = Math.max(ALIGNED_PADDING_X, Math.min(alignedLeft, maxLeft))

  return {
    left,
    height,
    idealHeight,
    scrollTop: idealHeight - height,
    viewportHeight,
    marginTop,
    marginBottom,
    minHeight,
  }
}

export interface AlignedPopupPlacementParams {
  box: AlignedPopupBox
  triggerRect: AlignedRect
  positionerRect: AlignedRect
  textRect?: AlignedRect
  /** The scroller's content height and max scroll offset after the box was applied. */
  scrollHeight: number
  maxScrollTop: number
  maxPopupHeight: number
}

export type AlignedPopupPlacement =
  | { fallback: true }
  | {
      fallback: false
      isTopPositioned: boolean
      /** The positioner height to set (top-positioned only). */
      height: number
      /** The `top` to set (top-positioned only). */
      top: string
      /** The scroll offset to set when the popup is bottom-positioned. */
      scrollTop: number
      /** The y of the transform origin in percent, when the text is known. */
      transformOriginY: number | null
      reachedMaxHeight: boolean
    }

/**
 * The second pass, once the box is applied and the scroller can be measured: whether the popup is
 * pinned to the top or to the bottom of the viewport, or whether aligning is abandoned because the
 * trigger is too close to an edge or the popup would be smaller than its minimum.
 */
export function resolveAlignedPopupPlacement(
  params: AlignedPopupPlacementParams,
): AlignedPopupPlacement {
  const { box, triggerRect, positionerRect, textRect, scrollHeight, maxScrollTop } = params
  const { viewportHeight, idealHeight, scrollTop, minHeight } = box
  const maxHeight = viewportHeight - box.marginTop - box.marginBottom

  const isTopPositioned = scrollTop >= maxScrollTop - SCROLL_EDGE_TOLERANCE_PX
  let height = box.height

  if (isTopPositioned) {
    height = Math.min(viewportHeight, positionerRect.height) - (scrollTop - maxScrollTop)
  }

  // When the trigger is too close to the top or bottom of the viewport, or the minHeight is
  // reached, the popup falls back to aligning to the trigger as the UX is poor otherwise.
  const fallback =
    triggerRect.top < TRIGGER_COLLISION_THRESHOLD ||
    triggerRect.bottom > viewportHeight - TRIGGER_COLLISION_THRESHOLD ||
    Math.ceil(height) + SCROLL_EDGE_TOLERANCE_PX < Math.min(scrollHeight, minHeight)

  if (fallback) {
    return { fallback: true }
  }

  const initialHeight = Math.max(minHeight, height)
  const topOffset = Math.max(0, viewportHeight - idealHeight)

  let transformOriginY: number | null = null
  if (textRect) {
    const popupTop = positionerRect.top
    const popupHeight = positionerRect.height
    const textCenterY = textRect.top + textRect.height / 2
    const percent = popupHeight > 0 ? ((textCenterY - popupTop) / popupHeight) * 100 : 50
    transformOriginY = Math.min(100, Math.max(0, percent))
  }

  return {
    fallback: false,
    isTopPositioned,
    height,
    top: positionerRect.height >= maxHeight ? '0' : `${topOffset}px`,
    scrollTop,
    transformOriginY,
    reachedMaxHeight: initialHeight === viewportHeight || height >= params.maxPopupHeight,
  }
}

export type AlignedScrollPlan =
  | {
      kind: 'edge'
      /** The positioner height to set, when the remaining scroll is consumed in height. */
      height: number | null
      scrollTop: number
      reachedMaxHeight: boolean
    }
  | {
      kind: 'grow'
      /** The positioner height to set; `0` leaves it. */
      height: number
      /** The scroll offset to aim for; `Infinity` asks for the recomputed maximum. */
      scrollTop: number | null
      reachedMaxHeight: boolean
    }

/**
 * A scroll in an item-aligned popup that is not at its maximum height grows the popup instead of
 * scrolling until it reaches that height; this decides the height and the offset to apply.
 */
export function planAlignedScroll(params: {
  currentHeight: number
  maxAvailableHeight: number
  scrollTop: number
  maxScrollTop: number
  isTopPositioned: boolean
  isBottomPositioned: boolean
}): AlignedScrollPlan {
  const { currentHeight, maxAvailableHeight, scrollTop, maxScrollTop, isTopPositioned } = params

  const diff = isTopPositioned ? maxScrollTop - scrollTop : scrollTop
  const nextHeight = Math.min(currentHeight + diff, maxAvailableHeight)

  if (diff <= SCROLL_EDGE_TOLERANCE_PX) {
    const heightDelta = Math.min(Math.max(diff, 0), Math.max(maxAvailableHeight - currentHeight, 0))
    return {
      kind: 'edge',
      height: heightDelta > 0 ? currentHeight + heightDelta : null,
      scrollTop: isTopPositioned ? maxScrollTop : 0,
      reachedMaxHeight:
        maxAvailableHeight - (currentHeight + heightDelta) <= SCROLL_EDGE_TOLERANCE_PX,
    }
  }

  let nextScrollTop: number | null = null
  if (maxAvailableHeight - nextHeight > SCROLL_EDGE_TOLERANCE_PX) {
    nextScrollTop = isTopPositioned ? Infinity : 0
  } else if (params.isBottomPositioned && scrollTop < maxScrollTop) {
    const overshoot = currentHeight + diff - maxAvailableHeight
    nextScrollTop = scrollTop - (diff - overshoot)
  }

  const height = Math.ceil(nextHeight)
  return {
    kind: 'grow',
    height,
    scrollTop: nextScrollTop,
    reachedMaxHeight: height >= maxAvailableHeight - SCROLL_EDGE_TOLERANCE_PX,
  }
}

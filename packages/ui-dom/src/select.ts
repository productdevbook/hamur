import {
  createFieldFocusTracker,
  SCROLL_EDGE_TOLERANCE_PX,
  SELECT_SELECTED_DELAY,
  getAlignedPopupBox,
  getMaxScrollOffset,
  getScrollArrowTargetScrollTop,
  isDragSelectionDistance,
  normalizeScrollOffset,
  parseMaxPopupHeight,
  planAlignedScroll,
  resolveAlignedPopupPlacement,
} from '@hamur/ui-core'
import type { AlignedRect } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { clamp } from '@hamur/ui-utils/clamp'
import { NOOP } from '@hamur/ui-utils/empty'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { platform as floatingPlatform } from '@floating-ui/dom'
import {
  defaultItemEquality,
  flattenLeafItems,
  getSelectFieldStringValue,
  getSerializedSelectValue,
  hasSelectedValue,
  isItemValueSelected,
  isSelectedValueDirty,
  REASONS,
} from '@hamur/ui-core'
import {
  definePrimitive,
  defineOptions,
  fieldControl,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  ChangeAction,
  ChangeDetails,
  FieldState,
  Keyed,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { listboxRoot } from './listbox-engine'
import type { ListboxRootApi } from './listbox-engine'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput } from './primitive/groupField'
import { fieldStateOf } from './primitive/fieldControl'
import { createSelectRuntime } from './popups/selectRuntime'
import type { SelectRuntime } from './popups/selectRuntime'
import { retainedRuntime } from './popups/popupRuntime'
import {
  on,
  openAttrs,
  popupPrimitiveAsleep,
  popupRuntimeState,
  positionerProps,
  starting,
  transitionAttrs,
} from './popups/popupSlots'
import { transformOrigin as TRANSFORM_ORIGIN_VAR } from './popups/CommonPositionerCssVars'
import { Frame, Timeout } from './popups/timeout'
import type { PartTree } from '@hamur/ui-core/primitive/index'

type Scale = { x: number; y: number }

function getScale(element: HTMLElement): Scale {
  // The platform API is async-capable, but the DOM platform returns a plain scale object.
  return floatingPlatform.getScale(element) as Scale
}

function normalizeRect(rect: DOMRect | DOMRectReadOnly, scale: Scale): AlignedRect {
  // A zero scale (a hidden or detached element) would divide to NaN or Infinity.
  const x = scale.x || 1
  const y = scale.y || 1
  const left = rect.x / x
  const top = rect.y / y
  const width = rect.width / x
  const height = rect.height / y
  return { top, left, width, height, right: left + width, bottom: top + height }
}

function getMaxScrollTop(scroller: HTMLElement) {
  return getMaxScrollOffset(scroller.scrollHeight, scroller.clientHeight)
}

const TRANSFORM_STYLE_RESETS = [
  ['transform', 'none'],
  ['scale', '1'],
  ['translate', '0 0'],
] as const

/** Resets the transforms that affect the measurements; the returned function restores them. */
function unsetTransformStyles(popupElement: HTMLElement) {
  const { style } = popupElement
  const originalStyles: Record<string, string> = {}

  for (const [property, value] of TRANSFORM_STYLE_RESETS) {
    originalStyles[property] = style.getPropertyValue(property)
    style.setProperty(property, value, 'important')
  }

  return () => {
    for (const [property] of TRANSFORM_STYLE_RESETS) {
      const originalValue = originalStyles[property]
      if (originalValue) {
        style.setProperty(property, originalValue)
      } else {
        style.removeProperty(property)
      }
    }
  }
}

/** The inline styles the item-aligned placement writes to the positioner. */
export type SelectPositionerStyles = Partial<
  Pick<
    CSSStyleDeclaration,
    | 'top'
    | 'left'
    | 'right'
    | 'height'
    | 'bottom'
    | 'minHeight'
    | 'maxHeight'
    | 'marginTop'
    | 'marginBottom'
  >
>

/** Writes `originalStyles` back to `element`. */
export function clearStyles(element: HTMLElement | null, originalStyles: object) {
  if (element) {
    Object.assign(element.style, originalStyles)
  }
}

const ALIGNED_LIST_STYLE =
  'position: relative;max-height: 100%;overflow-x: hidden;overflow-y: auto;'

/** Styles of the select list when the popup aligns the selected item to the trigger. */
export const SELECT_LIST_FUNCTIONAL_STYLES = {
  position: 'relative',
  maxHeight: '100%',
  overflowX: 'hidden',
  overflowY: 'auto',
} as const

export type SelectAlignOutcome =
  /** Nothing to measure yet. */
  | 'idle'
  /** The popup is placed by Floating UI; the scroll arrows were scheduled. */
  | 'anchored'
  /** The popup was aligned to the selected item. */
  | 'aligned'
  /** Aligning was abandoned; the caller turns `alignItemWithTrigger` off. */
  | 'fallback'

export interface SelectAlignParams {
  open: boolean
  alignItemWithTriggerActive: boolean
  isPositioned: boolean
  transitionStatus: string | undefined
  direction: 'ltr' | 'rtl'
  highlightItemOnHover: boolean
  positionerElement: HTMLElement | null
  popupElement: HTMLElement | null
  triggerElement: HTMLElement | null
  listElement: HTMLElement | null
  /** The `Select.Value` element. */
  valueElement: HTMLElement | null
  /** The text of the selected item, and of the first item when nothing is selected. */
  selectedItemTextElement: HTMLElement | null
  firstItemTextElement: HTMLElement | null
  hasSelectedValue: boolean
  selectedIndex: number | null
  activeIndex: number | null
  hasFirstItem: boolean
  /** Shows or hides the scroll arrows for the scroller. */
  updateScrollArrows: (scroller: HTMLElement) => void
  /** Highlights the first item. */
  highlightFirstItem: () => void
}

/**
 * The item-aligned placement of the select popup: the positioner is sized and scrolled so the
 * selected item's text sits over the value in the trigger, and a scroll of the list grows the
 * popup until it reaches its maximum height. `getParams` is read on every call.
 */
export class SelectAlignController {
  private initialPlaced = false

  private reachedMaxHeight = false

  private originalPositionerStyles: SelectPositionerStyles = {}

  private scrollArrowFrame = new Frame()

  constructor(private getParams: () => SelectAlignParams) {}

  dispose() {
    this.scrollArrowFrame.cancel()
  }

  /** Remembers the positioner's own inline styles, once, before the placement changes them. */
  captureOriginalStyles() {
    const { positionerElement, popupElement } = this.getParams()
    if (
      !positionerElement ||
      !popupElement ||
      Object.keys(this.originalPositionerStyles).length > 0
    ) {
      return
    }

    this.originalPositionerStyles = {
      top: positionerElement.style.top || '0',
      left: positionerElement.style.left || '0',
      right: positionerElement.style.right,
      height: positionerElement.style.height,
      bottom: positionerElement.style.bottom,
      minHeight: positionerElement.style.minHeight,
      maxHeight: positionerElement.style.maxHeight,
      marginTop: positionerElement.style.marginTop,
      marginBottom: positionerElement.style.marginBottom,
    }
  }

  /** Forgets the placement and restores the positioner's own styles. */
  reset() {
    const { positionerElement } = this.getParams()
    this.initialPlaced = false
    this.reachedMaxHeight = false
    clearStyles(positionerElement, this.originalPositionerStyles)
  }

  /** Restores the positioner's own styles, as when aligning is abandoned. */
  restoreStyles() {
    clearStyles(this.getParams().positionerElement, this.originalPositionerStyles)
  }

  /** Closes the popup on window resize while it is aligned; returns the cleanup. */
  listenForResize(onResize: (event: UIEvent) => void): (() => void) | undefined {
    const { positionerElement } = this.getParams()
    if (!positionerElement) {
      return undefined
    }
    return addEventListener(ownerWindow(positionerElement), 'resize', onResize)
  }

  /** The scroll handler of the scroller (the list, or the popup when there is no list). */
  handleScroll = (scroller: HTMLElement) => {
    const params = this.getParams()
    const { positionerElement, popupElement } = params
    if (!positionerElement || !popupElement || !this.initialPlaced) {
      return
    }

    const isTopPositioned = positionerElement.style.top === '0px'
    const isBottomPositioned = positionerElement.style.bottom === '0px'

    if (
      this.reachedMaxHeight ||
      !params.alignItemWithTriggerActive ||
      (!isTopPositioned && !isBottomPositioned)
    ) {
      params.updateScrollArrows(scroller)
      return
    }

    const scale = getScale(positionerElement)
    const currentHeight = positionerElement.getBoundingClientRect().height / (scale.y || 1)
    const doc = ownerDocument(positionerElement)
    const win = ownerWindow(positionerElement)
    const positionerStyles = win.getComputedStyle(positionerElement)
    const marginTop = parseFloat(positionerStyles.marginTop)
    const marginBottom = parseFloat(positionerStyles.marginBottom)
    const maxPopupHeight = parseMaxPopupHeight(win.getComputedStyle(popupElement).maxHeight)
    const maxAvailableHeight = Math.min(
      doc.documentElement.clientHeight - marginTop - marginBottom,
      maxPopupHeight,
    )

    const plan = planAlignedScroll({
      currentHeight,
      maxAvailableHeight,
      scrollTop: scroller.scrollTop,
      maxScrollTop: getMaxScrollTop(scroller),
      isTopPositioned,
      isBottomPositioned,
    })

    if (plan.kind === 'edge') {
      if (plan.height != null) {
        // Consume the remaining scroll in height.
        positionerElement.style.height = `${plan.height}px`
      }
      scroller.scrollTop = plan.scrollTop
    } else {
      if (plan.height !== 0) {
        positionerElement.style.height = `${plan.height}px`
      }

      if (plan.scrollTop != null) {
        // Recompute bounds after resizing (clientHeight likely changed).
        const target = clamp(plan.scrollTop, 0, getMaxScrollTop(scroller))

        // Avoid adjustments that re-trigger scroll events forever.
        if (Math.abs(scroller.scrollTop - target) > SCROLL_EDGE_TOLERANCE_PX) {
          scroller.scrollTop = target
        }
      }
    }

    if (plan.reachedMaxHeight) {
      this.reachedMaxHeight = true
    }

    params.updateScrollArrows(scroller)
  }

  /**
   * Places the popup. Waits for Floating UI's first positioning pass before reading geometry: the
   * final coordinates of an aligned select are replaced, but middleware such as `size()` still sets
   * CSS variables like `--anchor-width`.
   */
  align(): SelectAlignOutcome {
    const params = this.getParams()
    const { positionerElement, popupElement, triggerElement, listElement } = params

    if (
      !params.open ||
      !triggerElement ||
      !positionerElement ||
      !popupElement ||
      (params.alignItemWithTriggerActive && !params.isPositioned) ||
      params.transitionStatus === 'ending'
    ) {
      return 'idle'
    }

    this.initialPlaced = true
    popupElement.style.removeProperty(TRANSFORM_ORIGIN_VAR)

    if (!params.alignItemWithTriggerActive) {
      // The wrapper supplies the scroller: the list owns scrolling once it has mounted, and
      // the caller runs this again (cancelling the stale frame) when that happens.
      this.scrollArrowFrame.request(() => params.updateScrollArrows(listElement || popupElement))
      return 'anchored'
    }

    // Ensure we remove any transforms that can affect the location of the popup
    // and therefore the calculations.
    const restoreTransformStyles = unsetTransformStyles(popupElement)

    try {
      let textElement = params.selectedItemTextElement

      if (!textElement?.isConnected) {
        textElement =
          !params.hasSelectedValue && params.firstItemTextElement?.isConnected
            ? params.firstItemTextElement
            : null
      }

      const valueElement = params.valueElement

      const win = ownerWindow(positionerElement)
      const positionerStyles = win.getComputedStyle(positionerElement)
      const popupStyles = win.getComputedStyle(popupElement)

      const doc = ownerDocument(triggerElement)
      const scale = getScale(triggerElement)
      const triggerRect = normalizeRect(triggerElement.getBoundingClientRect(), scale)
      const positionerRect = normalizeRect(positionerElement.getBoundingClientRect(), scale)
      const scroller = listElement || popupElement
      // Read before the box is applied: the content height, not the height the box leaves.
      const scrollHeight = scroller.scrollHeight

      let valueRect: AlignedRect | undefined
      let textRect: AlignedRect | undefined
      if (textElement && valueElement) {
        valueRect = normalizeRect(valueElement.getBoundingClientRect(), scale)
        textRect = normalizeRect(textElement.getBoundingClientRect(), scale)
      }

      const box = getAlignedPopupBox({
        direction: params.direction,
        triggerRect,
        positionerRect,
        valueRect,
        textRect,
        marginTop: parseFloat(positionerStyles.marginTop),
        marginBottom: parseFloat(positionerStyles.marginBottom),
        minHeight: parseFloat(positionerStyles.minHeight),
        borderBottom: parseFloat(popupStyles.borderBottomWidth),
        viewportHeight: doc.documentElement.clientHeight,
        viewportWidth: doc.documentElement.clientWidth,
      })

      positionerElement.style.left = `${box.left}px`
      positionerElement.style.height = `${box.height}px`
      // `none` (not the invalid `auto`) so the explicit height governs in align mode and isn't
      // clamped by a `max-height` from user CSS.
      positionerElement.style.maxHeight = 'none'
      positionerElement.style.marginTop = `${box.marginTop}px`
      positionerElement.style.marginBottom = `${box.marginBottom}px`
      popupElement.style.height = '100%'

      const placement = resolveAlignedPopupPlacement({
        box,
        triggerRect,
        positionerRect,
        textRect,
        scrollHeight,
        maxScrollTop: getMaxScrollTop(scroller),
        maxPopupHeight: parseMaxPopupHeight(popupStyles.maxHeight),
      })

      // Safari doesn't position the popup correctly when pinch-zoomed.
      const isPinchZoomed = (win.visualViewport?.scale ?? 1) !== 1 && platform.engine.webkit

      if (placement.fallback || isPinchZoomed) {
        this.restoreStyles()
        return 'fallback'
      }

      if (placement.isTopPositioned) {
        positionerElement.style.top = placement.top
        positionerElement.style.height = `${placement.height}px`
        scroller.scrollTop = getMaxScrollTop(scroller)
      } else {
        positionerElement.style.bottom = '0'
        scroller.scrollTop = placement.scrollTop
      }

      if (placement.transformOriginY != null) {
        popupElement.style.setProperty(TRANSFORM_ORIGIN_VAR, `50% ${placement.transformOriginY}%`)
      }

      if (placement.reachedMaxHeight) {
        this.reachedMaxHeight = true
      }

      params.updateScrollArrows(scroller)

      if (
        params.highlightItemOnHover &&
        params.selectedIndex === null &&
        params.activeIndex === null &&
        params.hasFirstItem
      ) {
        params.highlightFirstItem()
      }

      return 'aligned'
    } finally {
      restoreTransformStyles()
    }
  }
}

export interface SelectTriggerParams {
  open: boolean
  /** Whether the popup is aligned to the trigger (it would cover the focused trigger). */
  alignItemWithTriggerActive: boolean
  triggerElement: HTMLElement | null
  positionerElement: HTMLElement | null
  /** The state the items read to tell a drag selection from a press. */
  selection: SelectSelectionState
  closeOnCancelledOpen: (event: MouseEvent) => void
  closeOnFocus: (event: FocusEvent) => void
  forceMountItems: () => void
}

/** Whether a mouseup selects the item it ends on, and the drag that got it there. */
export interface SelectSelectionState {
  allowUnselectedMouseUp: boolean
  allowSelectedMouseUp: boolean
  dragY: number
}

export function createSelectSelectionState(): SelectSelectionState {
  return { allowSelectedMouseUp: false, allowUnselectedMouseUp: false, dragY: 0 }
}

/** Whether the pointer is within the bounds of `element`, incl. its pseudo elements (closure). */
export type PointerWithinBounds = (event: MouseEvent, element: HTMLElement) => boolean

/**
 * The trigger's timers and gestures: the delay after which a mouseup may select, the cancelled
 * open (a press that opened the popup and was released outside of it) and the force mount of the
 * items on focus.
 */
export class SelectTriggerController {
  private focusTimeout = new Timeout()

  private mouseDownTimeout = new Timeout()

  private selectedDelayTimeout = new Timeout()

  constructor(
    private getParams: () => SelectTriggerParams,
    private isMouseWithinBounds: PointerWithinBounds,
  ) {}

  dispose() {
    this.focusTimeout.clear()
    this.mouseDownTimeout.clear()
    this.selectedDelayTimeout.clear()
    this.removeMouseUpListener()
  }

  /**
   * Keeps mouseup selection disabled briefly after the popup opens: a mousedown on the trigger can
   * open the popup under the cursor, and releasing over either the selected item or a neighboring
   * item must not commit an accidental selection. An item can still opt into unselected mouseup
   * sooner after a real drag over it. Returns the cleanup.
   */
  syncOpen(open: boolean): (() => void) | undefined {
    const { selection } = this.getParams()
    if (open) {
      this.selectedDelayTimeout.start(SELECT_SELECTED_DELAY, () => {
        selection.allowUnselectedMouseUp = true
        selection.allowSelectedMouseUp = true
      })
      return () => this.selectedDelayTimeout.clear()
    }

    selection.allowSelectedMouseUp = false
    selection.allowUnselectedMouseUp = false
    selection.dragY = 0

    // Closed before the press's timeout ran: upstream never adds the listener then.
    if (this.mouseDownTimeout.isStarted()) {
      this.mouseDownTimeout.clear()
      this.removeMouseUpListener()
    }
    return undefined
  }

  handleFocus(event: FocusEvent) {
    const params = this.getParams()

    // The popup element shouldn't obscure the focused trigger.
    if (params.open && params.alignItemWithTriggerActive) {
      params.closeOnFocus(event)
    }

    // Saves a re-render on initial click: mounting the items before `open` is true. The cycles
    // could be synced better without a timeout, but this is enough for now.
    this.focusTimeout.start(0, () => {
      this.getParams().forceMountItems()
    })
  }

  /** Whether focus left the trigger for something outside the popup. */
  isBlurOutsidePopup(event: FocusEvent) {
    return !contains(this.getParams().positionerElement, event.relatedTarget as Element | null)
  }

  handleMouseDown() {
    const { open, triggerElement } = this.getParams()
    if (open || !triggerElement) {
      return
    }

    this.removeMouseUpListener()
    const doc = ownerDocument(triggerElement)

    const handleMouseUp = (mouseEvent: MouseEvent) => {
      const { triggerElement: trigger, positionerElement } = this.getParams()
      const mouseUpTarget = getTarget(mouseEvent) as Element | null

      // Don't treat the release as an outside press when it lands on the trigger or inside
      // the popup positioner (or their children).
      const isInside =
        !trigger ||
        contains(trigger, mouseUpTarget) ||
        contains(positionerElement, mouseUpTarget) ||
        this.isMouseWithinBounds(mouseEvent, trigger)

      // Firefox can fire a mouseup on the trigger upon mousedown. Before the press's 0 ms
      // timeout has run, a release that stays inside is ignored and the listener kept, as
      // upstream (which adds the listener from that timeout) never sees it.
      if (isInside && this.mouseDownTimeout.isStarted()) {
        return
      }

      this.removeMouseUpListener()
      if (!isInside) {
        this.getParams().closeOnCancelledOpen(mouseEvent)
      }
    }

    // The listener is added with the press rather than from the timeout: a timer can run several
    // milliseconds late (Chromium clamps nested timers), and a release that came first would be
    // missed, leaving the popup open and the listener to take the next press's release.
    doc.addEventListener('mouseup', handleMouseUp)
    this.removeMouseUpListener = () => {
      doc.removeEventListener('mouseup', handleMouseUp)
      this.removeMouseUpListener = NOOP
    }
    this.mouseDownTimeout.start(0, NOOP)
  }

  private removeMouseUpListener: () => void = NOOP
}

export interface SelectScrollArrowParams {
  isUp: boolean
  scrollerElement: () => HTMLElement | null
  arrowElement: () => HTMLElement | null
  items: () => ReadonlyArray<HTMLElement | null>
  clearHighlight: () => void
  updateScrollArrows: (scroller: HTMLElement) => void
}

/** Scrolls the list item by item while the pointer rests on a scroll arrow. */
export class SelectScrollArrowController {
  private timeout = new Timeout()

  constructor(private getParams: () => SelectScrollArrowParams) {}

  dispose() {
    this.timeout.clear()
  }

  handleMouseMove(event: { movementX: number; movementY: number }) {
    if ((event.movementX === 0 && event.movementY === 0) || this.timeout.isStarted()) {
      return
    }

    this.getParams().clearHighlight()
    this.timeout.start(40, this.scrollNextItem)
  }

  handleMouseLeave() {
    this.timeout.clear()
  }

  private scrollNextItem = () => {
    const params = this.getParams()
    const scroller = params.scrollerElement()
    if (!scroller) {
      return
    }

    params.clearHighlight()
    params.updateScrollArrows(scroller)

    const maxScrollTop = getMaxScrollOffset(scroller.scrollHeight, scroller.clientHeight)
    const scrollTop = normalizeScrollOffset(scroller.scrollTop, maxScrollTop)
    const isScrolledToEdge = scrollTop === (params.isUp ? 0 : maxScrollTop)
    const items = params.items()

    if (scrollTop !== scroller.scrollTop) {
      scroller.scrollTop = scrollTop
    }

    if (isScrolledToEdge) {
      this.timeout.clear()
      return
    }

    if (items.length > 0) {
      const scrollArrowHeight = params.arrowElement()?.offsetHeight || 0
      scroller.scrollTop = getScrollArrowTargetScrollTop(
        items,
        params.isUp,
        scrollTop,
        scroller.clientHeight,
        scrollArrowHeight,
        maxScrollTop,
      )
    }

    this.timeout.start(40, this.scrollNextItem)
  }
}

export type SelectPointerType = 'mouse' | 'touch' | 'pen'

/**
 * What one item remembers between the pointer events of a press, to tell a real click from the
 * click an alignment under the cursor would cause, and to select on mouseup after a drag.
 */
export class SelectItemPressState {
  pointerType: SelectPointerType = 'mouse'

  allowMouseSelection = false

  handlePointerEnter(pointerType: string) {
    this.pointerType = pointerType as SelectPointerType
  }

  handlePointerDown(pointerType: string, selection: SelectSelectionState) {
    this.pointerType = pointerType as SelectPointerType
    this.allowMouseSelection = true
    selection.dragY = 0
  }

  handlePointerMove(
    event: { pointerType: string; buttons: number; movementY: number },
    selection: SelectSelectionState,
  ) {
    if (event.pointerType === 'mouse' && event.buttons === 1) {
      selection.dragY += event.movementY

      if (isDragSelectionDistance(selection.dragY)) {
        selection.allowUnselectedMouseUp = true
      }
    }
  }

  /**
   * Whether a click commits the selection. With alignItemWithTrigger, opening can place an item
   * under the cursor. Real mouse clicks must start on the item, while virtual clicks represent
   * explicit keyboard or assistive technology activation. Consumes the press.
   */
  shouldCommitClick(params: {
    disabled: boolean
    highlighted: boolean
    isVirtualClick: boolean
    clickPointerType: string | undefined
  }) {
    const isMouseClick = this.pointerType !== 'touch'
    const isVirtualMouseClick =
      isMouseClick &&
      params.isVirtualClick &&
      // Generic no-pointer `detail === 0` clicks stay tied to highlight state. Virtual
      // clicks that carry browser pointer data, including an empty string from assistive
      // technology, can activate unhighlighted items.
      (params.clickPointerType !== undefined || params.highlighted)
    const isInvalidMouseClick = isMouseClick && !isVirtualMouseClick && !this.allowMouseSelection

    this.allowMouseSelection = false

    return !(params.disabled || isInvalidMouseClick)
  }

  /**
   * Whether a mouseup selects the item: a drag that never pressed on the item. Regular clicks are
   * committed by the click event. When it does, `activate` focuses and clicks the item.
   */
  handleMouseUp(
    params: { disabled: boolean; selected: boolean },
    selection: SelectSelectionState,
    activate: () => void,
  ) {
    selection.dragY = 0

    if (params.disabled || this.pointerType === 'touch') {
      return
    }

    if (this.allowMouseSelection) {
      return
    }

    const disallowSelectedMouseUp = !selection.allowSelectedMouseUp && params.selected
    const disallowUnselectedMouseUp = !selection.allowUnselectedMouseUp && !params.selected

    if (disallowSelectedMouseUp || disallowUnselectedMouseUp) {
      return
    }

    this.allowMouseSelection = true
    activate()
    this.allowMouseSelection = false
  }
}
const selectOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.lazyAction(
    /* @__PURE__ */ opt.value<unknown, string>({
      controlled: true,
      reasons: [REASONS.itemPress, REASONS.none],
      doc: 'The value of the select. Use when controlled.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<
    ChangeAction<any, ChangeDetails<typeof REASONS.itemPress | typeof REASONS.none>>
  >({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the select shows the new value and its parts have `data-pending`; when it rejects, the select shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: ChangeDetails<typeof REASONS.itemPress | typeof REASONS.none>) => void
  >({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  open: /* @__PURE__ */ opt.value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: /* @__PURE__ */ opt.value<{ current: unknown } | undefined>(),
  modal: /* @__PURE__ */ opt.boolean({ default: true }),
  multiple: /* @__PURE__ */ opt.boolean({ default: false }),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  readOnly: /* @__PURE__ */ opt.boolean({ default: false }),
  required: /* @__PURE__ */ opt.boolean({ default: false }),
  highlightItemOnHover: /* @__PURE__ */ opt.boolean({
    default: true,
  }),
  name: /* @__PURE__ */ opt.string(),
  form: /* @__PURE__ */ opt.string(),
  autoComplete: /* @__PURE__ */ opt.string(),
  id: /* @__PURE__ */ opt.string({ doc: 'The id of the Select.' }),
  items: /* @__PURE__ */ opt.value<unknown>(),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>(),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<(item: any, value: any) => boolean>(),
  isItemDisabled: /* @__PURE__ */ opt.callback<(item: any, index: number) => boolean>(),
  virtualized: /* @__PURE__ */ opt.boolean({ internal: true }),
  renderer: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
})

type SelectFlags = ResolvedOptions<typeof selectOptions>
export interface SelectView {
  readonly value?: unknown
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly open: boolean
  readonly mounted: boolean
  readonly forceMounted: boolean
  readonly alignActive: boolean
  readonly hostActive: boolean
  readonly openMethod: string | null
  readonly scrollUp: boolean
  readonly scrollDown: boolean
  readonly hasList: boolean
  readonly controlsId: string | undefined
  readonly side: string
  readonly align: string
  readonly anchorHidden: boolean
  readonly arrowStyle: string
  readonly arrowUncentered: boolean
  readonly reason: string | null
  readonly transitionStatus: 'starting' | 'ending' | 'idle' | undefined
  readonly positionerStyle: string
  readonly topLayerBox: string
  readonly highlighted: Keyed<unknown>
  readonly field: FieldState
}
type SelectApi = SelectRuntime & ListboxRootApi
interface SelectItemProps {
  readonly value?: unknown
  readonly index?: number | undefined
  readonly label?: string | undefined
  readonly disabled?: boolean | undefined
}

const NO_VALUES: readonly unknown[] = []
/** The value as the parts read it: `null`, or an empty list when multiple, while unset. */
export const selectValueOf = (state: SelectView, options: SelectFlags) =>
  state.value ?? (options.multiple ? NO_VALUES : null)
/** Whether the select, or its Field, is disabled. */
export const isSelectDisabled = (state: SelectView, options: SelectFlags) =>
  Boolean(state.field.disabled || options.disabled)
const comparerOf = (options: SelectFlags) => options.isItemEqualToValue ?? defaultItemEquality
const isItemSelected = (state: SelectView, options: SelectFlags, value: unknown) =>
  isItemValueSelected(
    selectValueOf(state, options),
    value ?? null,
    options.multiple,
    comparerOf(options),
  )
/** Whether the item of `value` is selected. */
export const isSelectItemSelected = (state: SelectView, options: SelectFlags, value: unknown) =>
  isItemSelected(state, options, value)
const hasValue = (state: SelectView, options: SelectFlags) =>
  hasSelectedValue(
    selectValueOf(state, options),
    options.multiple ? 'multiple' : 'single',
    options.itemToStringValue,
  )
const runtimeOf = (api: unknown) => api as SelectApi
const aria = (value: boolean) => (value ? 'true' : undefined)
const itemDisabled = (state: SelectView, options: SelectFlags, props: SelectItemProps) =>
  isSelectDisabled(state, options) || Boolean(props.disabled)
/** The id of the element with the `listbox` role: the List's, else the Popup's. */
const listIdOf = (state: SelectView) =>
  state.field.controlId ? `${state.field.controlId}-list` : undefined
const sideOf = (state: SelectView) => (state.alignActive ? 'none' : state.side)

interface SelectCollection {
  values: readonly unknown[]
  labels: readonly (string | null)[]
  indexes: Map<unknown, number>
}
const collections = new WeakMap<object, SelectCollection>()
/**
 * The `items` of a Select as the list's data: every value in order, its label, its position. A
 * record maps values to labels; groups are flattened.
 */
export function getSelectCollection(items: unknown): readonly { value: unknown; label: unknown }[] {
  if (!items || typeof items !== 'object') return []
  if (!Array.isArray(items)) {
    return Object.entries(items).map(([value, label]) => ({ value, label }))
  }
  return flattenLeafItems(items as never) as readonly { value: unknown; label: unknown }[]
}
const collectionOf = (items: object): SelectCollection => {
  let collection = collections.get(items)
  if (!collection) {
    const entries = getSelectCollection(items)
    const values = entries.map((entry) => entry.value)
    collection = {
      values,
      labels: entries.map((entry) => (typeof entry.label === 'string' ? entry.label : null)),
      indexes: new Map(values.map((value, index) => [value, index])),
    }
    collections.set(items, collection)
  }
  return collection
}
/** Whether the list navigates `items` by index: an internal `virtualized`, or a Virtualizer. */
const isWindowed = (state: SelectView, options: SelectFlags) =>
  (options.virtualized || state.hostActive) && options.items != null

export const selectState = (options: SelectFlags) => ({
  ...popupRuntimeState(Boolean(options.open ?? options.defaultOpen), {}),
  openMethod: null as string | null,
  alignActive: false,
  hostActive: false,
  scrollUp: false,
  scrollDown: false,
  hasList: false,
  controlsId: undefined as string | undefined,
  forceMounted: false,
})

type GatePart = { api: unknown; el: Element; props: Record<string, any> }
type Preventable = Event & { preventBaseUIHandler(): void }

// Before the engine's handlers: Select commits an item itself and gates hover and Space.
const gate = {
  name: 'selectGate',
  slots: {
    popup: {
      on: {
        keydown: (event: Preventable, part: GatePart) =>
          runtimeOf(part.api).popupKeyDown(event as never),
        focusout: (event: Preventable, part: GatePart) => runtimeOf(part.api).popupFocusOut(event),
      },
    },
    item: {
      on: {
        keydown(event: Preventable, part: GatePart) {
          const { listbox } = runtimeOf(part.api)
          if ((event as unknown as KeyboardEvent).key !== ' ' || !listbox.typing) return
          listbox.onKeyDown(event as never)
          event.preventDefault()
          event.preventBaseUIHandler()
        },
        click(event: Preventable, part: GatePart) {
          runtimeOf(part.api).itemEvent('click', event, part.el as HTMLElement, part.props)
          event.preventBaseUIHandler()
        },
        mousemove(event: Preventable, part: GatePart) {
          const api = runtimeOf(part.api)
          if (!api.itemEvent('mousemove', event, part.el as HTMLElement, part.props)) {
            event.preventBaseUIHandler()
          }
        },
      },
    },
  },
}

/**
 * A Select's side of its Field (`GroupFieldLink`): the value it registers, submits and validates,
 * with the trigger as the labelable control, its id the root's `id` or the labelable scope's.
 */
export class SelectFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    const view = () => viewOf(instance)
    super(instance, {
      value: () => selectValueOf(view().state, view().options),
      registration: (_, __, disabled) => ({ enabled: !disabled, name: view().options.name }),
      formValue: (value) =>
        getSelectFieldStringValue(value, view().options.multiple, view().options.itemToStringValue),
      filled: () => hasValue(view().state, view().options),
      dirty: (value, initial) => isSelectedValueDirty(value, initial, comparerOf(view().options)),
      fillsOnMount: true,
      clearsControlId: false,
      errorsName: (_, field) => field.name ?? view().options.name,
      control: () => runtimeOf(instance.api).triggerElement(),
    })
  }

  private track: ((focused: boolean) => void) | undefined
  private disabled = false

  /** `input.disabled` is the root's prop as rendered, when the renderer writes the options later. */
  override write(input: GroupFieldInput & { disabled?: boolean | undefined }) {
    super.write(input)
    const { field } = input
    const own = 'disabled' in input ? input.disabled : viewOf(this.instance).options.disabled
    const disabled = Boolean(field.disabled || own)
    if (disabled && !this.disabled) this.track?.(false)
    this.disabled = disabled
    if (!this.track) this.instance.own(() => this.track?.(false))
    this.track ??= createFieldFocusTracker(
      () => this.disabled,
      field.focusOwnerRef,
      (focused) => input.field.setFocused(focused),
    )
    // The trigger's focus goes through the tracker: a disable or an unmount clears it.
    const tracked = Object.create(field, { setFocused: { value: this.track } })
    const api = this.instance.api as unknown as { setField(...args: unknown[]): void }
    api.setField(fieldStateOf(field, input.id, input.id), tracked, input.form)
  }
}

/** The list's data while a Virtualizer windows it; a pointer highlight does not scroll. */
const windowedParams = (options: SelectFlags, api: SelectApi) => {
  const collection = collectionOf(options.items as object)
  const indexOf = (value: unknown) => collection.indexes.get(value) ?? -1
  return {
    items: collection.values,
    virtualized: true,
    itemToStringLabel: (value: unknown) =>
      collection.labels[indexOf(value)] ??
      (options.itemToStringLabel ? options.itemToStringLabel(value) : String(value ?? '')),
    isItemDisabled: options.isItemDisabled
      ? (value: unknown) => options.isItemDisabled!(value, indexOf(value))
      : undefined,
    onItemHighlighted: (_: unknown, details: { reason: string; index: number }) => {
      if (details.reason !== 'pointer') api.virtualizer.get()?.scrollToIndex(details.index)
    },
  }
}

const itemEvent = (type: string) => (event: Event, part: GatePart) =>
  void runtimeOf(part.api).itemEvent(type, event, part.el as HTMLElement, part.props)
const triggerEvent = (type: string) => (event: Event, part: GatePart) =>
  runtimeOf(part.api).triggerEvent(type, event, part.el, part.props.disabled)
const viewOf = (instance: AnyInstance) => ({
  state: instance.state as unknown as SelectView,
  options: instance.options as unknown as SelectFlags,
})

/**
 * Select as a primitive on the popup layer (01 · The primitive, Popup layer; BN-489). The runtime
 * (`popups/selectRuntime.ts`) keeps the store and runs the open path with `selectPreset`; the
 * highlight, typeahead and the item registry are the listbox engine's (`listboxRoot` on the popup,
 * in virtual focus), and real focus follows the highlight. The trigger is the Field's control.
 */
export const selectPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'select',
  options: selectOptions,
  uses: [
    {
      name: 'popup',
      capability: { name: 'popup', slots: ['portal'], portal: 'portal', portalOptional: true },
    },
    gate,
    /* @__PURE__ */ listboxRoot({
      slot: 'popup',
      params: (state: SelectView, options: SelectFlags, api: SelectApi) => ({
        multiple: options.multiple,
        readOnly: options.readOnly,
        disabled: isSelectDisabled(state, options),
        orientation: 'vertical',
        loopFocus: false,
        direction: 'ltr',
        focus: 'virtual',
        ranges: false,
        leaveOnBlur: 'microtask',
        isItemEqualToValue: comparerOf(options),
        ...(isWindowed(state, options) && windowedParams(options, api)),
        onHighlightChange: (value: unknown) => api.onHighlightChange(value),
        onItemsChange: () => api.itemsChanged(),
        typeaheadFromSelected: true,
        typeaheadSkips: (element: Element | null) =>
          element?.getAttribute('aria-disabled') === 'true',
        commit: () => {},
      }),
      value: selectValueOf,
      meta: (_: SelectView, options: SelectFlags, props: SelectItemProps) => ({
        value: props.value ?? null,
        disabled: Boolean(options.isItemDisabled?.(props.value ?? null, props.index ?? -1)),
        label: props.label,
        index: props.index,
      }),
    }),
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      native: (_: SelectFlags, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      disabled: (state: SelectView, options: SelectFlags, props: { disabled?: boolean }) =>
        isSelectDisabled(state, options) || Boolean(props.disabled),
    }),
    /* @__PURE__ */ pressable({
      slot: 'item',
      native: (_: SelectFlags, props: { nativeButton?: boolean }) => Boolean(props.nativeButton),
      disabled: (state: SelectView, options: SelectFlags, props: SelectItemProps) =>
        itemDisabled(state, options, props),
      focusableWhenDisabled: (_: SelectFlags, props: { nativeButton?: boolean }) =>
        Boolean(props.nativeButton),
      composite: () => true,
    }),
    /* @__PURE__ */ fieldControl({
      slot: 'trigger',
      parts: ['label'],
      value: selectValueOf,
      disabled: isSelectDisabled,
    }),
  ],
  state: selectState,
  asleep: popupPrimitiveAsleep,
  api: /* @__PURE__ */ retainedRuntime((kernel) =>
    createSelectRuntime(kernel, {
      listbox: () => (kernel.instance.api as unknown as ListboxRootApi).listbox,
      value: () => {
        const { state, options } = viewOf(kernel.instance)
        return selectValueOf(state, options)
      },
      hasValue: () => {
        const { state, options } = viewOf(kernel.instance)
        return hasValue(state, options)
      },
      disabled: () => {
        const { state, options } = viewOf(kernel.instance)
        return isSelectDisabled(state, options)
      },
      field: () => (kernel.instance.api as unknown as { fieldScope(): any }).fieldScope(),
      setValue: (value, reason, event) =>
        kernel.change('value', value, { reason, event: event ?? new Event('base-ui') }),
    }),
  ),
  slots: (slot) => {
    // A slot per direction: with one slot both arrows would be one part, sharing its exit.
    const scrollArrow = (direction: 'up' | 'down') =>
      slot({
        props: {
          direction: /* @__PURE__ */ opt.enum(['up', 'down'], {
            internal: true,
            default: direction,
          }),
          keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
          transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
            internal: true,
          }),
        },
        attrs: {
          'aria-hidden': 'true',
          'data-direction': (_, __, props) => props.direction,
          'data-visible': (state, _, props) =>
            on(props.direction === 'up' ? state.scrollUp : state.scrollDown),
          'data-side': sideOf,
          'data-starting-style': (_, __, props) => on(props.transitionStatus === 'starting'),
          'data-ending-style': (_, __, props) => on(props.transitionStatus === 'ending'),
          style: 'position: absolute;',
        },
        state: (state, _, props) => ({
          direction: props.direction,
          visible: props.direction === 'up' ? state.scrollUp : state.scrollDown,
          side: sideOf(state),
          transitionStatus: props.transitionStatus,
        }),
        present: (state, _, props) =>
          props.keepMounted || (props.direction === 'up' ? state.scrollUp : state.scrollDown),
        on: {
          mousemove: (event, part) =>
            runtimeOf(part.api).scrollArrowEvent('mousemove', event, part.el),
          mouseleave: (event, part) =>
            runtimeOf(part.api).scrollArrowEvent('mouseleave', event, part.el),
        },
        bind: (el, part) => runtimeOf(part.api).bindScrollArrow(el as HTMLElement, direction),
      })
    return {
      trigger: slot({
        props: {
          key: /* @__PURE__ */ opt.id({ internal: true }),
          nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
          disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        },
        attrs: {
          type: (_, __, props) => (props.nativeButton ? 'button' : undefined),
          role: 'combobox',
          tabindex: (state, options, props) =>
            isSelectDisabled(state, options) || props.disabled ? '-1' : '0',
          'aria-haspopup': 'listbox',
          'aria-expanded': (state) => String(state.open),
          'aria-controls': (state) => (state.open ? state.controlsId : undefined),
          'aria-readonly': (_, options) => aria(options.readOnly),
          'aria-required': (_, options) => aria(options.required),
          'data-popup-open': (state) => on(state.open),
          'data-pressed': (state) => on(state.open && state.reason === REASONS.triggerPress),
          'data-disabled': (state, options, props) =>
            on(isSelectDisabled(state, options) || props.disabled),
          'data-readonly': (_, options) => on(options.readOnly),
          'data-required': (_, options) => on(options.required),
          'data-placeholder': (state, options) => on(!hasValue(state, options)),
          'data-popup-side': (state) => (state.mounted ? state.side : undefined),
          'data-pending': (state: SelectView) => on(state.pending === true),
        },
        on: {
          pointerdown: triggerEvent('pointerdown'),
          mousedown: triggerEvent('mousedown'),
          keydown: triggerEvent('keydown'),
          focus: triggerEvent('focus'),
          blur: triggerEvent('blur'),
        },
        press: (part, event) =>
          runtimeOf(part.api).triggerEvent('click', event, part.el, part.props.disabled),
        bind: (el, part) => runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
        state: (state: SelectView, options, props) => ({
          open: state.open,
          disabled: isSelectDisabled(state, options) || props.disabled,
          readOnly: options.readOnly,
          required: options.required,
          placeholder: !hasValue(state, options),
          pending: state.pending === true,
          actionError: state.actionError,
        }),
      }),
      value: slot({
        attrs: {
          'data-placeholder': (state, options) => on(!hasValue(state, options)),
          'data-pending': (state: SelectView) => on(state.pending === true),
        },
        bind: (el, part) => runtimeOf(part.api).bindValue(el as HTMLElement),
        state: (state: SelectView, options) => ({
          value: selectValueOf(state, options),
          placeholder: !hasValue(state, options),
          pending: state.pending === true,
          actionError: state.actionError,
        }),
      }),
      icon: slot({
        attrs: {
          'aria-hidden': 'true',
          'data-popup-open': (state) => on(state.open),
          'data-pending': (state: SelectView) => on(state.pending === true),
        },
        state: (state: SelectView) => ({
          open: state.open,
          pending: state.pending === true,
          actionError: state.actionError,
        }),
      }),
      label: slot({}),
      portal: slot({
        props: { container: /* @__PURE__ */ opt.value() },
        attrs: { 'data-base-ui-portal': '' },
        present: (state) => state.mounted || state.forceMounted,
        bind: (el, part) => runtimeOf(part.api).bindPortal(el as HTMLElement, part),
      }),
      backdrop: slot({
        attrs: {
          role: 'presentation',
          hidden: (state) => on(!state.mounted),
          style: 'user-select: none;-webkit-user-select: none;',
          ...openAttrs,
          ...transitionAttrs,
        },
        state: (state) => ({ open: state.open, transitionStatus: state.transitionStatus }),
      }),
      positioner: slot({
        props: {
          ...positionerProps(),
          alignItemWithTrigger: /* @__PURE__ */ opt.boolean({
            default: true,
          }),
        },
        attrs: {
          role: 'presentation',
          hidden: (state) => on(!state.mounted),
          inert: (state) => on(!state.open),
          style: (state) =>
            `${state.alignActive ? `${state.topLayerBox}position: fixed;` : state.positionerStyle}${
              state.open ? '' : 'pointer-events: none;'
            }${starting(state)}`,
          ...openAttrs,
          'data-side': sideOf,
          'data-align': (state) => state.align,
          'data-anchor-hidden': (state) => on(state.anchorHidden),
        },
        bind: (el, part) => runtimeOf(part.api).bindPositioner(el as HTMLElement, part),
        state: (state) => ({
          open: state.open,
          side: sideOf(state),
          align: state.align,
          anchorHidden: state.anchorHidden,
        }),
      }),
      popup: slot({
        props: { finalFocus: /* @__PURE__ */ opt.value() },
        attrs: {
          role: (state) => (state.hasList ? 'presentation' : 'listbox'),
          id: (state, _, props) =>
            (props as { id?: string }).id ?? (state.hasList ? undefined : listIdOf(state)),
          tabindex: '-1',
          'data-base-ui-focusable': '',
          'aria-multiselectable': (state, options) => aria(!state.hasList && options.multiple),
          'aria-readonly': (state, options) => aria(!state.hasList && options.readOnly),
          style: (state) =>
            `${state.alignActive ? (state.hasList ? 'height: 100%;' : ALIGNED_LIST_STYLE) : ''}${starting(state)}`,
          ...openAttrs,
          ...transitionAttrs,
          'data-side': sideOf,
          'data-align': (state) => state.align,
        },
        on: {
          pointerdown: (event, part) => runtimeOf(part.api).popupEvent('pointerdown', event),
          mousedown: (event, part) => runtimeOf(part.api).popupEvent('mousedown', event),
          scroll: (event, part) => runtimeOf(part.api).popupScroll(event),
        },
        bind: (el, part) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
        state: (state) => ({
          open: state.open,
          side: sideOf(state),
          align: state.align,
          transitionStatus: state.transitionStatus,
        }),
      }),
      list: slot({
        attrs: {
          id: listIdOf,
          role: 'listbox',
          'aria-multiselectable': (_, options) => aria(options.multiple),
          'aria-readonly': (_, options) => aria(options.readOnly),
          style: (state) => (state.alignActive ? ALIGNED_LIST_STYLE : undefined),
        },
        on: { scroll: (event, part) => runtimeOf(part.api).popupScroll(event) },
        bind: (el, part) => runtimeOf(part.api).bindList(el as HTMLElement),
      }),
      item: slot({
        props: {
          key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
          value: /* @__PURE__ */ opt.value<any>({ default: null }),
          label: /* @__PURE__ */ opt.string(),
          index: /* @__PURE__ */ opt.number({ internal: true }),
          disabled: /* @__PURE__ */ opt.boolean({ default: false }),
          nativeButton: /* @__PURE__ */ opt.boolean({ default: false }),
        },
        attrs: {
          role: 'option',
          'aria-selected': (state, options, props) =>
            String(isItemSelected(state, options, props.value)),
          'aria-disabled': (state, options, props) => aria(itemDisabled(state, options, props)),
          tabindex: (state, _, props) =>
            state.highlighted.is(props.value ?? null) && state.open ? '0' : '-1',
          'data-selected': (state, options, props) =>
            on(isItemSelected(state, options, props.value)),
          'data-highlighted': (state, _, props) => on(state.highlighted.is(props.value ?? null)),
          'data-disabled': (state, options, props) => on(itemDisabled(state, options, props)),
        },
        on: {
          pointerenter: itemEvent('pointerenter'),
          pointerdown: itemEvent('pointerdown'),
          pointermove: itemEvent('pointermove'),
          pointerleave: itemEvent('pointerleave'),
          mouseup: itemEvent('mouseup'),
        },
        bind: (_, part) => {
          let value = part.props.value
          return part.watchProps?.(() => {
            if (Object.is(value, part.props.value)) return
            value = part.props.value
            runtimeOf(part.api).itemsChanged()
          })
        },
        state: (state, options, props) => ({
          disabled: itemDisabled(state, options, props),
          selected: isItemSelected(state, options, props.value),
          highlighted: state.highlighted.is(props.value ?? null),
        }),
      }),
      itemText: slot({
        bind: (el, part) => runtimeOf(part.api).bindItemText(el as HTMLElement),
      }),
      itemIndicator: slot({
        props: {
          value: /* @__PURE__ */ opt.value<any>({ internal: true }),
          keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
          transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
            internal: true,
          }),
        },
        attrs: {
          'aria-hidden': 'true',
          'data-selected': (state, options, props) =>
            on(isItemSelected(state, options, props.value)),
          'data-starting-style': (_, __, props) => on(props.transitionStatus === 'starting'),
          'data-ending-style': (_, __, props) => on(props.transitionStatus === 'ending'),
        },
        present: (state, options, props) =>
          props.keepMounted || isItemSelected(state, options, props.value),
        state: (state, options, props) => ({
          selected: isItemSelected(state, options, props.value),
          transitionStatus: props.transitionStatus,
        }),
      }),
      group: slot({
        props: { labelId: /* @__PURE__ */ opt.string({ internal: true }) },
        attrs: { role: 'group', 'aria-labelledby': (_, __, props) => props.labelId },
      }),
      groupLabel: slot({ attrs: { 'aria-hidden': 'true' } }),
      separator: slot({
        props: {
          orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
            default: 'horizontal',
          }),
        },
        attrs: {
          role: 'presentation',
          'data-orientation': (_, __, props) => props.orientation,
        },
        state: (_, __, props) => ({ orientation: props.orientation as 'horizontal' | 'vertical' }),
      }),
      arrow: slot({
        attrs: {
          'aria-hidden': 'true',
          style: (state) => state.arrowStyle,
          ...openAttrs,
          'data-side': sideOf,
          'data-align': (state) => state.align,
          'data-uncentered': (state) => on(state.arrowUncentered),
        },
        present: (state) => !state.alignActive,
        bind: (el, part) => runtimeOf(part.api).bindArrow(el, part),
      }),
      scrollUpArrow: scrollArrow('up'),
      scrollDownArrow: scrollArrow('down'),
      input: slot({
        attrs: {
          name: (_, options) => (options.multiple ? undefined : options.name),
          form: (_, options) => options.form,
          autocomplete: (_, options) => options.autoComplete,
          value: (state, options) =>
            getSerializedSelectValue(
              selectValueOf(state, options),
              options.multiple,
              options.itemToStringValue,
            ),
          disabled: (state, options) => on(isSelectDisabled(state, options)),
          required: (state, options) =>
            on(options.required && !(options.multiple && hasValue(state, options))),
          readonly: (_, options) => on(options.readOnly),
          tabindex: '-1',
          'aria-hidden': 'true',
        },
      }),
    }
  },
})

/** What `Icon` renders when it has no children of its own. */
export const selectIconGlyph = '▼'

/** The element each part renders as. */
export const selectTags = {
  trigger: 'button',
  value: 'span',
  icon: 'span',
  label: 'div',
  portal: 'div',
  backdrop: 'div',
  positioner: 'div',
  popup: 'div',
  list: 'div',
  item: 'div',
  itemText: 'div',
  itemIndicator: 'span',
  group: 'div',
  groupLabel: 'div',
  separator: 'div',
  arrow: 'div',
  scrollUpArrow: 'div',
  scrollDownArrow: 'div',
  input: 'input',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const selectDocs = {
  component: 'Select',
  source: 'packages/ui-dom/src/select.ts',
  parts: {
    Arrow: {
      slot: 'arrow',
      export: 'SelectArrow',
      description:
        'Displays an element positioned against the select popup anchor.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present when the select popup is open.',
        'data-closed': 'Present when the select popup is closed.',
        'data-side': 'Indicates which side the popup is positioned relative to the trigger.',
        'data-align': 'Indicates how the popup is aligned relative to specified side.',
        'data-uncentered': 'Present when the select arrow is uncentered.',
      },
    },
    Backdrop: {
      slot: 'backdrop',
      export: 'SelectBackdrop',
      description: 'An overlay displayed beneath the select popup.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present when the select is open.',
        'data-closed': 'Present when the select is closed.',
        'data-starting-style': 'Present when the select begins animating in.',
        'data-ending-style': 'Present when the select is animating out.',
      },
    },
    Group: {
      slot: 'group',
      export: 'SelectGroup',
      description:
        'Groups related select items with the corresponding label.\nRenders a `<div>` element.',
      attributes: {},
    },
    GroupLabel: {
      accepted: ['id'],
      slot: 'groupLabel',
      export: 'SelectGroupLabel',
      description:
        'An accessible label that is automatically associated with its parent group.\nRenders a `<div>` element.',
      attributes: {},
    },
    Icon: {
      slot: 'icon',
      export: 'SelectIcon',
      description:
        'An icon that indicates that the trigger button opens a select popup.\nRenders a `<span>` element.',
      attributes: {
        'data-popup-open': 'Present when the corresponding popup is open.',
        'data-pending': 'Present while a `valueChangeAction` run is pending or waiting.',
      },
    },
    Item: {
      slot: 'item',
      export: 'SelectItem',
      description: 'An individual option in the select popup.\nRenders a `<div>` element.',
      props: {
        label: {
          type: 'string',
          default: null,
          description:
            'Specifies the text label to use when the item is matched during keyboard text navigation.\n\nDefaults to the item text content if not provided.',
        },
        value: {
          type: 'any',
          default: 'null',
          description: 'A unique value that identifies this select item.',
        },
        nativeButton: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `true` if the rendered element is a native button.',
        },
        disabled: {
          type: 'boolean',
          default: 'false',
          description: 'Whether the component should ignore user interaction.',
        },
        children: { type: 'React.ReactNode', default: null, description: '' },
      },
      attributes: {
        'data-selected': 'Present when the select item is selected.',
        'data-highlighted': 'Present when the select item is highlighted.',
        'data-disabled': 'Present when the select item is disabled.',
      },
    },
    ItemIndicator: {
      internal: ['data-selected'],
      slot: 'itemIndicator',
      export: 'SelectItemIndicator',
      description: 'Indicates whether the select item is selected.\nRenders a `<span>` element.',
      props: {
        children: { type: 'React.ReactNode', default: null, description: '' },
        keepMounted: {
          type: 'boolean',
          default: null,
          description: 'Whether to keep the HTML element in the DOM when the item is not selected.',
        },
      },
      attributes: {
        'data-starting-style': 'Present when the indicator begins animating in.',
        'data-ending-style': 'Present when the indicator is animating out.',
      },
    },
    ItemText: {
      slot: 'itemText',
      export: 'SelectItemText',
      description: 'A text label of the select item.\nRenders a `<div>` element.',
      attributes: {},
    },
    Label: {
      internal: [
        'data-touched',
        'data-dirty',
        'data-filled',
        'data-focused',
        'data-valid',
        'data-invalid',
      ],
      slot: 'label',
      export: 'SelectLabel',
      description:
        'An accessible label that is automatically associated with the select trigger.\nRenders a `<div>` element.',
      props: {
        className: {
          type: 'string | ((state: FieldRootState) => string | undefined)',
          description:
            "CSS class applied to the element, or a function that\nreturns a class based on the component's state.",
        },
        style: {
          type: 'React.CSSProperties | ((state: FieldRootState) => React.CSSProperties | undefined)',
          description:
            "Style applied to the element, or a function that\nreturns a style object based on the component's state.",
        },
        render: {
          type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<HTMLProps, FieldRootState>',
          description:
            "Allows you to replace the component's HTML element\nwith a different tag, or compose it with another component.\n\nAccepts a `ReactElement` or a function that returns the element to render.",
        },
      },
      attributes: {},
    },
    List: {
      slot: 'list',
      export: 'SelectList',
      description: 'A container for the select items.\nRenders a `<div>` element.',
      attributes: {},
    },
    Popup: {
      internal: ['data-base-ui-focusable'],
      slot: 'popup',
      export: 'SelectPopup',
      description: 'A container for the select list.\nRenders a `<div>` element.',
      props: {
        finalFocus: {
          type: 'boolean | React.RefObject<HTMLElement | null> | ((closeType: InteractionType) => boolean | void | HTMLElement | null)',
          default: null,
          description:
            'Determines the element to focus when the select popup is closed.\n\n- `false`: Do not move focus.\n- `true`: Move focus based on the default behavior (trigger or previously focused element).\n- `RefObject`: Move focus to the ref element.\n- `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).\n  Return an element to focus, `true` to use the default behavior, or `false`/`undefined` to do nothing.',
        },
        children: { type: 'React.ReactNode', default: null, description: '' },
      },
      attributes: {
        'data-open': 'Present when the select is open.',
        'data-closed': 'Present when the select is closed.',
        'data-starting-style': 'Present when the select begins animating in.',
        'data-ending-style': 'Present when the select is animating out.',
        'data-side': 'Indicates which side the popup is positioned relative to the trigger.',
        'data-align': 'Indicates how the popup is aligned relative to specified side.',
      },
    },
    Portal: {
      internal: ['data-base-ui-portal'],
      slot: 'portal',
      export: 'SelectPortal',
      description:
        'A portal element that moves the popup to a different part of the DOM.\nBy default, the portal element is appended to `<body>`.\nRenders a `<div>` element.',
      props: {
        container: {
          type: 'HTMLElement | ShadowRoot | React.RefObject<HTMLElement | ShadowRoot | null> | null',
          default: null,
          description: 'A parent element to render the portal element into.',
        },
      },
      attributes: {},
    },
    Positioner: {
      slot: 'positioner',
      export: 'SelectPositioner',
      description: 'Positions the select popup.\nRenders a `<div>` element.',
      props: {
        alignItemWithTrigger: {
          type: 'boolean',
          default: 'true',
          description:
            "Whether the positioner overlaps the trigger so the selected item's text is aligned with the trigger's value text. This only applies to mouse input and is automatically disabled if there is not enough space.",
        },
        disableAnchorTracking: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether to disable the popup from tracking any layout shift of its positioning anchor.',
        },
        align: {
          type: 'Align',
          default: "'center'",
          description: 'How to align the popup relative to the specified side.',
        },
        alignOffset: {
          type: 'number | OffsetFunction',
          default: '0',
          description:
            'Additional offset along the alignment axis in pixels.\nAlso accepts a function that returns the offset to read the dimensions of the anchor\nand positioner elements, along with its side and alignment.\n\nThe function takes a `data` object parameter with the following properties:\n- `data.anchor`: the dimensions of the anchor element with properties `width` and `height`.\n- `data.positioner`: the dimensions of the positioner element with properties `width` and `height`.\n- `data.side`: which side of the anchor element the positioner is aligned against.\n- `data.align`: how the positioner is aligned relative to the specified side.',
        },
        side: {
          type: 'Side',
          default: "'bottom'",
          description:
            'Which side of the anchor element to align the popup against.\nMay automatically change to avoid collisions.',
        },
        sideOffset: {
          type: 'number | OffsetFunction',
          default: '0',
          description:
            'Distance between the anchor and the popup in pixels.\nAlso accepts a function that returns the distance to read the dimensions of the anchor\nand positioner elements, along with its side and alignment.\n\nThe function takes a `data` object parameter with the following properties:\n- `data.anchor`: the dimensions of the anchor element with properties `width` and `height`.\n- `data.positioner`: the dimensions of the positioner element with properties `width` and `height`.\n- `data.side`: which side of the anchor element the positioner is aligned against.\n- `data.align`: how the positioner is aligned relative to the specified side.',
        },
        arrowPadding: {
          type: 'number',
          default: '5',
          description:
            'Minimum distance to maintain between the arrow and the edges of the popup.\n\nUse it to prevent the arrow element from hanging out of the rounded corners of a popup.',
        },
        anchor: {
          type: 'Element | VirtualElement | React.RefObject<Element | null> | (() => Element | VirtualElement | null) | null',
          default: null,
          description:
            'An element to position the popup against.\nBy default, the popup will be positioned against the trigger.',
        },
        collisionAvoidance: {
          type: 'CollisionAvoidance',
          default: null,
          description:
            "Determines how to handle collisions when positioning the popup.\n\n`side` controls overflow on the preferred placement axis (`top`/`bottom` or `left`/`right`):\n- `'flip'`: keep the requested side when it fits; otherwise try the opposite side\n  (`top` and `bottom`, or `left` and `right`).\n- `'shift'`: never change side; keep the requested side and move the popup within\n  the clipping boundary so it stays visible.\n- `'none'`: do not correct side-axis overflow.\n\n`align` controls overflow on the alignment axis (`start`/`center`/`end`):\n- `'flip'`: keep side, but swap `start` and `end` when the requested alignment overflows.\n- `'shift'`: keep side and requested alignment, then nudge the popup along the\n  alignment axis to fit.\n- `'none'`: do not correct alignment-axis overflow.\n\n`fallbackAxisSide` controls fallback behavior on the perpendicular axis when the\npreferred axis cannot fit:\n- `'start'`: allow perpendicular fallback and try the logical start side first\n  (`top` before `bottom`, or `left` before `right` in LTR).\n- `'end'`: allow perpendicular fallback and try the logical end side first\n  (`bottom` before `top`, or `right` before `left` in LTR).\n- `'none'`: do not fallback to the perpendicular axis.\n\nWhen `side` is `'shift'`, explicitly setting `align` only supports `'shift'` or `'none'`.\nIf `align` is omitted, it defaults to `'flip'`.",
        },
        collisionBoundary: {
          type: 'Boundary',
          default: "'clipping-ancestors'",
          description:
            'An element or a rectangle that delimits the area that the popup is confined to.',
        },
        collisionPadding: {
          type: 'Padding',
          default: '5',
          description: 'Additional space to maintain from the edge of the collision boundary.',
        },
        sticky: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether to maintain the popup in the viewport after\nthe anchor element was scrolled out of view.',
        },
        positionMethod: {
          type: '"absolute" | "fixed"',
          default: "'absolute'",
          description: 'Determines which CSS `position` property to use.',
        },
      },
      attributes: {
        'data-open': 'Present when the select popup is open.',
        'data-closed': 'Present when the select popup is closed.',
        'data-anchor-hidden': 'Present when the anchor is hidden.',
        'data-side': 'Indicates which side the popup is positioned relative to the trigger.',
        'data-align': 'Indicates how the popup is aligned relative to specified side.',
      },
      cssVariables: {
        '--available-width': {
          description: 'The available width between the trigger and the edge of the viewport.',
          type: 'number',
        },
        '--available-height': {
          description: 'The available height between the trigger and the edge of the viewport.',
          type: 'number',
        },
        '--anchor-width': { description: "The anchor's width.", type: 'number' },
        '--anchor-height': { description: "The anchor's height.", type: 'number' },
        '--transform-origin': {
          description:
            'The coordinates that this element is anchored to. Used for animations and transitions.',
          type: 'string',
        },
      },
    },
    Root: {
      export: 'SelectRoot',
      description: "Groups all parts of the select.\nDoesn't render its own HTML element.",
      options: true,
      bare: true,
      props: {
        name: {
          type: 'string',
          default: null,
          description: 'Identifies the field when a form is submitted.',
        },
        defaultValue: {
          type: 'SelectInputValue<Value, Multiple> | null',
          default: null,
          description:
            "The uncontrolled value of the select when it's initially rendered.\n\nTo render a controlled select, use the `value` prop instead.",
        },
        value: {
          type: 'SelectInputValue<Value, Multiple> | null',
          default: null,
          description: 'The value of the select. Use when controlled.',
        },
        onValueChange: {
          type: '((value: SelectOutputValue<Value, Multiple> | (Multiple extends true ? never : null), eventDetails: SelectRootChangeEventDetails) => void)',
          default: null,
          description: 'Event handler called when the value of the select changes.',
        },
        defaultOpen: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether the select popup is initially open.\n\nTo render a controlled select popup, use the `open` prop instead.',
        },
        open: {
          type: 'boolean',
          default: null,
          description: 'Whether the select popup is currently open.',
        },
        onOpenChange: {
          type: '((open: boolean, eventDetails: SelectRootOpenChangeEventDetails) => void)',
          default: null,
          description: 'Event handler called when the select popup is opened or closed.',
        },
        highlightItemOnHover: {
          type: 'boolean',
          default: 'true',
          description:
            'Whether moving the pointer over items should highlight them.\nDisabling this prop allows CSS `:hover` to be differentiated from the `:focus` (`data-highlighted`) state.',
        },
        actionsRef: {
          type: 'React.RefObject<SelectRootActions | null>',
          default: null,
          description:
            'A ref to imperative actions.\n- `unmount`: Ends the closing phase of the select after an externally controlled closing animation finishes.\nCall `preventUnmountOnClose()` in `onOpenChange` first, otherwise the select completes closing on its own.\nWhether it leaves the DOM is decided by `keepMounted` on the portal.\n- `close`: Closes the select imperatively when called.',
        },
        autoComplete: {
          type: 'string',
          default: null,
          description: 'Provides a hint to the browser for autofill.',
        },
        form: {
          type: 'string',
          default: null,
          description:
            'Identifies the form that owns the hidden input.\nUseful when the select is rendered outside the form.',
        },
        isItemEqualToValue: {
          type: '((itemValue: Value, value: Value) => boolean)',
          default: null,
          description:
            'Custom comparison logic used to determine if a select item value matches the current selected value. Useful when item values are objects without matching referentially.\nDefaults to `Object.is` comparison.',
        },
        itemToStringLabel: {
          type: '((itemValue: Value) => string)',
          default: null,
          description:
            'When the item values are objects (`<Select.Item value={object}>`), this function converts the object value to a string representation for display in the trigger.\nIf the shape of the object is `{ value, label }`, the label will be used automatically without needing to specify this prop.',
        },
        itemToStringValue: {
          type: '((itemValue: Value) => string)',
          default: null,
          description:
            'When the item values are objects (`<Select.Item value={object}>`), this function converts the object value to a string representation for form submission.\nIf the shape of the object is `{ value, label }`, the value will be used automatically without needing to specify this prop.',
        },
        items: {
          type: 'readonly Group<any>[] | Record<string, React.ReactNode> | readonly { label: React.ReactNode; value: any; }[]',
          default: null,
          description:
            'Data structure of the items rendered in the select popup.\nWhen specified, `<Select.Value>` renders the label of the selected item instead of the raw value.',
        },
        modal: {
          type: 'boolean',
          default: 'true',
          description:
            'Determines if the select enters a modal state when open.\n- `true`: user interaction is limited to the select: document page scroll is locked and pointer interactions on outside elements are disabled.\n- `false`: user interaction with the rest of the document is allowed.\n\nOn touch devices, a `true` modal blocks outside taps but leaves the page scrollable unless the popup spans nearly the full viewport width, matching native iOS behavior.',
        },
        multiple: {
          type: 'Multiple',
          default: 'false',
          description: 'Whether multiple items can be selected.',
        },
        onOpenChangeComplete: {
          type: '((open: boolean) => void)',
          default: null,
          description:
            'Event handler called after any animations complete when the select popup is opened or closed.',
        },
        disabled: {
          type: 'boolean',
          default: 'false',
          description: 'Whether the component should ignore user interaction.',
        },
        readOnly: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether the user should be unable to choose a different option from the select popup.',
        },
        required: {
          type: 'boolean',
          default: 'false',
          description: 'Whether the user must choose a value before submitting a form.',
        },
        inputRef: {
          type: 'React.Ref<HTMLInputElement>',
          default: null,
          description: 'A ref to access the hidden input element.',
        },
        id: { type: 'string', default: null, description: 'The id of the Select.' },
        children: { type: 'React.ReactNode', default: null, description: '' },
        isItemDisabled: {
          type: '((itemValue: Value, index: number) => boolean)',
          default: null,
          description:
            "Whether the item at `index` is disabled, for items that are not mounted (a virtualized list).\nKeyboard navigation and typeahead check it before the mounted item's own `disabled`.",
        },
      },
      attributes: {},
    },
    ScrollDownArrow: {
      slot: 'scrollDownArrow',
      export: 'SelectScrollDownArrow',
      description:
        'An element that scrolls the select popup down when hovered. Does not render when using touch input.\nRenders a `<div>` element.',
      props: {
        keepMounted: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether to keep the HTML element in the DOM while the select popup is not scrollable.',
        },
      },
      attributes: {
        'data-starting-style': 'Present when the scroll arrow begins animating in.',
        'data-ending-style': 'Present when the scroll arrow is animating out.',
        'data-direction': 'Indicates the direction of the scroll arrow.',
        'data-visible': 'Present when the scroll arrow is visible.',
        'data-side': 'Indicates which side the popup is positioned relative to the trigger.',
      },
    },
    ScrollUpArrow: {
      slot: 'scrollUpArrow',
      export: 'SelectScrollUpArrow',
      description:
        'An element that scrolls the select popup up when hovered. Does not render when using touch input.\nRenders a `<div>` element.',
      props: {
        keepMounted: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether to keep the HTML element in the DOM while the select popup is not scrollable.',
        },
      },
      attributes: {
        'data-starting-style': 'Present when the scroll arrow begins animating in.',
        'data-ending-style': 'Present when the scroll arrow is animating out.',
        'data-direction': 'Indicates the direction of the scroll arrow.',
        'data-visible': 'Present when the scroll arrow is visible.',
        'data-side': 'Indicates which side the popup is positioned relative to the trigger.',
      },
    },
    Separator: {
      slot: 'separator',
      export: 'SelectSeparator',
      description: 'A visual separator between items or groups.\nRenders a `<div>` element.',
      props: {
        orientation: {
          type: 'Orientation',
          default: "'horizontal'",
          description: 'The orientation of the separator.',
        },
      },
      attributes: {
        'data-orientation': 'Indicates the orientation of the separator.',
      },
    },
    Trigger: {
      accepted: ['id'],
      slot: 'trigger',
      export: 'SelectTrigger',
      description: 'A button that opens the select popup.\nRenders a `<button>` element.',
      props: {
        nativeButton: {
          type: 'boolean',
          default: 'true',
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
        disabled: {
          type: 'boolean',
          default: null,
          description: 'Whether the component should ignore user interaction.',
        },
        children: { type: 'React.ReactNode', default: null, description: '' },
      },
      attributes: {
        'data-popup-open': 'Present when the corresponding select is open.',
        'data-pressed': 'Present when the trigger is pressed.',
        'data-disabled': 'Present when the select is disabled.',
        'data-readonly': 'Present when the select is readonly.',
        'data-popup-side':
          'Indicates which side the corresponding popup is positioned relative to its anchor.',
        'data-required': 'Present when the select is required.',
        'data-valid': 'Present when the select is in a valid state (when wrapped in Field.Root).',
        'data-invalid':
          'Present when the select is in an invalid state (when wrapped in Field.Root).',
        'data-touched': 'Present when the select has been touched (when wrapped in Field.Root).',
        'data-dirty': "Present when the select's value has changed (when wrapped in Field.Root).",
        'data-filled': 'Present when the select has a value (when wrapped in Field.Root).',
        'data-focused': 'Present when the select trigger is focused (when wrapped in Field.Root).',
        'data-placeholder': "Present when the select doesn't have a value.",
        'data-pending': 'Present while a `valueChangeAction` run is pending or waiting.',
      },
    },
    Value: {
      slot: 'value',
      export: 'SelectValue',
      description: 'A text label of the currently selected item.\nRenders a `<span>` element.',
      props: {
        placeholder: {
          type: 'React.ReactNode',
          default: null,
          description:
            "The placeholder value to display when no value is selected.\nThis is overridden by `children` if specified, or by a null item's label in `items`.",
        },
        children: {
          type: 'React.ReactNode | ((value: any) => React.ReactNode)',
          default: null,
          description:
            'Accepts a function that returns a `ReactNode` to format the selected value.\nTreat the value as read-only: in `multiple` mode it may be a shared frozen array\nwhen nothing is selected.',
        },
      },
      attributes: {
        'data-placeholder': "Present when the select doesn't have a value.",
        'data-pending': 'Present while a `valueChangeAction` run is pending or waiting.',
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const selectSamples = {
  value: ['a', 'c'],
  defaultValue: [undefined, 'b'],
  name: [undefined, 'letter'],
}

export const selectTree: PartTree = {
  component: 'Select',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Label', children: ['Letter'] },
      {
        part: 'Trigger',
        children: [{ part: 'Value', props: { placeholder: 'Pick one' } }, { part: 'Icon' }],
      },
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          { part: 'Backdrop' },
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [
                  { part: 'ScrollUpArrow' },
                  {
                    part: 'List',
                    children: [
                      {
                        part: 'Item',
                        props: { value: 'a', disabled: false },
                        children: [
                          { part: 'ItemText', children: ['a'] },
                          { part: 'ItemIndicator' },
                        ],
                      },
                      {
                        part: 'Item',
                        props: { value: 'b' },
                        bind: { disabled: 'itemDisabled' },
                        children: [
                          { part: 'ItemText', children: ['b'] },
                          { part: 'ItemIndicator' },
                        ],
                      },
                      { part: 'Separator' },
                      {
                        part: 'Group',
                        children: [
                          { part: 'GroupLabel', children: ['More'] },
                          {
                            part: 'Item',
                            props: { value: 'c' },
                            children: [{ part: 'ItemText', children: ['c'] }],
                          },
                        ],
                      },
                    ],
                  },
                  { part: 'ScrollDownArrow' },
                  { part: 'Arrow' },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}

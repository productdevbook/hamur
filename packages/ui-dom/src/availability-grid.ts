import {
  isComposingKeyEvent,
  AVAILABILITY_CELL_ATTRIBUTES,
  AVAILABILITY_GRID_DEFAULTS,
  REASONS,
  createFieldFocusTracker,
  getAvailabilityActiveCell,
  getAvailabilityBand,
  getAvailabilityCellAttributes,
  getAvailabilityFormValue,
  getAvailabilityGridWarnings,
  getAvailabilityKeyTarget,
  getAvailabilityLegend,
  getAvailabilityPaint,
  getAvailabilityPaintStatus,
  getAvailabilityRectangle,
  getAvailabilityRectangleSelection,
  getAvailabilityRectangleSlots,
  getAvailabilitySlot,
  getAvailabilitySlotKey,
  getAvailabilitySlotState,
  getLiveRegionProps,
  isAvailabilitySlotUnavailable,
  isSameAvailability,
  isSameAvailabilitySlot,
  normalizeAvailabilityRanges,
  paintAvailability,
  resolveAvailabilityGridModel,
  styleToString,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  AvailabilityActiveCell,
  AvailabilityDay,
  AvailabilityGetLevel,
  AvailabilityGridInput,
  AvailabilityGridLabels,
  AvailabilityGridLayout,
  AvailabilityGridModel,
  AvailabilityIsSlotUnavailable,
  AvailabilityPaint,
  AvailabilityPaintMode,
  AvailabilityPosition,
  AvailabilityRange,
  AvailabilityRectangle,
  AvailabilityResponse,
  AvailabilitySlot,
  AvailabilitySlotState,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  keyed,
  names,
  opt,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  AttrNames,
  FieldState,
  Keyed,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import {
  visuallyHidden,
  visuallyHiddenInput,
  visuallyHiddenInputPinned,
} from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { autoScrollOnDrag, getDragScrollport } from './drag-auto-scroll'
import { FormReset } from './form-reset'
import { getControlById } from './label'
import { HoldDrag } from './hold-drag'
import type { HoldDragGesture } from './hold-drag'
import { LiveStatus } from './live-status'
import { Timeout } from './popups/timeout'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

export type {
  AvailabilityActiveCell,
  AvailabilityDay,
  AvailabilityGridDay,
  AvailabilityGridLabels,
  AvailabilityGridLayout,
  AvailabilityGridRow,
  AvailabilityLegendLevel,
  AvailabilityPaint,
  AvailabilityPaintMode,
  AvailabilityRange,
  AvailabilityResponse,
  AvailabilityTouchMode,
} from '@hamur/ui-core'

export type AvailabilityGridChangeReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.formReset

const DRAG_DISTANCE = 4
const STEP_STATUS_DELAY = 300
// A touch's click comes in a later task than its release, a mouse's in the same one.
const TOUCH_CLICK_DELAY = 500
const EMPTY: readonly AvailabilityRange[] = []
const NO_SLOTS: ReadonlySet<string> = new Set()

interface GestureData {
  anchor: AvailabilitySlot
  head: AvailabilitySlot
  paint: AvailabilityPaint
  painted?: boolean
  moved?: boolean
  dragged?: boolean
  columns: HTMLElement[]
  lines: HTMLElement[]
  left: number
  top: number
}

type Gesture = HoldDragGesture<GestureData>

interface KeyboardRectangle {
  anchor: AvailabilitySlot
  head: AvailabilitySlot
  paint: AvailabilityPaint
  /** The value the rectangle paints over, what Escape puts back, and what it last made. */
  base: readonly AvailabilityRange[]
  restore: readonly AvailabilityRange[]
  last: readonly AvailabilityRange[]
}

interface Interaction {
  active: string | null
  focused: string | null
  hovered: string | null
  preview: ReadonlySet<string>
  painting: AvailabilityPaint | null
}

export interface AvailabilityGridControllerParams {
  model: AvailabilityGridModel
  paintMode: AvailabilityPaintMode
  touchMode: 'hold' | 'drag'
  longPressDelay: number
  defaultValue: readonly AvailabilityRange[]
  setValue(value: AvailabilityRange[], reason: AvailabilityGridChangeReason, event: Event): boolean
  update(patch: Partial<Interaction>): void
  onFocusChange(focused: boolean): void
}

interface PositionProps {
  day?: AvailabilityDay | undefined
  time?: string | undefined
}

const distanceTo = (point: number, start: number, end: number) =>
  Math.max(start - point, point - end, 0)

export class AvailabilityGridController {
  private root: HTMLElement | null = null
  private grid: HTMLElement | null = null
  private label: HTMLElement | null = null
  private readonly cells = new Map<Element, () => PositionProps>()
  private readonly buttons = new Map<Element, () => PositionProps>()
  private anchor: { slot: AvailabilitySlot; paint: AvailabilityPaint } | null = null
  private rectangle: KeyboardRectangle | null = null
  private current: AvailabilityPosition | null = null
  private layout: AvailabilityGridLayout | null = null
  private inside = false
  private suppressClick = false
  private readonly clickTimeout = new Timeout()
  private readonly statusTimeout = new Timeout()
  private readonly formReset = new FormReset((event) => this.reset(event))
  readonly status = new LiveStatus()
  private readonly drag = new HoldDrag<GestureData>({
    holdDelay: () => this.getParams().longPressDelay,
    threshold: 0,
    onStart: () => {
      this.rectangle = null
    },
    onMove: (gesture) => this.follow(gesture),
    onFrame: (gesture) => this.scroll(gesture),
    onEnd: (gesture) => {
      if (gesture.started) this.clearPreview()
    },
    onRelease: (gesture, event) => {
      if (!gesture.started) return
      this.holdClick(gesture)
      if (gesture.canceled) return
      const { anchor, head, paint } = gesture
      this.anchor = { slot: anchor, paint }
      this.paint(getAvailabilityRectangle(anchor, head), paint, REASONS.pointer, event)
    },
    onCancel: (gesture) => {
      if (!gesture.started) return
      this.holdClick(gesture)
      if (!gesture.canceled) this.announce(this.getParams().model.labels.canceled)
    },
    onEscape: () => {
      this.clearPreview()
      this.announce(this.getParams().model.labels.canceled)
    },
  })

  constructor(private readonly getParams: () => AvailabilityGridControllerParams) {}

  dispose() {
    this.drag.end()
    this.clickTimeout.clear()
    this.statusTimeout.clear()
    this.formReset.dispose()
    this.setLabelElement(null)
    this.rectangle = null
    this.suppressClick = false
  }

  // Elements

  attachRoot(element: HTMLElement) {
    this.root = element
    element.addEventListener('focusin', this.handleFocusIn)
    element.addEventListener('focusout', this.handleFocusOut)
    return () => {
      element.removeEventListener('focusin', this.handleFocusIn)
      element.removeEventListener('focusout', this.handleFocusOut)
      if (this.root === element) this.root = null
      this.dispose()
    }
  }

  attachGrid(element: HTMLElement) {
    this.grid = element
    const stop = this.drag.watchTouch(element)
    return () => {
      stop()
      this.drag.end()
      if (this.grid === element) this.grid = null
    }
  }

  attachCell(element: Element, props: () => PositionProps) {
    this.cells.set(element, props)
    return () => {
      this.cells.delete(element)
    }
  }

  attachButton(element: Element, props: () => PositionProps) {
    this.buttons.set(element, props)
    return () => {
      this.buttons.delete(element)
    }
  }

  attachInput(element: HTMLInputElement) {
    const sync = () => this.formReset.sync(element)
    sync()
    // The renderer writes a changed `form` option after the controller read it.
    const observer = new (ownerWindow(element).MutationObserver)(sync)
    observer.observe(element, { attributeFilter: ['form'] })
    return () => {
      observer.disconnect()
      this.formReset.sync(null)
    }
  }

  /** The element that holds the tab stop. */
  getFocusElement() {
    const { model } = this.getParams()
    const position = this.current ?? model.initialSlot
    return position && this.find(position)
  }

  /** The Field label names the Grid by id, so a press on it does not focus by itself. */
  syncLabel(id: string | undefined) {
    this.setLabelElement(id && this.root ? getControlById(this.root, id) : null)
  }

  private setLabelElement(element: HTMLElement | null) {
    if (element === this.label) return
    this.label?.removeEventListener('click', this.handleLabelClick)
    this.label = element
    element?.addEventListener('click', this.handleLabelClick)
  }

  private readonly handleLabelClick = (event: MouseEvent) => {
    const control = closest(getTarget(event) as Node, 'button,input,select,textarea,a[href]')
    if (control && control !== this.label && contains(this.label, control)) return
    this.getFocusElement()?.focus()
  }

  private positionOf(target: EventTarget | null): AvailabilityPosition | null {
    const { model } = this.getParams()
    const element = closest(target as Node | null, '[role="gridcell"],button,[role="button"]')
    if (!element) return null
    const cell = this.cells.get(element)?.()
    if (cell) return getAvailabilitySlot(model, cell.day, cell.time)
    const button = this.buttons.get(element)?.()
    if (!button) return null
    const day = button.day === undefined ? -1 : (model.dayIndex.get(button.day) ?? null)
    const row = button.time === undefined ? -1 : (model.rowIndex.get(button.time) ?? null)
    return day === null || row === null ? null : { day, row }
  }

  /** Where the tab stop follows focus: not to a header that cannot act, which has none. */
  private stopAt(target: EventTarget | null) {
    const position = this.positionOf(target)
    const isHeader = position && (position.day < 0 || position.row < 0)
    return isHeader && !this.getParams().model.editable ? null : position
  }

  private find(position: AvailabilityPosition): HTMLElement | null {
    const elements = position.day < 0 || position.row < 0 ? this.buttons : this.cells
    for (const element of elements.keys()) {
      if (isSameAvailabilitySlot(this.positionOf(element), position)) return element as HTMLElement
    }
    return null
  }

  // Options

  /** After a change of the options, the value or the Field: what no longer fits is dropped. */
  sync() {
    const { model } = this.getParams()
    const changed = this.layout !== null && this.layout !== model.layout
    this.layout = model.layout
    if (this.drag.gesture && (changed || !model.editable)) this.drag.end()
    if (!changed) {
      const { current } = this
      if (current && !model.editable && (current.day < 0 || current.row < 0)) {
        this.current = null
        this.getParams().update({ active: null, focused: null })
      }
      return
    }
    this.anchor = null
    this.rectangle = null
    const { current } = this
    if (current) {
      const root = this.grid && ownerDocument(this.grid)
      this.current = root ? this.stopAt(activeElement(root)) : null
      const active = this.current && getAvailabilitySlotKey(this.current)
      this.getParams().update({ active, focused: active, hovered: null })
    } else {
      this.getParams().update({ hovered: null })
    }
  }

  private reset(event: Event) {
    const { model, defaultValue, setValue } = this.getParams()
    this.drag.end()
    this.rectangle = null
    if (!isSameAvailability(model.value, defaultValue)) {
      setValue(normalizeAvailabilityRanges(defaultValue), REASONS.formReset, event)
    }
  }

  // Painting

  private announce(text: string) {
    this.statusTimeout.clear()
    this.status.announce(text)
  }

  private clearPreview() {
    this.getParams().update({ preview: NO_SLOTS, painting: null })
  }

  private paintFor(rectangle: AvailabilityRectangle) {
    const { model, paintMode } = this.getParams()
    return getAvailabilityPaint(model, paintMode, rectangle)
  }

  private paint(
    rectangle: AvailabilityRectangle,
    paint: AvailabilityPaint,
    reason: AvailabilityGridChangeReason,
    event: Event,
  ) {
    const { model, setValue } = this.getParams()
    const next = paintAvailability(model, model.value, rectangle, paint)
    if (isSameAvailability(next, model.value) || !setValue(next, reason, event)) return
    this.announce(getAvailabilityPaintStatus(model, rectangle, paint))
  }

  /** A press or a click with Shift paints from the last painted slot, in its direction. */
  private startOf(slot: AvailabilitySlot, shift: boolean) {
    const { model, paintMode } = this.getParams()
    const { current } = this
    const focused = current && current.day >= 0 && current.row >= 0 ? current : slot
    const anchor = shift ? (this.anchor?.slot ?? focused) : slot
    const paint =
      shift && this.anchor && paintMode === 'auto'
        ? this.anchor.paint
        : this.paintFor(getAvailabilityRectangle(anchor, anchor))
    return shift || !isAvailabilitySlotUnavailable(model, slot) ? { anchor, paint } : null
  }

  // Pointer

  press(event: PointerEvent) {
    this.clickTimeout.clear()
    this.suppressClick = false
    const { model, touchMode } = this.getParams()
    if (event.defaultPrevented || event.button !== 0 || event.isPrimary === false) return
    if (!model.editable) return
    const capture = closest(getTarget(event) as Node, '[role="gridcell"]')
    const slot = capture && this.positionOf(capture)
    const start = slot && this.startOf(slot, event.shiftKey)
    if (!start) return
    const columns: HTMLElement[] = []
    const lines: HTMLElement[] = []
    for (const cell of this.cells.keys()) {
      const at = this.positionOf(cell)
      if (!at) continue
      columns[at.day] ??= cell as HTMLElement
      lines[at.row] ??= cell as HTMLElement
    }
    const { left, top } = capture.getBoundingClientRect()
    this.drag.start(event, {
      capture,
      needsHold: touchMode === 'hold',
      data: { ...start, head: slot, columns, lines, left, top },
    })
  }

  private follow(gesture: Gesture) {
    const { model, update } = this.getParams()
    const { left, top } = gesture.capture.getBoundingClientRect()
    const scrolled = left !== gesture.left || top !== gesture.top
    gesture.left = left
    gesture.top = top
    gesture.moved ||=
      scrolled || gesture.lastX !== gesture.startX || gesture.lastY !== gesture.startY
    const head = gesture.moved ? this.slotAt(gesture) : gesture.head
    if (gesture.painted && isSameAvailabilitySlot(head, gesture.head)) return
    gesture.painted = true
    gesture.head = head
    const slots = getAvailabilityRectangleSlots(
      model,
      getAvailabilityRectangle(gesture.anchor, head),
    )
    update({
      preview: new Set(slots.map(getAvailabilitySlotKey)),
      painting: gesture.paint,
      hovered: getAvailabilitySlotKey(head),
    })
  }

  /** The slot nearest to the pointer, so one that left the grid still paints to its edge. */
  private slotAt({ columns, lines, lastX, lastY, head }: Gesture): AvailabilitySlot {
    const nearest = (elements: HTMLElement[], measure: (rect: DOMRect) => number) => {
      let best = -1
      let least = Infinity
      elements.forEach((element, index) => {
        const rect = element.getBoundingClientRect()
        if (rect.width === 0 && rect.height === 0) return
        const distance = measure(rect)
        if (distance < least) {
          least = distance
          best = index
        }
      })
      return best
    }
    const day = nearest(columns, (rect) => distanceTo(lastX, rect.left, rect.right))
    const row = nearest(lines, (rect) => distanceTo(lastY, rect.top, rect.bottom))
    return { day: day < 0 ? head.day : day, row: row < 0 ? head.row : row }
  }

  private scroll(gesture: Gesture) {
    const element = gesture.capture as HTMLElement
    // A click near an edge must not scroll another slot under the pointer.
    gesture.dragged ||=
      Math.hypot(gesture.lastX - gesture.startX, gesture.lastY - gesture.startY) >= DRAG_DISTANCE
    if (gesture.dragged) this.autoScroll(element, gesture)
    const { left, top } = element.getBoundingClientRect()
    if (left !== gesture.left || top !== gesture.top) this.follow(gesture)
  }

  private autoScroll(element: HTMLElement, gesture: Gesture) {
    const point = { clientX: gesture.lastX, clientY: gesture.lastY }
    const insets = this.getInsets()
    autoScrollOnDrag(element, point, 'block', { document: true, inset: insets.block })
    autoScrollOnDrag(element, point, 'inline', { document: true, inset: insets.inline })
  }

  private holdClick(gesture: Gesture) {
    this.suppressClick = true
    this.clickTimeout.start(gesture.touch ? TOUCH_CLICK_DELAY : 0, () => {
      this.suppressClick = false
    })
  }

  hover(target: EventTarget | null) {
    if (this.drag.gesture?.started) return
    const position = target && this.positionOf(target)
    this.getParams().update({ hovered: position ? getAvailabilitySlotKey(position) : null })
  }

  /** A tap, a screen reader's press, or a mouse press another listener kept from dragging. */
  clickCell(element: Element, event: MouseEvent) {
    if (this.suppressClick) {
      this.suppressClick = false
      return
    }
    const slot = this.positionOf(element)
    if (!slot || !this.getParams().model.editable) return
    const start = this.startOf(slot, event.shiftKey)
    if (!start) return
    this.rectangle = null
    this.anchor = { slot: start.anchor, paint: start.paint }
    this.paint(getAvailabilityRectangle(start.anchor, slot), start.paint, REASONS.pointer, event)
  }

  clickHeader(element: Element, event: MouseEvent) {
    const { model } = this.getParams()
    const position = this.positionOf(element)
    if (!position || !model.editable) return
    this.paintBand(
      position.day < 0 ? { row: position.row } : { day: position.day },
      event.detail === 0 ? REASONS.keyboard : REASONS.pointer,
      event,
    )
  }

  private paintBand(
    band: { day?: number; row?: number },
    reason: AvailabilityGridChangeReason,
    event: Event,
  ) {
    const rectangle = getAvailabilityBand(this.getParams().model, band)
    this.rectangle = null
    this.paint(rectangle, this.paintFor(rectangle), reason, event)
  }

  // Keys

  keydown(event: KeyboardEvent) {
    if (event.defaultPrevented || isComposingKeyEvent(event)) return
    if (event.altKey || this.drag.gesture?.started) return
    const from = this.positionOf(getTarget(event))
    if (!from) return
    const { model } = this.getParams()
    const { key, shiftKey } = event
    const ctrlKey = event.ctrlKey || event.metaKey
    if (key === 'Escape') {
      this.undoRectangle(from, event)
      return
    }
    if (model.editable && this.paintKey(event, from, ctrlKey)) {
      event.preventDefault()
      return
    }
    const isCell = from.day >= 0 && from.row >= 0
    if (shiftKey && model.editable && isCell) {
      const target = getAvailabilityKeyTarget(model, from, key, { ctrlKey })
      if (!target || key === 'Home' || key === 'End') return
      event.preventDefault()
      if (!isSameAvailabilitySlot(target, from)) this.extend(from, target, event)
      return
    }
    const target = getAvailabilityKeyTarget(model, from, key, {
      ctrlKey,
      headers: model.editable,
    })
    if (!target) return
    event.preventDefault()
    this.rectangle = null
    this.focus(target)
  }

  private paintKey(event: KeyboardEvent, from: AvailabilityPosition, ctrlKey: boolean) {
    const { key, shiftKey, repeat } = event
    if (ctrlKey && !shiftKey && key.toLowerCase() === 'a') {
      if (!repeat) this.paintBand({}, REASONS.keyboard, event)
      return true
    }
    if (from.day < 0 || from.row < 0) return false
    if (key === 'Delete' || key === 'Backspace') {
      if (ctrlKey || shiftKey) return false
      const anchor = this.rectangleAt(from)?.anchor ?? from
      this.rectangle = null
      this.paint(getAvailabilityRectangle(anchor, from), 'remove', REASONS.keyboard, event)
      return true
    }
    if (key !== ' ' && (key !== 'Enter' || ctrlKey || shiftKey)) return false
    if (repeat || (ctrlKey && shiftKey)) return true
    if (shiftKey) this.paintBand({ row: from.row }, REASONS.keyboard, event)
    else if (ctrlKey) this.paintBand({ day: from.day }, REASONS.keyboard, event)
    else this.toggle(from, event)
    return true
  }

  private toggle(slot: AvailabilitySlot, event: KeyboardEvent) {
    const { model, setValue } = this.getParams()
    if (isAvailabilitySlotUnavailable(model, slot)) return
    const rectangle = getAvailabilityRectangle(slot, slot)
    const paint = this.paintFor(rectangle)
    const base = model.value
    const next = paintAvailability(model, base, rectangle, paint)
    const changed = !isSameAvailability(next, base) && setValue(next, REASONS.keyboard, event)
    const last = changed ? next : base
    this.anchor = { slot, paint }
    this.rectangle = { anchor: slot, head: slot, paint, base, restore: last, last }
  }

  /** The rectangle that ends at the slot, while what it made is still the value. */
  private rectangleAt(slot: AvailabilitySlot) {
    const { rectangle } = this
    const { model } = this.getParams()
    return rectangle &&
      model.editable &&
      isSameAvailabilitySlot(rectangle.head, slot) &&
      isSameAvailability(rectangle.last, model.value)
      ? rectangle
      : null
  }

  private extend(from: AvailabilitySlot, target: AvailabilitySlot, event: KeyboardEvent) {
    const { model, setValue } = this.getParams()
    const { value } = model
    let rectangle = this.rectangleAt(from)
    if (!rectangle) {
      const paint = this.paintFor(getAvailabilityRectangle(from, from))
      rectangle = { anchor: from, head: from, paint, base: value, restore: value, last: value }
      this.rectangle = rectangle
      this.anchor = { slot: from, paint }
    }
    rectangle.head = target
    const { anchor, paint, base } = rectangle
    const area = getAvailabilityRectangle(anchor, target)
    const next = paintAvailability(model, base, area, paint)
    if (!isSameAvailability(next, value) && setValue(next, REASONS.keyboard, event)) {
      rectangle.last = next
      const text = getAvailabilityPaintStatus(model, area, paint)
      this.statusTimeout.start(STEP_STATUS_DELAY, () => this.status.announce(text))
    }
    this.focus(target)
  }

  private undoRectangle(from: AvailabilityPosition, event: KeyboardEvent) {
    const rectangle = this.rectangleAt(from)
    if (!rectangle || isSameAvailabilitySlot(rectangle.anchor, rectangle.head)) return
    event.preventDefault()
    event.stopPropagation()
    this.rectangle = null
    const { model, setValue } = this.getParams()
    if (isSameAvailability(rectangle.restore, model.value)) return
    const restored = normalizeAvailabilityRanges(rectangle.restore)
    if (setValue(restored, REASONS.keyboard, event)) this.announce(model.labels.canceled)
  }

  // Focus

  private focus(position: AvailabilityPosition) {
    const element = this.find(position)
    if (!element) return
    this.getParams().update({ hovered: null })
    element.focus()
    this.reveal(element)
  }

  /** Scrolls the element out from under the sticky headers, which `focus()` does not know. */
  private reveal(element: HTMLElement) {
    if (this.buttons.has(element)) return
    const insets = this.getInsets()
    for (const axis of ['block', 'inline'] as const) {
      const port = getDragScrollport(element, axis, { document: true })
      if (!port) continue
      const rect = element.getBoundingClientRect()
      const [start, end] = axis === 'block' ? [rect.top, rect.bottom] : [rect.left, rect.right]
      const { start: before = 0, end: after = 0 } = insets[axis]
      const covered =
        Math.min(0, start - port.start - before) || Math.max(0, end - port.end + after)
      if (covered === 0 || (before === 0 && after === 0)) continue
      if (axis === 'block') port.container.scrollTop += covered
      else port.container.scrollLeft += covered
    }
  }

  /** How far the sticky headers cover the edges. */
  private getInsets(): Record<'block' | 'inline', { start?: number; end?: number }> {
    const { rtl } = this.getParams().model
    const insets: Record<'block' | 'inline', { start?: number; end?: number }> = {
      block: {},
      inline: {},
    }
    const sticky = (from: Element | undefined) => {
      for (let node = from ?? null; node && node !== this.grid; node = node.parentElement) {
        const style = ownerWindow(node).getComputedStyle(node)
        if (style.position === 'sticky') return { style, rect: node.getBoundingClientRect() }
      }
      return null
    }
    let column: Element | undefined
    let line: Element | undefined
    for (const [element, props] of this.buttons) {
      if (props().day !== undefined) column ??= element
      else line ??= element
    }
    const top = sticky(column)
    if (top) insets.block.start = (parseFloat(top.style.top) || 0) + top.rect.height
    const side = sticky(line)
    if (side) {
      const offset = parseFloat(rtl ? side.style.right : side.style.left) || 0
      insets.inline[rtl ? 'end' : 'start'] = offset + side.rect.width
    }
    return insets
  }

  focusin(target: EventTarget | null) {
    const position = this.stopAt(target)
    if (!position) {
      this.getParams().update({ focused: null })
      return
    }
    this.current = position
    const key = getAvailabilitySlotKey(position)
    this.getParams().update({ active: key, focused: key })
  }

  focusout(related: EventTarget | null) {
    if (related && contains(this.grid, related as Element)) return
    this.rectangle = null
    this.getParams().update({ focused: null })
  }

  private readonly handleFocusIn = () => {
    if (this.inside) return
    this.inside = true
    this.getParams().onFocusChange(true)
  }

  private readonly handleFocusOut = (event: FocusEvent) => {
    if (this.root && contains(this.root, event.relatedTarget as Element | null)) return
    // A renderer may put focus back in the same task.
    queueMicrotask(() => {
      const { root } = this
      if (!this.inside || (root && contains(root, activeElement(ownerDocument(root))))) return
      this.inside = false
      this.getParams().onFocusChange(false)
    })
  }
}

const availabilityGridOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<
    readonly AvailabilityRange[],
    AvailabilityGridChangeReason,
    {},
    AvailabilityRange[]
  >({
    controlled: true,
    default: EMPTY as AvailabilityRange[],
    reasons: [REASONS.pointer, REASONS.keyboard, REASONS.formReset],
    doc: 'The free times: ranges of a `day` (0 is Sunday, or a date) with a `start` and an exclusive\n`end`, `HH:mm`. Use when controlled.',
  }),
  days: /* @__PURE__ */ opt.value<readonly AvailabilityDay[] | undefined>({
    doc: 'The columns in order: weekdays from 0 (Sunday) to 6, or dates `YYYY-MM-DD`. The seven\nweekdays when not given.',
  }),
  locale: /* @__PURE__ */ opt.string({
    default: AVAILABILITY_GRID_DEFAULTS.locale,
    doc: 'The BCP 47 locale of the days, the times and the first day of the week.',
  }),
  firstDayOfWeek: /* @__PURE__ */ opt.number({
    doc: "The first of the seven weekdays, 0 (Sunday) to 6 (Saturday). The locale's when not given.",
  }),
  minTime: /* @__PURE__ */ opt.string({
    default: AVAILABILITY_GRID_DEFAULTS.minTime,
    doc: 'The first time shown, `HH:mm`.',
  }),
  maxTime: /* @__PURE__ */ opt.string({
    default: AVAILABILITY_GRID_DEFAULTS.maxTime,
    doc: 'The time the last slot ends, `HH:mm` or `24:00`.',
  }),
  slotDuration: /* @__PURE__ */ opt.number({
    default: AVAILABILITY_GRID_DEFAULTS.slotDuration,
    doc: 'The minutes of a slot.',
  }),
  isSlotUnavailable: /* @__PURE__ */ opt.callback<AvailabilityIsSlotUnavailable>({
    doc: 'Whether the slot of a day that starts at a time cannot be painted.',
  }),
  paintMode: /* @__PURE__ */ opt.enum(['auto', 'add', 'remove'] as const, {
    default: AVAILABILITY_GRID_DEFAULTS.paintMode,
    doc: 'Whether painting adds or removes. With `auto`, the first slot decides.',
  }),
  touchMode: /* @__PURE__ */ opt.enum(['hold', 'drag'] as const, {
    default: AVAILABILITY_GRID_DEFAULTS.touchMode,
    doc: 'With `hold`, a swipe scrolls and a drag after a hold paints. With `drag`, a finger paints at\nonce and does not scroll.',
  }),
  longPressDelay: /* @__PURE__ */ opt.number({
    default: AVAILABILITY_GRID_DEFAULTS.longPressDelay,
    doc: 'The touch hold before painting, in milliseconds.',
  }),
  responses: /* @__PURE__ */ opt.value<readonly AvailabilityResponse[] | undefined>({
    doc: "Each person's answer, `{ id, label, value }`: shows how many are free in each slot.",
  }),
  levels: /* @__PURE__ */ opt.number({
    default: AVAILABILITY_GRID_DEFAULTS.levels,
    doc: 'The number of levels the counts of `responses` map to, level 0 included. At least 2.',
  }),
  getLevel: /* @__PURE__ */ opt.callback<AvailabilityGetLevel>({
    doc: 'Maps how many are free to a level, replacing the linear mapping to the number of responses.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the value.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether a time is required before submitting a form.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  labels: /* @__PURE__ */ opt.value<Partial<AvailabilityGridLabels> | undefined>({
    doc: 'The texts the grid adds, with `{placeholders}`.',
  }),
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
})

export type AvailabilityGridOptions = ResolvedOptions<typeof availabilityGridOptions>

export interface AvailabilityGridBox {
  controller?: AvailabilityGridController
  key?: unknown[]
  model?: AvailabilityGridModel
  active?: [AvailabilityGridModel, string | null, AvailabilityActiveCell | null]
  focus?: [unknown, (focused: boolean) => void]
}

export interface AvailabilityGridView {
  readonly value: readonly AvailabilityRange[]
  readonly active: Keyed<string | null>
  readonly focused: Keyed<string | null>
  readonly hovered: string | null
  readonly preview: Keyed<ReadonlySet<string>>
  readonly painting: AvailabilityPaint | null
  readonly captioned: number
  readonly field: FieldState
  readonly box: AvailabilityGridBox
}

export interface AvailabilityGridState {
  painting: AvailabilityPaint | null
  readOnly: boolean
  disabled: boolean
  required: boolean
  empty: boolean
}

export interface AvailabilityGridCellState extends AvailabilitySlotState {
  highlighted: boolean
  preview: AvailabilityPaint | null
}

export interface AvailabilityGridApi {
  readonly controller: AvailabilityGridController
  countCaption(): () => void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const view = (instance: AnyInstance) =>
  [
    instance.state as unknown as AvailabilityGridView,
    instance.options as unknown as AvailabilityGridOptions,
  ] as const

const isDisabled = (state: AvailabilityGridView, options: AvailabilityGridOptions) =>
  Boolean(state.field.disabled || options.disabled)

/** The model of the state and the options, the same object while what it reads holds. */
export function availabilityGridModel(state: unknown, options: unknown): AvailabilityGridModel {
  const { box, value, field } = state as AvailabilityGridView
  const current = options as AvailabilityGridOptions
  const input: AvailabilityGridInput = {
    value,
    days: current.days,
    locale: current.locale,
    firstDayOfWeek: current.firstDayOfWeek,
    minTime: current.minTime,
    maxTime: current.maxTime,
    slotDuration: current.slotDuration,
    isSlotUnavailable: current.isSlotUnavailable,
    responses: current.responses,
    levels: current.levels,
    getLevel: current.getLevel,
    readOnly: current.readOnly,
    disabled: Boolean(field.disabled || current.disabled),
    labels: current.labels,
    rtl: current.direction === 'rtl',
  }
  const key = Object.values(input)
  if (!box.model || !box.key!.every((part, index) => Object.is(part, key[index]))) {
    box.key = key
    box.model = resolveAvailabilityGridModel(input, box.model)
  }
  return box.model
}

/** The days and rows of the grid: what a Grid's function child gets. */
export const getAvailabilityGridData = (state: unknown, options: unknown): AvailabilityGridLayout =>
  availabilityGridModel(state, options).layout

/** The text a DayHeader renders without children. */
export function getAvailabilityGridDayText(state: unknown, options: unknown, day?: unknown) {
  const model = availabilityGridModel(state, options)
  return model.days[model.dayIndex.get(day as AvailabilityDay) ?? -1]?.short ?? ''
}

/** The text a TimeHeader renders without children. */
export function getAvailabilityGridTimeText(state: unknown, options: unknown, time?: string) {
  const model = availabilityGridModel(state, options)
  return model.rows[model.rowIndex.get(time ?? '') ?? -1]?.label ?? ''
}

/** The text a LegendItem renders without children: the counts its level covers. */
export const getAvailabilityGridLevelText = (state: unknown, options: unknown, level?: number) =>
  getAvailabilityLegend(availabilityGridModel(state, options))[level ?? -1]?.text ?? ''

function slotFromKey(key: string | null): AvailabilitySlot | null {
  if (!key) return null
  const [day, row] = key.split(':').map(Number)
  return { day, row }
}

/** What ActiveCell shows: the slot under the pointer, else the one with focus; `null` for none. */
export function getAvailabilityGridActiveCell(
  state: unknown,
  options: unknown,
): AvailabilityActiveCell | null {
  const { hovered, focused, box } = state as AvailabilityGridView
  const model = availabilityGridModel(state, options)
  const key = hovered ?? focused.value
  if (!box.active || box.active[0] !== model || box.active[1] !== key) {
    box.active = [model, key, getAvailabilityActiveCell(model, slotFromKey(key))]
  }
  return box.active[2]
}

/** The text ActiveCell renders without children. */
export const getAvailabilityGridActiveText = (state: unknown, options: unknown) =>
  getAvailabilityGridActiveCell(state, options)?.text ?? ''

function controllerOf(instance: AnyInstance, update: (patch: Partial<Interaction>) => void) {
  const { box } = view(instance)[0]
  const field = () =>
    (instance.api as unknown as AvailabilityGridApi).fieldScope() as FieldLike | undefined
  const track = (focused: boolean) => {
    const scope = field()
    if (!scope) return
    if (box.focus?.[0] !== scope.focusOwnerRef) {
      box.focus = [
        scope.focusOwnerRef,
        createFieldFocusTracker(
          () => isDisabled(...view(instance)),
          scope.focusOwnerRef as never,
          (next) => field()?.setFocused(next),
        ),
      ]
    }
    box.focus[1](focused)
  }
  return (box.controller ??= new AvailabilityGridController(() => {
    const [state, options] = view(instance)
    return {
      model: availabilityGridModel(state, options),
      paintMode: options.paintMode,
      touchMode: options.touchMode,
      longPressDelay: options.longPressDelay,
      defaultValue:
        (instance.options as { defaultValue?: readonly AvailabilityRange[] }).defaultValue ?? EMPTY,
      setValue: (value, reason, event) =>
        (
          instance.api as unknown as { commit: AvailabilityGridControllerParams['setValue'] }
        ).commit(value, reason, event),
      update,
      onFocusChange(focused) {
        if (focused) {
          track(true)
          return
        }
        const scope = field()
        scope?.setTouched(true)
        track(false)
        if (scope?.validationMode === 'onBlur') scope.validation.commit(view(instance)[0].value)
      },
    }
  }))
}

const AVAILABILITY_GRID_FIELD: GroupFieldKind = {
  value: (instance) => view(instance)[0].value,
  registration: (instance, _, disabled) => ({ enabled: !disabled, name: view(instance)[1].name }),
  formValue: (value) => value,
  filled: (value) => getAvailabilityFormValue(value as AvailabilityRange[]) !== '',
  dirty: (value, initial) =>
    !isSameAvailability(value as AvailabilityRange[], initial as AvailabilityRange[]),
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? view(instance)[1].name,
  control: (instance) => view(instance)[0].box.controller?.getFocusElement() ?? null,
}

/** The Root's side of its Field: it registers the ranges and focuses the tab stop when invalid. */
export class AvailabilityGridFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, AVAILABILITY_GRID_FIELD)
  }

  override sync(next: GroupFieldInput) {
    super.sync(next)
    ;(this.instance.api as unknown as AvailabilityGridApi).controller.syncLabel(
      next.labelable.labelId,
    )
  }
}

const flag = (value: unknown) => (value ? '' : undefined)
const style = (record: object) => /* @__PURE__ */ styleToString(record as Record<string, unknown>)
const HIDDEN_STYLE = /* @__PURE__ */ style(visuallyHidden)
const INPUT_STYLE = /* @__PURE__ */ style(visuallyHiddenInput)
const PINNED_STYLE = /* @__PURE__ */ style(visuallyHiddenInputPinned)
const NO_SELECT = '-webkit-user-select: none; user-select: none; -webkit-touch-callout: none'

/** The Caption names the Grid while there is one, else the Field label. */
const gridLabelledBy = {
  '~names': ['aria-labelledby'],
  '~ref': 'caption',
  '~refs': ['caption', 'fieldLabel'],
  compute: () => ({}),
  '~eval': (
    out: Record<string, string | undefined>,
    name: string,
    _entry: object,
    owner: {
      ids?: { resolve(target: string, key: unknown, tracker: unknown): string | undefined }
    },
    state: AvailabilityGridView,
    _options: AvailabilityGridOptions,
    _props: unknown,
    tracker: unknown,
  ) => {
    out[name] =
      owner.ids?.resolve(state.captioned > 0 ? 'caption' : 'fieldLabel', undefined, tracker) ||
      undefined
  },
} as unknown as AttrNames<any, any, object>

interface CellProps {
  day?: AvailabilityDay | undefined
  time?: string | undefined
}

function readCell(state: unknown, options: unknown, props: CellProps) {
  const current = state as AvailabilityGridView
  const model = availabilityGridModel(state, options)
  const slot = getAvailabilitySlot(model, props.day, props.time)
  if (!slot) return null
  const key = getAvailabilitySlotKey(slot)
  return {
    model,
    slot,
    interaction: {
      tabStop:
        current.active.is(key) ||
        (isSameAvailabilitySlot(slot, model.initialSlot) && current.active.is(null)),
      highlighted: current.focused.is(key),
      preview: current.preview.has(key) ? current.painting : null,
    },
  }
}

const keyOption = () => ({ key: /* @__PURE__ */ opt.value<unknown>({ internal: true }) })
const dayOption = () =>
  /* @__PURE__ */ opt.value<AvailabilityDay>({
    required: true,
    doc: "The day: one of the grid data's `days`.",
  })
const timeOption = () =>
  /* @__PURE__ */ opt.string({
    required: true,
    doc: "The start of the slot, `HH:mm`: the `time` of one of the grid data's `rows`.",
  })

const HEADER_ATTRIBUTES = ['type', 'tabindex', 'aria-label', 'aria-pressed', 'aria-disabled']
const PRESSED = { all: 'true', some: 'mixed', none: 'false' } as const

function headerAttributes(
  state: unknown,
  options: unknown,
  band: { day?: number | undefined; row?: number | undefined },
  label: string | undefined,
) {
  const model = availabilityGridModel(state, options)
  const key = getAvailabilitySlotKey({ day: band.day ?? -1, row: band.row ?? -1 })
  return {
    type: 'button',
    tabindex: model.editable && (state as AvailabilityGridView).active.is(key) ? '0' : '-1',
    'aria-label': label,
    'aria-pressed': model.editable
      ? PRESSED[getAvailabilityRectangleSelection(model, getAvailabilityBand(model, band))]
      : undefined,
    'aria-disabled': model.editable ? undefined : 'true',
  }
}

const headerEvents = {
  click(event: Event, { el, api }: { el: Element; api: unknown }) {
    ;(api as AvailabilityGridApi).controller.clickHeader(el, toNativeEvent(event) as MouseEvent)
  },
}

export const availabilityGridTags = {
  root: 'div',
  caption: 'caption',
  grid: 'table',
  gridHeader: 'thead',
  gridBody: 'tbody',
  gridRow: 'tr',
  dayHeader: 'th',
  dayButton: 'button',
  timeHeader: 'th',
  timeButton: 'button',
  cell: 'td',
  activeCell: 'div',
  legend: 'div',
  legendItem: 'span',
  hiddenInput: 'input',
  status: 'div',
} as const

/**
 * The renderer renders `dayButton` inside a DayHeader and `timeButton` inside a TimeHeader, around
 * the header's children and with its `day` or `time`; and `hiddenInput`, then `status`, as the
 * Root's last children. The status region's text is written by the controller.
 */
export const availabilityGridPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'availability-grid',
  options: availabilityGridOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      slot: 'grid',
      input: 'hiddenInput',
      parts: ['root'],
      value: (state: AvailabilityGridView) => state.value,
      labelable: () => 'root',
      disabled: isDisabled,
    }),
  ],
  state: () => ({
    active: keyed<string | null>(null),
    focused: keyed<string | null>(null),
    hovered: null as string | null,
    preview: keyed<ReadonlySet<string>>(NO_SLOTS),
    painting: null as AvailabilityPaint | null,
    captioned: 0,
    box: {} as AvailabilityGridBox,
  }),
  api: (context) => {
    const { instance } = context
    const controller = controllerOf(instance, (patch) => {
      instance.batch(() => {
        for (const key in patch) {
          context.set(key as never, patch[key as keyof Interaction] as never)
        }
      })
    })
    let checked: AvailabilityGridModel | undefined
    const stop = instance.watch((tracker) => {
      const { state, options } = instance.view(tracker)
      const model = availabilityGridModel(state, options)
      if (model === checked) return
      checked = model
      if (process.env.NODE_ENV !== 'production') {
        for (const message of getAvailabilityGridWarnings(model)) warn(message)
      }
      controller.sync()
    })
    context.own(() => {
      stop()
      controller.dispose()
    })
    return {
      controller,
      commit: (
        value: AvailabilityRange[],
        reason: AvailabilityGridChangeReason,
        event: Event,
      ): boolean => context.change('value', value, { reason, event }),
      countCaption() {
        context.set('captioned', context.state.captioned + 1)
        return () => context.set('captioned', Math.max(0, context.state.captioned - 1))
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-painting': (state) => state.painting ?? undefined,
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-disabled': (state, options) => flag(isDisabled(state as never, options)),
        'data-touch-mode': (_, options) => options.touchMode,
        style: (state, options) => {
          const { days, rows } = availabilityGridModel(state, options)
          return `--availability-grid-days: ${days.length}; --availability-grid-slots: ${rows.length}`
        },
      },
      bind: (el, part) =>
        (part.api as unknown as AvailabilityGridApi).controller.attachRoot(el as HTMLElement),
      state: (state, options): AvailabilityGridState => {
        const model = availabilityGridModel(state, options)
        return {
          painting: state.painting,
          readOnly: options.readOnly,
          disabled: Boolean(model.input.disabled),
          required: options.required,
          empty: model.value.length === 0,
        }
      },
    }),
    caption: slot({
      bind: (_, part) => (part.api as unknown as AvailabilityGridApi).countCaption(),
    }),
    grid: slot({
      attrs: {
        role: 'grid',
        'aria-labelledby': gridLabelledBy,
        'aria-label': (state, options) =>
          state.captioned > 0
            ? undefined
            : availabilityGridModel(state, options).labels.grid || undefined,
        'aria-multiselectable': (_, options) =>
          options.readOnly && options.responses ? undefined : 'true',
        'aria-readonly': (_, options) => (options.readOnly ? 'true' : undefined),
        'aria-disabled': (state, options) =>
          isDisabled(state as never, options) ? 'true' : undefined,
        style: (state, options) =>
          availabilityGridModel(state, options).editable
            ? `touch-action: ${options.touchMode === 'drag' ? 'none' : 'manipulation'}; ${NO_SELECT}`
            : undefined,
      },
      on: {
        keydown(event, { api }) {
          ;(api as unknown as AvailabilityGridApi).controller.keydown(
            toNativeEvent(event) as KeyboardEvent,
          )
        },
        pointerdown(event, { api }) {
          ;(api as unknown as AvailabilityGridApi).controller.press(
            toNativeEvent(event) as PointerEvent,
          )
        },
        focusin(event, { api }) {
          ;(api as unknown as AvailabilityGridApi).controller.focusin(
            getTarget(toNativeEvent(event)),
          )
        },
        focusout(event, { api }) {
          ;(api as unknown as AvailabilityGridApi).controller.focusout(event.relatedTarget)
        },
      },
      bind: (el, part) =>
        (part.api as unknown as AvailabilityGridApi).controller.attachGrid(el as HTMLElement),
    }),
    gridHeader: slot({ props: keyOption() }),
    gridBody: slot({ props: keyOption() }),
    gridRow: slot({ props: keyOption() }),
    dayHeader: slot({
      props: { ...keyOption(), day: dayOption() },
      attrs: {
        scope: 'col',
        'data-day': (_, __, props) => (props.day === undefined ? undefined : String(props.day)),
      },
      state: (_, __, props) => ({ day: props.day as AvailabilityDay }),
    }),
    dayButton: slot({
      props: { ...keyOption(), day: dayOption() },
      attrs: {
        button: /* @__PURE__ */ names(HEADER_ATTRIBUTES, (state, options, props) => {
          const model = availabilityGridModel(state, options)
          const day = model.dayIndex.get((props as CellProps).day as AvailabilityDay)
          return day === undefined
            ? {}
            : headerAttributes(state, options, { day }, model.days[day].long)
        }),
      },
      on: headerEvents,
      bind: (el, part) =>
        (part.api as unknown as AvailabilityGridApi).controller.attachButton(el, () => ({
          day: part.props.day as AvailabilityDay,
        })),
    }),
    timeHeader: slot({
      props: { ...keyOption(), time: timeOption() },
      attrs: {
        scope: 'row',
        'data-time': (_, __, props) => props.time,
        'data-hour-start': (state, options, props) => {
          const model = availabilityGridModel(state, options)
          return flag(model.rows[model.rowIndex.get(props.time as string) ?? -1]?.hourStart)
        },
      },
      state: (_, __, props) => ({ time: props.time as string }),
    }),
    timeButton: slot({
      props: { ...keyOption(), time: timeOption() },
      attrs: {
        button: /* @__PURE__ */ names(HEADER_ATTRIBUTES, (state, options, props) => {
          const model = availabilityGridModel(state, options)
          const row = model.rowIndex.get((props as CellProps).time as string)
          return row === undefined
            ? {}
            : headerAttributes(state, options, { row }, model.rows[row].label)
        }),
      },
      on: headerEvents,
      bind: (el, part) =>
        (part.api as unknown as AvailabilityGridApi).controller.attachButton(el, () => ({
          time: part.props.time,
        })),
    }),
    cell: slot({
      props: { ...keyOption(), day: dayOption(), time: timeOption() },
      attrs: {
        cell: /* @__PURE__ */ names(AVAILABILITY_CELL_ATTRIBUTES, (state, options, props) => {
          const cell = readCell(state, options, props as CellProps)
          return cell
            ? getAvailabilityCellAttributes(cell.model, cell.slot, cell.interaction)
            : { role: 'gridcell' }
        }),
      },
      on: {
        click(event, { el, api }) {
          ;(api as unknown as AvailabilityGridApi).controller.clickCell(
            el,
            toNativeEvent(event) as MouseEvent,
          )
        },
        pointerenter(event, { el, api }) {
          if (event.pointerType === 'touch') return
          ;(api as unknown as AvailabilityGridApi).controller.hover(el)
        },
        pointerleave(_, { api }) {
          ;(api as unknown as AvailabilityGridApi).controller.hover(null)
        },
      },
      bind: (el, part) =>
        (part.api as unknown as AvailabilityGridApi).controller.attachCell(el, () => ({
          day: part.props.day as AvailabilityDay,
          time: part.props.time,
        })),
      state: (state, options, props): Partial<AvailabilityGridCellState> => {
        const cell = readCell(state, options, props as CellProps)
        if (!cell) return {}
        const { highlighted, preview } = cell.interaction
        return { ...getAvailabilitySlotState(cell.model, cell.slot), highlighted, preview }
      },
    }),
    activeCell: slot({
      attrs: {
        'aria-hidden': 'true',
        'data-empty': (state, options) =>
          flag(getAvailabilityGridActiveCell(state, options) === null),
      },
      state: (state, options) => ({ cell: getAvailabilityGridActiveCell(state, options) }),
    }),
    legend: slot({}),
    legendItem: slot({
      props: {
        ...keyOption(),
        level: /* @__PURE__ */ opt.number({
          required: true,
          doc: 'The level of the item, 0 to `levels - 1`.',
        }),
      },
      attrs: {
        'data-level': (_, __, props) =>
          typeof props.level === 'number' ? String(props.level) : undefined,
        style: (_, __, props) =>
          typeof props.level === 'number' ? `--availability-grid-level: ${props.level}` : undefined,
      },
      state: (_, __, props) => ({ level: props.level as number }),
    }),
    hiddenInput: slot({
      attrs: {
        value: (state) => getAvailabilityFormValue(state.value),
        name: (state, options) => state.field.name ?? options.name,
        form: (_, options) => options.form,
        required: (_, options) => flag(options.required),
        readonly: (_, options) => flag(options.readOnly),
        disabled: (state, options) => flag(isDisabled(state as never, options)),
        tabindex: '-1',
        'aria-hidden': 'true',
        style: (state, options) =>
          (state.field.name ?? options.name) ? INPUT_STYLE : PINNED_STYLE,
      },
      on: {
        focus(_, { api }) {
          ;(api as unknown as AvailabilityGridApi).controller.getFocusElement()?.focus()
        },
        invalid(_, { el }) {
          // Chrome shows no validation message for a zero-size input.
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
      },
      bind: (el, part) =>
        (part.api as unknown as AvailabilityGridApi).controller.attachInput(el as HTMLInputElement),
    }),
    status: slot({
      attrs: {
        ...(getLiveRegionProps('polite') as Record<string, string>),
        'aria-atomic': 'true',
        style: HIDDEN_STYLE,
      },
      bind: (el, part) => {
        const { status } = (part.api as unknown as AvailabilityGridApi).controller
        status.setStatusElement(el as HTMLElement)
        return () => status.setStatusElement(null)
      },
    }),
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
  }),
})

const SLOT_ATTRIBUTES = {
  'data-day': 'The day: 0 (Sunday) to 6, or a date `YYYY-MM-DD`.',
  'data-time': 'The start of the slot, `HH:mm`.',
  'data-hour-start': 'Present when the slot starts on the hour.',
}
const LEVEL_VARIABLE = {
  '--availability-grid-level': { description: 'The level of the slot.', type: 'number' },
}

const FIELD_ATTRIBUTES = {
  'data-valid': 'Present when the grid is in a valid state (when wrapped in Field.Root).',
  'data-invalid': 'Present when the grid is in an invalid state (when wrapped in Field.Root).',
  'data-touched': 'Present when the grid has been touched (when wrapped in Field.Root).',
  'data-dirty': 'Present when the value has changed (when wrapped in Field.Root).',
  'data-filled': 'Present when the value is not empty (when wrapped in Field.Root).',
  'data-focused': 'Present when the grid is focused (when wrapped in Field.Root).',
}

export const availabilityGridDocs = {
  component: 'AvailabilityGrid',
  source: 'packages/ui-dom/src/availability-grid.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'AvailabilityGridRoot',
      description:
        'Groups all parts of the availability grid: a week, or a list of dates, on which a person\npaints the times they are free, and on which the answers of several people are read.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-painting': 'The direction of the drag in progress: `add` or `remove`.',
        'data-readonly': 'Present when the value cannot be changed.',
        'data-disabled': 'Present when the grid is disabled.',
        'data-touch-mode': 'The `touchMode`: `hold` or `drag`.',
        ...FIELD_ATTRIBUTES,
      },
      cssVariables: {
        '--availability-grid-days': { description: 'The number of days.', type: 'number' },
        '--availability-grid-slots': {
          description: 'The number of slots of a day.',
          type: 'number',
        },
      },
    },
    Caption: {
      slot: 'caption',
      export: 'AvailabilityGridCaption',
      description:
        'The visible name of the grid. While it is rendered it names the grid in place of the default\nlabel.\nRenders a `<caption>` element.',
    },
    Grid: {
      slot: 'grid',
      export: 'AvailabilityGridGrid',
      description:
        'The grid of slots. Its children may be a function of the `days` and the `rows`.\nRenders a `<table>` element.',
      attributes: FIELD_ATTRIBUTES,
    },
    GridHeader: {
      slot: 'gridHeader',
      export: 'AvailabilityGridGridHeader',
      description: 'The header row of the grid.\nRenders a `<thead>` element.',
    },
    GridBody: {
      slot: 'gridBody',
      export: 'AvailabilityGridGridBody',
      description: 'The body of the grid.\nRenders a `<tbody>` element.',
    },
    GridRow: {
      slot: 'gridRow',
      export: 'AvailabilityGridGridRow',
      description: 'A row of the grid.\nRenders a `<tr>` element.',
    },
    DayHeader: {
      slot: 'dayHeader',
      export: 'AvailabilityGridDayHeader',
      description:
        'The header of a day, with a button that toggles the whole day. Shows the short name of the\nday.\nRenders a `<th>` element with a `<button>` inside.',
      attributes: { 'data-day': SLOT_ATTRIBUTES['data-day'] },
    },
    TimeHeader: {
      slot: 'timeHeader',
      export: 'AvailabilityGridTimeHeader',
      description:
        'The header of a time, with a button that toggles that time on every day. Shows the start of\nthe slot.\nRenders a `<th>` element with a `<button>` inside.',
      attributes: {
        'data-time': SLOT_ATTRIBUTES['data-time'],
        'data-hour-start': SLOT_ATTRIBUTES['data-hour-start'],
      },
    },
    Cell: {
      slot: 'cell',
      export: 'AvailabilityGridCell',
      description: 'A slot, named by its day and times.\nRenders a `<td>` element.',
      attributes: {
        ...SLOT_ATTRIBUTES,
        'data-selected': 'Present when the whole slot is in the value.',
        'data-partial': 'Present when part of the slot is in the value.',
        'data-preview': 'What the drag in progress does to the slot: `add` or `remove`.',
        'data-unavailable': 'Present when the slot cannot be painted.',
        'data-highlighted': 'Present when the slot has focus.',
        'data-range-start': 'Present on the first slot of a selected block of a day.',
        'data-range-end': 'Present on the last slot of a selected block of a day.',
        'data-level': 'The level of how many are free, with `responses`.',
      },
      cssVariables: LEVEL_VARIABLE,
    },
    ActiveCell: {
      slot: 'activeCell',
      export: 'AvailabilityGridActiveCell',
      description:
        "The slot under the pointer, else the one with focus, with who is free. Hidden from assistive\ntechnology: each slot's name and description say it.\nRenders a `<div>` element.",
      attributes: { 'data-empty': 'Present when no slot is hovered or focused.' },
    },
    Legend: {
      slot: 'legend',
      export: 'AvailabilityGridLegend',
      description: 'The legend of the levels.\nRenders a `<div>` element.',
    },
    LegendItem: {
      slot: 'legendItem',
      export: 'AvailabilityGridLegendItem',
      description:
        'A level of the legend. Shows how many people it covers.\nRenders a `<span>` element.',
      attributes: { 'data-level': 'The level.' },
      cssVariables: LEVEL_VARIABLE,
    },
  },
}

export const availabilityGridTree: PartTree = {
  component: 'AvailabilityGrid',
  root: {
    part: 'Root',
    options: true,
    props: { minTime: '09:00', maxTime: '12:00', slotDuration: 60 },
    children: [
      {
        part: 'Grid',
        fn: { args: ['$layout'] },
        children: [
          {
            part: 'GridHeader',
            children: [
              {
                part: 'GridRow',
                children: [
                  { part: 'td' },
                  {
                    part: 'DayHeader',
                    each: ['$layout.days'],
                    as: '$day',
                    bind: { day: '$day.day' },
                  },
                ],
              },
            ],
          },
          {
            part: 'GridBody',
            children: [
              {
                part: 'GridRow',
                each: ['$layout.rows'],
                as: '$row',
                children: [
                  { part: 'TimeHeader', bind: { time: '$row.time' } },
                  {
                    part: 'Cell',
                    each: ['$layout.days'],
                    as: '$day',
                    bind: { day: '$day.day', time: '$row.time' },
                  },
                ],
              },
            ],
          },
        ],
      },
      { part: 'ActiveCell' },
      {
        part: 'Legend',
        children: [{ part: 'LegendItem', repeat: 5, bind: { level: '$index' } }],
      },
    ],
  },
}

export const availabilityGridSamples = {
  value: [[], [{ day: 1, start: '09:00', end: '11:00' }]],
}

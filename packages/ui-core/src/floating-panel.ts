import { isComposingKeyEvent } from './hotkeys'
import type { Props, StateAttributesMapping } from './props'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of Floating Panel (decision 60, `docs/design/log/floating-panel.md`): the
 * size limits and clamps, the move and resize steps of a gesture or a key, the rendered rect of
 * each stage, the stage transitions, the inline geometry and the parts' props. Core never reads
 * the DOM; the boundary and the measured box are arguments. The listeners, the measuring, the
 * gestures and the per-Document stack are dom's `FloatingPanelController`.
 */

export type FloatingPanelStage = 'normal' | 'maximized' | 'minimized'

export type FloatingPanelResizeHandlePosition =
  | 'top'
  | 'right'
  | 'bottom'
  | 'left'
  | 'top-left'
  | 'top-right'
  | 'bottom-left'
  | 'bottom-right'

export interface FloatingPanelPosition {
  x: number
  y: number
}

export interface FloatingPanelSize {
  width: number
  height: number
}

export interface FloatingPanelLabels {
  /** The Maximize toggle's `aria-label` when its content has no text. */
  maximize: string
  /** The Minimize toggle's `aria-label` when its content has no text. */
  minimize: string
}

export type FloatingPanelGeometryChangeReason =
  | 'drag'
  | 'keyboard'
  | 'escape-key'
  | 'window-resize'
  | 'container-resize'
  | 'none'

export type FloatingPanelStageChangeReason =
  | 'maximize-press'
  | 'minimize-press'
  | 'pointer'
  | 'trigger-press'
  | 'close-press'
  | 'escape-key'
  | 'imperative-action'
  | 'none'

export type FloatingPanelBoundaryKind = 'viewport' | 'element'

export const DEFAULT_FLOATING_PANEL_LABELS: FloatingPanelLabels = {
  maximize: 'Maximize',
  minimize: 'Minimize',
}

/** `labels` over the defaults; an `undefined` entry is ignored. */
export function getFloatingPanelLabels(
  labels: Partial<FloatingPanelLabels> | undefined,
): FloatingPanelLabels {
  return mergeTagListLabels(DEFAULT_FLOATING_PANEL_LABELS, labels)
}

export const DEFAULT_FLOATING_PANEL_MIN_SIZE: FloatingPanelSize = { width: 120, height: 100 }

export const FLOATING_PANEL_BOUNDARY_ERROR =
  'Base UI: The FloatingPanel boundary is not the containing block of FloatingPanel.Popup. ' +
  'Positions are measured from the boundary but applied from the containing block, so the ' +
  'panel can be placed outside it. Render FloatingPanel.Portal with `container` set to the ' +
  'boundary and give the boundary `position: relative`.'

// ---------------------------------------------------------------------------------------------
// Values and limits

const isFiniteNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value)

/** A non-finite coordinate keeps the previous one (0 without one). */
export function sanitizeFloatingPanelPosition(
  position: FloatingPanelPosition,
  previous: FloatingPanelPosition | undefined,
): FloatingPanelPosition {
  return {
    x: isFiniteNumber(position.x) ? position.x : (previous?.x ?? 0),
    y: isFiniteNumber(position.y) ? position.y : (previous?.y ?? 0),
  }
}

/** A non-finite side keeps the previous one (0 without one); a negative one becomes 0. */
export function sanitizeFloatingPanelSize(
  size: FloatingPanelSize,
  previous: FloatingPanelSize | undefined,
): FloatingPanelSize {
  return {
    width: Math.max(0, isFiniteNumber(size.width) ? size.width : (previous?.width ?? 0)),
    height: Math.max(0, isFiniteNumber(size.height) ? size.height : (previous?.height ?? 0)),
  }
}

export interface FloatingPanelLimits {
  minWidth: number
  minHeight: number
  maxWidth: number
  maxHeight: number
}

/**
 * `minSize` (default 120 × 100) and `maxSize` (default none) as limits: non-finite numbers fall
 * back to the defaults, negatives become 0, a `maxSize` below `minSize` is raised to it.
 */
export function getFloatingPanelLimits(
  minSize: FloatingPanelSize | undefined,
  maxSize: FloatingPanelSize | undefined,
): FloatingPanelLimits {
  const minWidth = Math.max(
    0,
    isFiniteNumber(minSize?.width) ? minSize.width : DEFAULT_FLOATING_PANEL_MIN_SIZE.width,
  )
  const minHeight = Math.max(
    0,
    isFiniteNumber(minSize?.height) ? minSize.height : DEFAULT_FLOATING_PANEL_MIN_SIZE.height,
  )
  const maxWidth = isFiniteNumber(maxSize?.width) ? maxSize.width : Infinity
  const maxHeight = isFiniteNumber(maxSize?.height) ? maxSize.height : Infinity
  return {
    minWidth,
    minHeight,
    maxWidth: Math.max(maxWidth, minWidth),
    maxHeight: Math.max(maxHeight, minHeight),
  }
}

/** `minSize` ≤ size ≤ `maxSize`, then ≤ the boundary, which wins over `minSize`. */
export function clampFloatingPanelSize(
  size: FloatingPanelSize,
  limits: FloatingPanelLimits,
  boundary: FloatingPanelSize | null,
): FloatingPanelSize {
  let width = Math.min(Math.max(size.width, limits.minWidth), limits.maxWidth)
  let height = Math.min(Math.max(size.height, limits.minHeight), limits.maxHeight)
  if (boundary) {
    width = Math.min(width, boundary.width)
    height = Math.min(height, boundary.height)
  }
  return { width, height }
}

/** `x` in `[0, boundaryWidth − width]`, `y` in `[0, boundaryHeight − height]`. */
export function clampFloatingPanelPosition(
  position: FloatingPanelPosition,
  size: FloatingPanelSize,
  boundary: FloatingPanelSize | null,
): FloatingPanelPosition {
  if (!boundary) {
    return position
  }
  return {
    x: Math.min(Math.max(position.x, 0), Math.max(0, boundary.width - size.width)),
    y: Math.min(Math.max(position.y, 0), Math.max(0, boundary.height - size.height)),
  }
}

/** The position that centres a box of `size` in the boundary. */
export function getFloatingPanelCentredPosition(
  size: FloatingPanelSize,
  boundary: FloatingPanelSize,
): FloatingPanelPosition {
  return {
    x: Math.max(0, (boundary.width - size.width) / 2),
    y: Math.max(0, (boundary.height - size.height) / 2),
  }
}

export const isSameFloatingPanelPosition = (
  a: FloatingPanelPosition | undefined,
  b: FloatingPanelPosition | undefined,
) => a?.x === b?.x && a?.y === b?.y

export const isSameFloatingPanelSize = (
  a: FloatingPanelSize | null | undefined,
  b: FloatingPanelSize | null | undefined,
) => a?.width === b?.width && a?.height === b?.height

// ---------------------------------------------------------------------------------------------
// The rendered rect

export interface FloatingPanelLayout {
  /** The rendered top-left; `undefined` while centred by CSS. */
  position: FloatingPanelPosition | undefined
  /** The rendered size; `undefined` while content-sized. */
  size: FloatingPanelSize | undefined
  /** The box the clamps use: the size, else the measured box (0 × 0 before measuring). */
  box: FloatingPanelSize
}

export interface FloatingPanelLayoutInput {
  position: FloatingPanelPosition | undefined
  size: FloatingPanelSize | undefined
  measured: FloatingPanelSize | null
  boundary: FloatingPanelSize | null
  stage: FloatingPanelStage
  limits: FloatingPanelLimits
}

/**
 * The rendered rect: the boundary's whole box while maximized (once measured); otherwise the size
 * clamped first, then the position clamped with the size, or with the measured box while
 * content-sized or minimized (whose height is the content's).
 */
export function getFloatingPanelLayout(input: FloatingPanelLayoutInput): FloatingPanelLayout {
  const { boundary, stage, measured, limits } = input
  if (stage === 'maximized' && boundary) {
    return { position: { x: 0, y: 0 }, size: { ...boundary }, box: { ...boundary } }
  }
  const size = input.size ? clampFloatingPanelSize(input.size, limits, boundary) : undefined
  const box = {
    width: size?.width ?? measured?.width ?? 0,
    height:
      stage === 'minimized'
        ? (measured?.height ?? size?.height ?? 0)
        : (size?.height ?? measured?.height ?? 0),
  }
  const position = input.position
    ? clampFloatingPanelPosition(input.position, box, boundary)
    : undefined
  return { position, size, box }
}

// ---------------------------------------------------------------------------------------------
// Moving and resizing

export interface FloatingPanelRect extends FloatingPanelPosition, FloatingPanelSize {}

/**
 * A resize from `position` by a pointer delta: the opposite edge or corner stays anchored; the
 * limits and the boundary stop the moving side.
 */
export function resizeFloatingPanel(
  start: FloatingPanelRect,
  handle: FloatingPanelResizeHandlePosition,
  dx: number,
  dy: number,
  limits: FloatingPanelLimits,
  boundary: FloatingPanelSize | null,
): FloatingPanelRect {
  let { x, y, width, height } = start
  const boundaryWidth = boundary?.width ?? Infinity
  const boundaryHeight = boundary?.height ?? Infinity
  if (handle.includes('left')) {
    const right = start.x + start.width
    width = Math.min(Math.max(start.width - dx, limits.minWidth), limits.maxWidth, right)
    x = right - width
  } else if (handle.includes('right')) {
    width = Math.min(
      Math.max(start.width + dx, limits.minWidth),
      limits.maxWidth,
      boundaryWidth - start.x,
    )
  }
  if (handle.startsWith('top')) {
    const bottom = start.y + start.height
    height = Math.min(Math.max(start.height - dy, limits.minHeight), limits.maxHeight, bottom)
    y = bottom - height
  } else if (handle.startsWith('bottom')) {
    height = Math.min(
      Math.max(start.height + dy, limits.minHeight),
      limits.maxHeight,
      boundaryHeight - start.y,
    )
  }
  return { x, y, width, height }
}

/** A keyboard resize: the top-left corner stays, the right and bottom edges move. */
export function resizeFloatingPanelByKey(
  start: FloatingPanelRect,
  dx: number,
  dy: number,
  limits: FloatingPanelLimits,
  boundary: FloatingPanelSize | null,
): FloatingPanelSize {
  return {
    width: Math.min(
      Math.max(start.width + dx, limits.minWidth),
      limits.maxWidth,
      (boundary?.width ?? Infinity) - start.x,
    ),
    height: Math.min(
      Math.max(start.height + dy, limits.minHeight),
      limits.maxHeight,
      (boundary?.height ?? Infinity) - start.y,
    ),
  }
}

export interface FloatingPanelKeyEvent {
  key: string
  shiftKey: boolean
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  isComposing?: boolean | undefined
  defaultPrevented: boolean
}

export interface FloatingPanelKeyAction {
  type: 'move' | 'resize'
  dx: number
  dy: number
}

const ARROWS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
}

/**
 * The Popup's move and resize keys, physical: arrows move by `step`, Shift by `largeStep`; with
 * Alt they resize. `null` when the key is not one, the target is not the Popup itself, a
 * modifier, composition or an earlier `preventDefault()` rules it out, or the stage and props
 * allow neither.
 */
export function getFloatingPanelKeyAction(
  event: FloatingPanelKeyEvent,
  options: {
    targetIsPopup: boolean
    step: number
    largeStep: number
    canMove: boolean
    canResize: boolean
  },
): FloatingPanelKeyAction | null {
  if (
    !options.targetIsPopup ||
    event.defaultPrevented ||
    event.ctrlKey ||
    event.metaKey ||
    isComposingKeyEvent(event as KeyboardEvent)
  ) {
    return null
  }
  const delta = ARROWS[event.key]
  if (!delta) {
    return null
  }
  const amount = event.shiftKey ? options.largeStep : options.step
  if (event.altKey ? !options.canResize : !options.canMove) {
    return null
  }
  return { type: event.altKey ? 'resize' : 'move', dx: delta[0] * amount, dy: delta[1] * amount }
}

// ---------------------------------------------------------------------------------------------
// Stages

export type FloatingPanelStageAction = 'maximize' | 'minimize' | 'double-click' | 'close'

/**
 * The stage after an action: Maximize toggles `maximized` and `normal` (from `minimized` it goes
 * to `maximized`), Minimize toggles `minimized` and the stage before it, a double-click toggles
 * `maximized` and `normal`, closing returns to `normal`.
 */
export function getNextFloatingPanelStage(
  stage: FloatingPanelStage,
  action: FloatingPanelStageAction,
  stageBeforeMinimize: FloatingPanelStage,
): FloatingPanelStage {
  switch (action) {
    case 'maximize':
    case 'double-click':
      return stage === 'maximized' ? 'normal' : 'maximized'
    case 'minimize':
      return stage === 'minimized' ? stageBeforeMinimize : 'minimized'
    default:
      return 'normal'
  }
}

/** Moving works in `normal` and `minimized`, resizing in `normal` only. */
export function getFloatingPanelAbilities(
  stage: FloatingPanelStage,
  draggable: boolean,
  resizable: boolean,
) {
  return {
    canMove: draggable && stage !== 'maximized',
    canResize: resizable && stage === 'normal',
  }
}

// ---------------------------------------------------------------------------------------------
// Parts

/**
 * The Popup's inline geometry: `fixed` for the viewport, `absolute` for an element; the rendered
 * rect in px and its CSS variables, or the CSS centring before the first measure; no `height`
 * while minimized; `--panel-index` once stacked.
 */
export function getFloatingPanelPopupStyle(options: {
  layout: FloatingPanelLayout
  stage: FloatingPanelStage
  boundaryKind: FloatingPanelBoundaryKind
  index: number
}): Record<string, string> {
  const { layout, stage, boundaryKind, index } = options
  const style: Record<string, string> = {
    position: boundaryKind === 'viewport' ? 'fixed' : 'absolute',
    maxWidth: '100%',
    maxHeight: '100%',
    boxSizing: 'border-box',
  }
  if (layout.position) {
    style.left = `${layout.position.x}px`
    style.top = `${layout.position.y}px`
    style['--panel-x'] = `${layout.position.x}px`
    style['--panel-y'] = `${layout.position.y}px`
  } else {
    style.left = '50%'
    style.top = '50%'
    style.translate = '-50% -50%'
  }
  if (layout.size) {
    style.width = `${layout.size.width}px`
    style['--panel-width'] = `${layout.size.width}px`
    if (stage !== 'minimized') {
      style.height = `${layout.size.height}px`
      style['--panel-height'] = `${layout.size.height}px`
    }
  }
  if (index >= 0) {
    style['--panel-index'] = String(index)
  }
  return style
}

export interface FloatingPanelPopupAttributesState {
  stage: FloatingPanelStage
  dragging: boolean
  resizing: boolean
  topmost: boolean
}

/** The Popup's own data attributes, beside Dialog's. */
export function getFloatingPanelPopupAttributes(state: FloatingPanelPopupAttributesState): Props {
  return {
    'data-dragging': state.dragging ? '' : undefined,
    'data-resizing': state.resizing ? '' : undefined,
    'data-maximized': state.stage === 'maximized' ? '' : undefined,
    'data-minimized': state.stage === 'minimized' ? '' : undefined,
    'data-topmost': state.topmost ? '' : undefined,
  }
}

/** `tabIndex` 0 while the Popup can move or resize by keyboard, -1 otherwise. */
export function getFloatingPanelPopupTabIndex(draggable: boolean, resizable: boolean) {
  return draggable || resizable ? 0 : -1
}

/** No text selection and no touch scrolling on the DragHandle. */
export function getFloatingPanelDragHandleProps(): Props {
  return {
    style: { touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none' },
  }
}

/** A ResizeHandle is hidden from assistive technology and takes no touch scrolling. */
export function getFloatingPanelResizeHandleProps(): Props {
  return {
    'aria-hidden': 'true',
    style: { touchAction: 'none' },
  }
}

/** The Body is `hidden` while minimized. */
export function getFloatingPanelBodyProps(stage: FloatingPanelStage): Props {
  return { hidden: stage === 'minimized' || undefined }
}

/**
 * A toggle's `aria-pressed` and name: an `aria-labelledby` prop wins, an `aria-label` prop
 * replaces the label, the label applies when the content has no text. The name never changes
 * with the stage.
 */
export function getFloatingPanelToggleProps(options: {
  pressed: boolean
  text: string
  ariaLabel: string | undefined
  ariaLabelledBy: string | undefined
  label: string
}): Props {
  const { pressed, text, ariaLabel, ariaLabelledBy, label } = options
  let name: string | undefined
  if (ariaLabelledBy === undefined) {
    name = ariaLabel ?? (text.trim() === '' ? label : undefined)
  }
  return { 'aria-pressed': pressed, 'aria-label': name, 'aria-labelledby': ariaLabelledBy }
}

export interface FloatingPanelBodyState {
  stage: FloatingPanelStage
}

export const floatingPanelBodyStateAttributesMapping: StateAttributesMapping<FloatingPanelBodyState> =
  {
    stage: () => null,
  }

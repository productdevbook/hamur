import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { formatPaginationLabel } from './pagination'
import type { Props } from './props'

/**
 * The pure decisions of Tour, a component upstream does not have (`docs/design/log/tour.md`): the
 * step model (resolution order of an opening, next, previous, the list changing, the missing-target
 * policy), progress, the labels, the spotlight geometry and its even-odd cut-out, the arrow-key
 * mapping and the props of the parts. Target lookup, waiting, measuring and the listeners are dom's
 * `TourController`.
 */

export type TourSide = 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end'
export type TourAlign = 'start' | 'center' | 'end'

export interface TourSpotlightCorners {
  topLeft?: number | undefined
  topRight?: number | undefined
  bottomRight?: number | undefined
  bottomLeft?: number | undefined
}

export type TourSpotlightRadius = number | 'auto' | TourSpotlightCorners

export type TourMissingTarget = 'skip' | 'center' | 'close'

export type TourScrollTarget = boolean | ScrollIntoViewOptions | ((target: Element) => void)

/**
 * A step. `Target` is the adapter's target type (a selector, an element, a virtual element, a ref
 * or a getter) and `InitialFocus` the adapter's Popover `initialFocus` type.
 */
export interface TourStep<Data = unknown, Target = unknown, InitialFocus = unknown> {
  id: string
  target?: Target | null | undefined
  data?: Data | undefined
  side?: TourSide | undefined
  align?: TourAlign | undefined
  sideOffset?: number | undefined
  alignOffset?: number | undefined
  spotlight?: Target | false | undefined
  spotlightPadding?: number | undefined
  spotlightRadius?: TourSpotlightRadius | undefined
  backdrop?: boolean | undefined
  scrollTarget?: TourScrollTarget | undefined
  missingTarget?: TourMissingTarget | undefined
  targetTimeout?: number | undefined
  initialFocus?: InitialFocus | undefined
}

type AnyStep = Pick<TourStep, 'id'>

// ---------------------------------------------------------------------------------------------
// Reasons and event details
// ---------------------------------------------------------------------------------------------

export type TourOpenChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.escapeKey
  | typeof REASONS.outsidePress
  | typeof REASONS.closePress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none
  | typeof REASONS.complete
  | typeof REASONS.skipPress
  | typeof REASONS.targetMissing

export type TourStepChangeReason =
  | typeof REASONS.nextPress
  | typeof REASONS.previousPress
  | typeof REASONS.keyboard
  | typeof REASONS.imperativeAction
  | typeof REASONS.triggerPress
  | typeof REASONS.targetMissing
  | typeof REASONS.none

export type TourStepChangeEventDetails = ChangeEventDetails<TourStepChangeReason> & {
  /** The index of the requested step. */
  index: number
  /** The number of steps. */
  count: number
}

export function createTourStepChangeDetails(
  reason: TourStepChangeReason,
  index: number,
  count: number,
  event?: Event | undefined,
  trigger?: Element | undefined,
): TourStepChangeEventDetails {
  return createChangeEventDetails(reason, event, trigger, {
    index,
    count,
  }) as TourStepChangeEventDetails
}

// ---------------------------------------------------------------------------------------------
// Step model
// ---------------------------------------------------------------------------------------------

export function getTourStepIndex(steps: readonly AnyStep[], id: string | null | undefined) {
  if (id == null) {
    return -1
  }
  return steps.findIndex((step) => step.id === id)
}

export interface TourStepInfo {
  /** The index of the step, `-1` when there is none. */
  index: number
  count: number
  first: boolean
  last: boolean
}

export function getTourStepInfo(
  steps: readonly AnyStep[],
  id: string | null | undefined,
): TourStepInfo {
  const index = getTourStepIndex(steps, id)
  const count = steps.length
  return {
    index,
    count,
    first: index === 0,
    last: index !== -1 && index === count - 1,
  }
}

/** The index of the step next to `index` in `direction`, or `-1` past either end. */
export function getAdjacentTourStepIndex(
  steps: readonly AnyStep[],
  index: number,
  direction: 1 | -1,
) {
  const next = index + direction
  return next >= 0 && next < steps.length ? next : -1
}

export interface TourStartOptions {
  /** `Tour.Trigger`'s `step` or the id given to `actionsRef.start`. */
  requested?: string | null | undefined
  /** The controlled `step` prop. */
  controlled?: string | null | undefined
  defaultStep?: string | null | undefined
}

/**
 * The step an opening starts at: the requested id, else the controlled `step`, else `defaultStep`,
 * else the first step. An id that names no step falls through to the next source. `null` when the
 * list is empty.
 */
export function getTourStartStepId(
  steps: readonly AnyStep[],
  options: TourStartOptions,
): string | null {
  for (const id of [options.requested, options.controlled, options.defaultStep]) {
    if (id != null && getTourStepIndex(steps, id) !== -1) {
      return id
    }
  }
  return steps[0]?.id ?? null
}

/**
 * The step to show after the `steps` list changed: the shown id when it is still listed, else the
 * first step after it in the previous order that remains, else the last step before it that
 * remains, else `null` (the tour closes with `none`).
 */
export function getTourStepAfterListChange(
  previousSteps: readonly AnyStep[],
  nextSteps: readonly AnyStep[],
  shownId: string | null,
): string | null {
  if (shownId == null) {
    return null
  }
  if (getTourStepIndex(nextSteps, shownId) !== -1) {
    return shownId
  }
  const previousIndex = getTourStepIndex(previousSteps, shownId)
  if (previousIndex === -1) {
    return nextSteps[0]?.id ?? null
  }
  for (let i = previousIndex + 1; i < previousSteps.length; i += 1) {
    const id = previousSteps[i].id
    if (getTourStepIndex(nextSteps, id) !== -1) {
      return id
    }
  }
  for (let i = previousIndex - 1; i >= 0; i -= 1) {
    const id = previousSteps[i].id
    if (getTourStepIndex(nextSteps, id) !== -1) {
      return id
    }
  }
  return null
}

/** `next` or `previous` between two shown steps; `undefined` on open. */
export function getTourDirection(
  steps: readonly AnyStep[],
  fromId: string | null,
  toId: string | null,
): 'next' | 'previous' | undefined {
  const from = getTourStepIndex(steps, fromId)
  const to = getTourStepIndex(steps, toId)
  if (from === -1 || to === -1 || from === to) {
    return undefined
  }
  return to > from ? 'next' : 'previous'
}

/** A step's own value wins over the Root's (or the part's) value of the same name. */
export function getTourStepValue<T>(stepValue: T | undefined, rootValue: T): T {
  return stepValue === undefined ? rootValue : stepValue
}

export function getTourDuplicateStepIds(steps: readonly AnyStep[]) {
  const seen = new Set<string>()
  const duplicates = new Set<string>()
  for (const step of steps) {
    if (seen.has(step.id)) {
      duplicates.add(step.id)
    }
    seen.add(step.id)
  }
  return Array.from(duplicates)
}

export function getTourDuplicateStepIdWarning(ids: readonly string[]) {
  return (
    `Tour: the \`steps\` list has duplicate step ids (${ids.map((id) => `"${id}"`).join(', ')}). ` +
    'A step is found by its id, so only the first of them can be shown. Give every step a unique `id`.'
  )
}

export type TourMissingTargetAction =
  | { type: 'skip'; index: number }
  | { type: 'center' }
  | { type: 'close' }
  | { type: 'keep' }

/**
 * What a step whose target is still missing at the timeout leads to. `skip` moves on in the
 * direction of travel; past the last step it closes, past the first it keeps the shown step.
 */
export function resolveTourMissingTarget(
  steps: readonly AnyStep[],
  index: number,
  direction: 1 | -1,
  missingTarget: TourMissingTarget,
): TourMissingTargetAction {
  if (missingTarget === 'center') {
    return { type: 'center' }
  }
  if (missingTarget === 'close') {
    return { type: 'close' }
  }
  const next = getAdjacentTourStepIndex(steps, index, direction)
  if (next !== -1) {
    return { type: 'skip', index: next }
  }
  return direction === 1 ? { type: 'close' } : { type: 'keep' }
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface TourLabels {
  /** Previous's text when it has no children. */
  previous: string
  /** Next's text when it has no children. */
  next: string
  /** Next's text on the last step. */
  finish: string
  /** Skip's text. */
  skip: string
  /** Close's text. */
  close: string
  /** Progress's text, with `{current}` (1-based) and `{total}`. */
  progress: string
  /** The Popup's `aria-label` when there is no Title, with `{current}` and `{total}`. */
  step: string
}

export const DEFAULT_TOUR_LABELS: TourLabels = {
  previous: 'Previous',
  next: 'Next',
  finish: 'Done',
  skip: 'Skip tour',
  close: 'Close tour',
  progress: '{current} of {total}',
  step: 'Step {current} of {total}',
}

/** The labels with the application's overrides applied; an `undefined` override is ignored. */
export function getTourLabels(labels: Partial<TourLabels> | undefined): TourLabels {
  const result = { ...DEFAULT_TOUR_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof TourLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

export function getTourProgressText(labels: TourLabels, index: number, count: number) {
  return formatPaginationLabel(labels.progress, { current: index + 1, total: count })
}

export function getTourStepLabel(labels: TourLabels, index: number, count: number) {
  return formatPaginationLabel(labels.step, { current: index + 1, total: count })
}

/** Next's text: `finish` on the last step. */
export function getTourNextText(labels: TourLabels, last: boolean) {
  return last ? labels.finish : labels.next
}

// ---------------------------------------------------------------------------------------------
// Spotlight geometry
// ---------------------------------------------------------------------------------------------

export interface TourRect {
  x: number
  y: number
  width: number
  height: number
}

export interface TourBox {
  left: number
  top: number
  right: number
  bottom: number
}

export interface TourViewport {
  width: number
  height: number
}

export interface TourSpotlightRadii {
  topLeft: number
  topRight: number
  bottomRight: number
  bottomLeft: number
}

/** The cut-out: the hole's rectangle and corner radii, and what is written from them. */
export interface TourHole {
  rect: TourRect
  radii: TourSpotlightRadii
}

const ZERO_RADII: TourSpotlightRadii = { topLeft: 0, topRight: 0, bottomRight: 0, bottomLeft: 0 }

/** A zero-size or `display: none` box: the step is centered and has no cut-out. */
export function isTourBoxEmpty(box: TourBox) {
  return box.right - box.left === 0 && box.bottom - box.top === 0
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

/** The spotlight element's box grown by `padding` on each side, clamped to the viewport. */
export function getSpotlightRect(box: TourBox, padding: number, viewport: TourViewport): TourRect {
  const left = clamp(box.left - padding, 0, viewport.width)
  const top = clamp(box.top - padding, 0, viewport.height)
  const right = clamp(box.right + padding, 0, viewport.width)
  const bottom = clamp(box.bottom + padding, 0, viewport.height)
  return {
    x: left,
    y: top,
    width: Math.max(0, right - left),
    height: Math.max(0, bottom - top),
  }
}

/**
 * The hole's corner radii. A number sets the four corners; a corners object sets the corners it
 * names and `0` for the others; `'auto'` takes each corner of the element (`auto`, already in px)
 * plus `padding`. Each corner is clamped to half of the hole's smaller side.
 */
export function resolveSpotlightRadii(
  radius: TourSpotlightRadius,
  rect: TourRect,
  padding: number,
  auto: TourSpotlightRadii = ZERO_RADII,
): TourSpotlightRadii {
  let radii: TourSpotlightRadii
  if (typeof radius === 'number') {
    radii = { topLeft: radius, topRight: radius, bottomRight: radius, bottomLeft: radius }
  } else if (radius === 'auto') {
    radii = {
      topLeft: auto.topLeft + padding,
      topRight: auto.topRight + padding,
      bottomRight: auto.bottomRight + padding,
      bottomLeft: auto.bottomLeft + padding,
    }
  } else {
    radii = {
      topLeft: radius.topLeft ?? 0,
      topRight: radius.topRight ?? 0,
      bottomRight: radius.bottomRight ?? 0,
      bottomLeft: radius.bottomLeft ?? 0,
    }
  }
  const max = Math.max(0, Math.min(rect.width, rect.height) / 2)
  return {
    topLeft: clamp(radii.topLeft, 0, max),
    topRight: clamp(radii.topRight, 0, max),
    bottomRight: clamp(radii.bottomRight, 0, max),
    bottomLeft: clamp(radii.bottomLeft, 0, max),
  }
}

function n(value: number) {
  return String(Math.round(value * 1000) / 1000)
}

function getHoleSubpath(hole: TourHole) {
  const { x, y, width, height } = hole.rect
  const { topLeft, topRight, bottomRight, bottomLeft } = hole.radii
  const right = x + width
  const bottom = y + height
  return (
    `M${n(x + topLeft)} ${n(y)}` +
    `H${n(right - topRight)}` +
    `A${n(topRight)} ${n(topRight)} 0 0 1 ${n(right)} ${n(y + topRight)}` +
    `V${n(bottom - bottomRight)}` +
    `A${n(bottomRight)} ${n(bottomRight)} 0 0 1 ${n(right - bottomRight)} ${n(bottom)}` +
    `H${n(x + bottomLeft)}` +
    `A${n(bottomLeft)} ${n(bottomLeft)} 0 0 1 ${n(x)} ${n(bottom - bottomLeft)}` +
    `V${n(y + topLeft)}` +
    `A${n(topLeft)} ${n(topLeft)} 0 0 1 ${n(x + topLeft)} ${n(y)}` +
    'Z'
  )
}

/** The viewport with the hole cut out: an even-odd `path()` for `clip-path`. */
export function getSpotlightPath(hole: TourHole, viewport: TourViewport) {
  return `path(evenodd, "M0 0H${n(viewport.width)}V${n(viewport.height)}H0Z${getHoleSubpath(hole)}")`
}

/** The hole alone, for a blocker that covers only the hole. */
export function getSpotlightHolePath(hole: TourHole) {
  return `path("${getHoleSubpath(hole)}")`
}

/** A four-corner `border-radius` value, `top-left top-right bottom-right bottom-left`. */
export function getSpotlightBorderRadius(radii: TourSpotlightRadii) {
  return `${n(radii.topLeft)}px ${n(radii.topRight)}px ${n(radii.bottomRight)}px ${n(radii.bottomLeft)}px`
}

export const TOUR_SPOTLIGHT_CSS_VARS = {
  x: '--spotlight-x',
  y: '--spotlight-y',
  width: '--spotlight-width',
  height: '--spotlight-height',
  radius: '--spotlight-radius',
} as const

export function getSpotlightCssVars(hole: TourHole): Record<string, string> {
  const { x, y, width, height } = hole.rect
  return {
    [TOUR_SPOTLIGHT_CSS_VARS.x]: `${n(x)}px`,
    [TOUR_SPOTLIGHT_CSS_VARS.y]: `${n(y)}px`,
    [TOUR_SPOTLIGHT_CSS_VARS.width]: `${n(width)}px`,
    [TOUR_SPOTLIGHT_CSS_VARS.height]: `${n(height)}px`,
    [TOUR_SPOTLIGHT_CSS_VARS.radius]: getSpotlightBorderRadius(hole.radii),
  }
}

export function isSameTourHole(a: TourHole | null, b: TourHole | null) {
  if (a === b) {
    return true
  }
  if (!a || !b) {
    return false
  }
  return (
    a.rect.x === b.rect.x &&
    a.rect.y === b.rect.y &&
    a.rect.width === b.rect.width &&
    a.rect.height === b.rect.height &&
    a.radii.topLeft === b.radii.topLeft &&
    a.radii.topRight === b.radii.topRight &&
    a.radii.bottomRight === b.radii.bottomRight &&
    a.radii.bottomLeft === b.radii.bottomLeft
  )
}

// ---------------------------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------------------------

/** Roles of a composite widget that takes the arrow keys itself. */
export const TOUR_COMPOSITE_ROLES: readonly string[] = [
  'combobox',
  'grid',
  'listbox',
  'menu',
  'menubar',
  'radiogroup',
  'slider',
  'spinbutton',
  'tablist',
  'textbox',
  'tree',
  'treegrid',
]

export interface TourKeyContext {
  editable: boolean
  composite: boolean
  defaultPrevented: boolean
  composing: boolean
}

/** `ArrowRight` is next and `ArrowLeft` previous, swapped in `rtl`. */
export function getTourKeyAction(
  key: string,
  direction: 'ltr' | 'rtl',
  context: TourKeyContext,
): 'next' | 'previous' | null {
  if (context.editable || context.composite || context.defaultPrevented || context.composing) {
    return null
  }
  if (key === 'ArrowRight') {
    return direction === 'rtl' ? 'previous' : 'next'
  }
  if (key === 'ArrowLeft') {
    return direction === 'rtl' ? 'next' : 'previous'
  }
  return null
}

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

export function getTourBackdropProps(hole: TourHole | null, viewport: TourViewport): Props {
  return {
    role: 'presentation',
    'aria-hidden': true,
    style: {
      position: 'fixed',
      inset: 0,
      userSelect: 'none',
      WebkitUserSelect: 'none',
      clipPath: hole ? getSpotlightPath(hole, viewport) : undefined,
      ...(hole ? getSpotlightCssVars(hole) : null),
    },
  }
}

export function getTourSpotlightProps(hole: TourHole): Props {
  const { x, y, width, height } = hole.rect
  return {
    'aria-hidden': true,
    style: {
      position: 'fixed',
      left: `${n(x)}px`,
      top: `${n(y)}px`,
      width: `${n(width)}px`,
      height: `${n(height)}px`,
      borderRadius: getSpotlightBorderRadius(hole.radii),
      pointerEvents: 'none',
      ...getSpotlightCssVars(hole),
    },
  }
}

/** A centered step's Positioner: fixed in the middle of the viewport. */
export const TOUR_CENTERED_POSITIONER_STYLE = {
  position: 'fixed',
  inset: 0,
  margin: 'auto',
  width: 'max-content',
  height: 'max-content',
} as const

export interface TourBlockerOptions {
  modal: boolean | 'trap-focus'
  disableTargetInteraction: boolean
  hole: TourHole | null
  viewport: TourViewport
}

/**
 * The internal pointer blocker. `modal={true}` covers the viewport except the hole;
 * `disableTargetInteraction` closes the hole, and with `modal` not `true` the blocker covers only
 * the hole's rectangle.
 */
export function getTourBlocker(options: TourBlockerOptions): {
  render: boolean
  clipPath: string | undefined
} {
  const { modal, disableTargetInteraction, hole } = options
  if (modal === true) {
    if (disableTargetInteraction || !hole) {
      return { render: true, clipPath: undefined }
    }
    return { render: true, clipPath: getSpotlightPath(hole, options.viewport) }
  }
  if (disableTargetInteraction && hole) {
    return { render: true, clipPath: getSpotlightHolePath(hole) }
  }
  return { render: false, clipPath: undefined }
}

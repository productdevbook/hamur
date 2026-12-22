import { REASONS, createChangeEventDetails } from './events'
import type { ChangeEventDetails } from './events'
import { getDecimalPrecision } from './slider'
import { formatNumber } from './range'

/**
 * The pure decisions of Splitter, a component upstream does not have: sizes are percentages of the
 * space the panels share (the Root's size on its axis minus the separators'), keyed by each
 * Panel's `value`. Size props take a number (percent) or a string with a unit, converted with
 * measurements dom passes in as numbers. Layouts are arrays of sizes in the panels' DOM order;
 * `getSplitterValue` and `getSplitterSizes` convert them to and from the keyed value.
 */

export type SplitterOrientation = 'horizontal' | 'vertical'
export type SplitterSize = number | string
export type SplitterUnit = '%' | 'px' | 'rem' | 'em' | 'vw' | 'vh'
export type SplitterValue = Record<string, number>
export type SplitterResizeBehavior = 'preserve-relative-size' | 'preserve-pixel-size'
export type SplitterPrimaryPanel = 'before' | 'after'

export type SplitterChangeReason =
  | typeof REASONS.keyboard
  | typeof REASONS.drag
  | typeof REASONS.pointer
  | typeof REASONS.imperativeAction
  | typeof REASONS.missing
  | typeof REASONS.initial
  | typeof REASONS.containerResize

export interface SplitterChangeSizes {
  /**
   * A panel's size in px in the layout of this change. `null` for a panel the Root does not have,
   * and before the space the panels share has been measured.
   */
  getSizeInPixels(panel: string): number | null
}

export type SplitterChangeEventDetails = ChangeEventDetails<SplitterChangeReason> &
  SplitterChangeSizes

export function createSplitterChangeDetails(
  reason: SplitterChangeReason,
  event?: Event | undefined,
  trigger?: Element | undefined,
  getSizeInPixels: SplitterChangeSizes['getSizeInPixels'] = () => null,
): SplitterChangeEventDetails {
  return createChangeEventDetails(reason, event, trigger, {
    getSizeInPixels,
  }) as SplitterChangeEventDetails
}

const EPSILON = 1e-6
const PRECISION = 1e9

function round(size: number) {
  return Math.round(size * PRECISION) / PRECISION
}

function sum(sizes: readonly number[]) {
  return sizes.reduce((total, size) => total + size, 0)
}

// ---------------------------------------------------------------------------------------------
// Units
// ---------------------------------------------------------------------------------------------

/** The measurements units are converted with, in px. */
export interface SplitterMetrics {
  /** The space the panels share on the axis: the Root's size minus the separators'. */
  size: number
  /** The `font-size` of the document element, for `rem`. */
  rootFontSize: number
  /** The `font-size` of the Root, for `em`. */
  fontSize: number
  viewportWidth: number
  viewportHeight: number
}

const SIZE_PATTERN = /^(-?\d*\.?\d+)(%|px|em|rem|vw|vh)?$/

/** A size prop as a number and its unit; a number is percent. `null` for a malformed size. */
export function parseSplitterSize(
  size: SplitterSize | undefined | null,
): { value: number; unit: SplitterUnit } | null {
  if (typeof size === 'number') {
    return Number.isFinite(size) ? { value: size, unit: '%' } : null
  }
  if (typeof size !== 'string') {
    return null
  }
  const match = SIZE_PATTERN.exec(size.trim())
  if (!match) {
    return null
  }
  return { value: Number(match[1]), unit: (match[2] as SplitterUnit | undefined) ?? '%' }
}

/** Whether a size is in a unit other than percent, which needs a measurement to resolve. */
export function isSplitterSizeAbsolute(size: SplitterSize | undefined | null) {
  const parsed = parseSplitterSize(size)
  return parsed != null && parsed.unit !== '%'
}

/**
 * A size in percent of the shared space. `null` for a malformed size, and for a unit other than
 * percent without metrics (the server, a hidden container).
 */
export function resolveSplitterSize(
  size: SplitterSize | undefined | null,
  metrics: SplitterMetrics | null,
): number | null {
  const parsed = parseSplitterSize(size)
  if (!parsed) {
    return null
  }
  if (parsed.unit === '%') {
    return parsed.value
  }
  if (!metrics || !(metrics.size > 0)) {
    return null
  }
  let px = parsed.value
  if (parsed.unit === 'rem') {
    px *= metrics.rootFontSize
  } else if (parsed.unit === 'em') {
    px *= metrics.fontSize
  } else if (parsed.unit === 'vw') {
    px *= metrics.viewportWidth / 100
  } else if (parsed.unit === 'vh') {
    px *= metrics.viewportHeight / 100
  }
  return (px / metrics.size) * 100
}

/**
 * The CSS length of a size in a unit other than percent, for the Panel's inline `min-*`, `max-*`
 * and pending `flex-basis`. Percent sizes are left to the layout: CSS percent is of the Root's
 * box, separators included, not of the shared space, so `min-width: 20%` would hold a panel above
 * the 20% the layout gives it.
 */
export function getSplitterSizeCss(size: SplitterSize | undefined | null) {
  const parsed = parseSplitterSize(size)
  if (!parsed || parsed.unit === '%') {
    return undefined
  }
  return `${parsed.value}${parsed.unit}`
}

// ---------------------------------------------------------------------------------------------
// Constraints
// ---------------------------------------------------------------------------------------------

export interface SplitterPanelInput {
  /** The Panel's `value`: its key in the Root's value. */
  key: string
  defaultSize?: SplitterSize | undefined
  minSize?: SplitterSize | undefined
  maxSize?: SplitterSize | undefined
  collapsible?: boolean | undefined
  collapsedSize?: SplitterSize | undefined
  collapseThreshold?: SplitterSize | undefined
  resizeBehavior?: SplitterResizeBehavior | undefined
  disabled?: boolean | undefined
}

/** A panel's constraints in percent of the shared space at the metrics they were resolved with. */
export interface SplitterPanelConstraints {
  key: string
  minSize: number
  maxSize: number
  collapsible: boolean
  collapsedSize: number
  /** The distance above `collapsedSize` within which a shrinking panel collapses. */
  collapseThreshold: number
  resizeBehavior: SplitterResizeBehavior
  disabled: boolean
}

function clampPercent(size: number) {
  return Math.min(Math.max(size, 0), 100)
}

/**
 * Resolves a panel's size props to percent. Without metrics only percent props apply: the others
 * fall back to their defaults (`0`, `100`), so nothing is NaN. `maxSize` is at least `minSize`,
 * `collapsedSize` at most `minSize`.
 */
export function resolveSplitterPanelConstraints(
  panel: SplitterPanelInput,
  metrics: SplitterMetrics | null,
): SplitterPanelConstraints {
  const minSize = clampPercent(resolveSplitterSize(panel.minSize, metrics) ?? 0)
  const maxSize = Math.max(
    clampPercent(resolveSplitterSize(panel.maxSize, metrics) ?? 100),
    minSize,
  )
  const collapsedSize = Math.min(
    clampPercent(resolveSplitterSize(panel.collapsedSize, metrics) ?? 0),
    minSize,
  )
  const threshold = resolveSplitterSize(panel.collapseThreshold, metrics)
  return {
    key: panel.key,
    minSize,
    maxSize,
    collapsible: panel.collapsible ?? false,
    collapsedSize,
    collapseThreshold:
      threshold == null
        ? (minSize - collapsedSize) / 2
        : Math.min(Math.max(threshold, 0), minSize - collapsedSize),
    resizeBehavior: panel.resizeBehavior ?? 'preserve-relative-size',
    disabled: panel.disabled ?? false,
  }
}

/** Whether a collapsible panel is at its `collapsedSize`. */
export function isSplitterPanelCollapsed(size: number, constraints: SplitterPanelConstraints) {
  return constraints.collapsible && size <= constraints.collapsedSize + EPSILON
}

function canExpand(size: number, constraints: SplitterPanelConstraints) {
  return (
    isSplitterPanelCollapsed(size, constraints) &&
    constraints.collapsedSize < constraints.minSize - EPSILON
  )
}

/** One size within a panel's constraints: collapsed below the threshold, else clamped. */
export function validateSplitterPanelSize(size: number, constraints: SplitterPanelConstraints) {
  const { minSize, maxSize, collapsible, collapsedSize, collapseThreshold } = constraints
  if (collapsible && size < minSize - EPSILON) {
    return size <= collapsedSize + collapseThreshold + EPSILON ? collapsedSize : minSize
  }
  return Math.min(Math.max(size, minSize), maxSize)
}

// ---------------------------------------------------------------------------------------------
// Layouts
// ---------------------------------------------------------------------------------------------

/** The sizes of `keys` in a value, `null` for a missing key. */
export function getSplitterSizes(keys: readonly string[], value: SplitterValue | undefined) {
  return keys.map((key) => {
    const size = value?.[key]
    return typeof size === 'number' && Number.isFinite(size) ? size : null
  })
}

/** A value from sizes in the order of `keys`, after the keys of `extra` that are not in `keys`. */
export function getSplitterValue(
  keys: readonly string[],
  sizes: readonly number[],
  extra?: SplitterValue | undefined,
): SplitterValue {
  const value: SplitterValue = {}
  if (extra) {
    for (const key of Object.keys(extra)) {
      if (!keys.includes(key)) {
        value[key] = extra[key]
      }
    }
  }
  keys.forEach((key, index) => {
    value[key] = sizes[index]
  })
  return value
}

/** Whether two values have the same keys and sizes within a millionth of a percent. */
export function areSplitterValuesEqual(
  a: SplitterValue | null | undefined,
  b: SplitterValue | null | undefined,
) {
  if (a === b) {
    return true
  }
  if (!a || !b) {
    return false
  }
  const keys = Object.keys(a)
  if (keys.length !== Object.keys(b).length) {
    return false
  }
  return keys.every((key) => key in b && Math.abs(a[key] - b[key]) <= EPSILON)
}

/**
 * Validates a layout: sizes that do not sum to 100 are scaled to it (an even share when they sum
 * to 0), each size is set within its panel's constraints, and the difference is spread over the
 * panels in order, each within its constraints (enabled, expanded panels first). What no panel can
 * take goes to the last one, so the sum is always 100.
 */
export function validateSplitterLayout(
  sizes: readonly number[],
  constraints: readonly SplitterPanelConstraints[],
): number[] {
  const count = Math.min(sizes.length, constraints.length)
  if (count === 0) {
    return []
  }
  let next = sizes.slice(0, count).map((size) => (Number.isFinite(size) ? Math.max(size, 0) : 0))
  const total = sum(next)
  if (total <= EPSILON) {
    next = next.map(() => 100 / count)
  } else if (Math.abs(total - 100) > EPSILON) {
    next = next.map((size) => (size / total) * 100)
  }
  next = next.map((size, index) => validateSplitterPanelSize(size, constraints[index]))

  let remaining = 100 - sum(next)
  const spread = (eligible: (index: number) => boolean) => {
    for (let index = 0; index < count && Math.abs(remaining) > EPSILON; index += 1) {
      if (!eligible(index)) {
        continue
      }
      const { minSize, maxSize } = constraints[index]
      const size = next[index]
      const target = Math.min(Math.max(size + remaining, minSize), maxSize)
      remaining -= target - size
      next[index] = target
    }
  }
  spread(
    (index) =>
      !constraints[index].disabled && !isSplitterPanelCollapsed(next[index], constraints[index]),
  )
  spread((index) => !isSplitterPanelCollapsed(next[index], constraints[index]))
  if (Math.abs(remaining) > EPSILON) {
    next[count - 1] = Math.max(next[count - 1] + remaining, 0)
  }
  return next.map(round)
}

/**
 * Moves separator `index` (between panels `index` and `index + 1`) by `delta` percent: positive
 * grows the panel before it. The shrinking side gives space nearest first, each panel down to its
 * `minSize`, or to its `collapsedSize` when the move reaches its collapse threshold, then the next
 * panel in that direction; the growing side takes it nearest first up to `maxSize`, and a collapsed
 * nearest panel expands only once the move reaches its threshold, to at least its `minSize`.
 * Disabled panels neither give nor take. The result is the largest move the constraints allow;
 * one that cannot happen returns the sizes unchanged.
 */
export function moveSplitterSeparator(
  sizes: readonly number[],
  constraints: readonly SplitterPanelConstraints[],
  index: number,
  delta: number,
): number[] {
  const count = Math.min(sizes.length, constraints.length)
  const unchanged = sizes.slice(0, count)
  if (!(Math.abs(delta) > EPSILON) || index < 0 || index >= count - 1) {
    return unchanged
  }
  const before: number[] = []
  for (let i = index; i >= 0; i -= 1) {
    if (!constraints[i].disabled) {
      before.push(i)
    }
  }
  const after: number[] = []
  for (let i = index + 1; i < count; i += 1) {
    if (!constraints[i].disabled) {
      after.push(i)
    }
  }
  const growing = delta > 0 ? before : after
  const shrinking = delta > 0 ? after : before
  if (growing.length === 0 || shrinking.length === 0) {
    return unchanged
  }

  const next = unchanged.slice()
  let amount = Math.abs(delta)
  const nearest = growing[0]
  const nearestConstraints = constraints[nearest]
  const expanding = canExpand(next[nearest], nearestConstraints)
  if (expanding) {
    const reach = nearestConstraints.collapsedSize + nearestConstraints.collapseThreshold
    if (next[nearest] + amount < reach - EPSILON) {
      return unchanged
    }
    amount = Math.max(amount, nearestConstraints.minSize - next[nearest])
  }

  const growsAt = (i: number) => i === nearest || !isSplitterPanelCollapsed(next[i], constraints[i])
  const growCapacity = sum(
    growing.filter(growsAt).map((i) => Math.max(constraints[i].maxSize - next[i], 0)),
  )
  const shrinkCapacity = sum(
    shrinking.map((i) => {
      const { collapsible, collapsedSize, minSize } = constraints[i]
      return Math.max(next[i] - (collapsible ? collapsedSize : Math.min(minSize, next[i])), 0)
    }),
  )
  amount = Math.min(amount, growCapacity, shrinkCapacity)
  if (expanding && amount < nearestConstraints.minSize - next[nearest] - EPSILON) {
    return unchanged
  }

  let taken = 0
  for (const i of shrinking) {
    const remaining = amount - taken
    if (remaining <= EPSILON) {
      break
    }
    const { minSize, collapsible, collapsedSize, collapseThreshold } = constraints[i]
    const size = next[i]
    const target = size - remaining
    let resized: number
    if (target >= minSize - EPSILON) {
      resized = target
    } else if (collapsible && !isSplitterPanelCollapsed(size, constraints[i])) {
      const collapses =
        target <= collapsedSize + collapseThreshold + EPSILON &&
        size - collapsedSize <= growCapacity - taken + EPSILON
      resized = collapses ? collapsedSize : Math.min(size, minSize)
    } else {
      resized = Math.min(size, Math.max(target, minSize))
    }
    taken += size - resized
    next[i] = resized
  }
  if (taken <= EPSILON) {
    return unchanged
  }

  let remaining = taken
  for (const i of growing) {
    if (remaining <= EPSILON) {
      break
    }
    if (!growsAt(i)) {
      continue
    }
    const { minSize, maxSize } = constraints[i]
    const size = next[i]
    const resized =
      i === nearest && expanding
        ? Math.min(Math.max(size + remaining, minSize), maxSize)
        : Math.min(size + remaining, maxSize)
    remaining -= resized - size
    next[i] = resized
  }
  if (Math.abs(remaining) > EPSILON) {
    return unchanged
  }
  return next.map(round)
}

/** The panel separator `index` reports and resizes: the one before it, or after it. */
export function getSplitterPrimaryPanelIndex(index: number, primaryPanel: SplitterPrimaryPanel) {
  return primaryPanel === 'after' ? index + 1 : index
}

/**
 * Resizes panel `panelIndex` toward `size` (percent) by moving separator `separatorIndex`, which
 * must border it; by default the separator after it, or before it for the last panel.
 */
export function resizeSplitterPanel(
  sizes: readonly number[],
  constraints: readonly SplitterPanelConstraints[],
  panelIndex: number,
  size: number,
  separatorIndex?: number,
): number[] {
  const count = Math.min(sizes.length, constraints.length)
  if (panelIndex < 0 || panelIndex >= count || !Number.isFinite(size)) {
    return sizes.slice(0, count)
  }
  const separator = separatorIndex ?? (panelIndex < count - 1 ? panelIndex : panelIndex - 1)
  const delta = size - sizes[panelIndex]
  return moveSplitterSeparator(
    sizes,
    constraints,
    separator,
    separator === panelIndex ? delta : -delta,
  )
}

/** What a separator reports: its primary panel's size and the range moving it can reach. */
export interface SplitterSeparatorValues {
  /** The index of the primary panel. */
  panel: number
  /** The primary panel's size. */
  size: number
  min: number
  max: number
  atMin: boolean
  atMax: boolean
}

/**
 * The primary panel's size and its reachable range, from moving the separator to each extreme on
 * a copy of the layout, so the three always agree.
 */
export function getSplitterSeparatorValues(options: {
  sizes: readonly number[]
  constraints: readonly SplitterPanelConstraints[]
  index: number
  primaryPanel: SplitterPrimaryPanel
}): SplitterSeparatorValues {
  const { sizes, constraints, index } = options
  const panel = getSplitterPrimaryPanelIndex(index, options.primaryPanel)
  const size = sizes[panel] ?? 0
  const toEnd = moveSplitterSeparator(sizes, constraints, index, 100)[panel] ?? size
  const toStart = moveSplitterSeparator(sizes, constraints, index, -100)[panel] ?? size
  const min = Math.min(size, toEnd, toStart)
  const max = Math.max(size, toEnd, toStart)
  return {
    panel,
    size,
    min,
    max,
    atMin: size <= min + EPSILON,
    atMax: size >= max - EPSILON,
  }
}

/**
 * A size rounded as `aria-valuenow`, `-valuemin` and `-valuemax`: to the decimals of a percent
 * `step`, and to a whole percent for a `step` with another unit, which the server cannot resolve.
 */
export function roundSplitterSize(size: number, step: SplitterSize) {
  const parsed = parseSplitterSize(step)
  const decimals = parsed?.unit === '%' && parsed.value > 0 ? getDecimalPrecision(parsed.value) : 0
  return Number(size.toFixed(decimals))
}

/** `aria-valuetext`'s default: the size as a percent with no fraction digits. */
export function formatSplitterValueText(size: number, locale?: Intl.LocalesArgument) {
  return formatNumber(size / 100, locale, { style: 'percent', maximumFractionDigits: 0 })
}

// ---------------------------------------------------------------------------------------------
// Collapse
// ---------------------------------------------------------------------------------------------

/**
 * The size a collapsed panel expands to: the size it had before collapsing, else its
 * `defaultSize`, else its `minSize`.
 */
export function getSplitterExpandSize(options: {
  constraints: SplitterPanelConstraints
  /** The size before collapsing, when known. */
  previousSize?: number | undefined
  /** The panel's `defaultSize` in percent, when it resolves. */
  defaultSize?: number | null | undefined
}) {
  const { constraints, previousSize, defaultSize } = options
  const candidates = [previousSize, defaultSize]
  for (const candidate of candidates) {
    if (candidate != null && candidate > constraints.collapsedSize + EPSILON) {
      return Math.min(Math.max(candidate, constraints.minSize), constraints.maxSize)
    }
  }
  return constraints.minSize
}

/**
 * Collapses panel `panelIndex` when it is collapsible and expanded, or expands it to `expandSize`
 * when collapsed, moving `separatorIndex` (by default the one after it, or before the last).
 * `null` when the panel is not collapsible.
 */
export function toggleSplitterPanel(options: {
  sizes: readonly number[]
  constraints: readonly SplitterPanelConstraints[]
  panelIndex: number
  expandSize: number
  separatorIndex?: number | undefined
}): number[] | null {
  const { sizes, constraints, panelIndex, separatorIndex } = options
  const panel = constraints[panelIndex]
  if (!panel?.collapsible) {
    return null
  }
  const target = isSplitterPanelCollapsed(sizes[panelIndex], panel)
    ? options.expandSize
    : panel.collapsedSize
  return resizeSplitterPanel(sizes, constraints, panelIndex, target, separatorIndex)
}

/**
 * The sizes before collapsing, by key, after a change from `previous` to `next`: a panel that
 * collapsed keeps its size from `previous`.
 */
export function rememberSplitterExpandSizes(options: {
  keys: readonly string[]
  constraints: readonly SplitterPanelConstraints[]
  previous: readonly number[]
  next: readonly number[]
  memory: SplitterValue
}): SplitterValue {
  const { keys, constraints, previous, next } = options
  let memory = options.memory
  keys.forEach((key, index) => {
    const panel = constraints[index]
    if (
      panel &&
      previous[index] != null &&
      !isSplitterPanelCollapsed(previous[index], panel) &&
      isSplitterPanelCollapsed(next[index], panel)
    ) {
      memory = { ...memory, [key]: previous[index] }
    }
  })
  return memory
}

// ---------------------------------------------------------------------------------------------
// Keyboard
// ---------------------------------------------------------------------------------------------

/**
 * The layout a key on separator `index` asks for, `null` for a key it does not handle. Arrows on
 * the axis move the line in their physical direction by `step` (`largeStep` with Shift); Page Up
 * and Page Down grow and shrink the primary panel by `largeStep`; Home and End take it to its
 * reachable bounds; Enter collapses it, or expands it to `expandSize` when collapsed, and is not
 * handled for a panel that is not collapsible.
 */
export function getSplitterKeyDownLayout(options: {
  key: string
  shiftKey: boolean
  orientation: SplitterOrientation
  rtl: boolean
  step: number
  largeStep: number
  primaryPanel: SplitterPrimaryPanel
  sizes: readonly number[]
  constraints: readonly SplitterPanelConstraints[]
  index: number
  expandSize: number
}): number[] | null {
  const { key, orientation, sizes, constraints, index, primaryPanel } = options
  const vertical = orientation === 'vertical'
  const panel = getSplitterPrimaryPanelIndex(index, primaryPanel)
  const grow = primaryPanel === 'after' ? -1 : 1
  const amount = options.shiftKey ? options.largeStep : options.step
  const forward = vertical || !options.rtl ? 1 : -1
  switch (key) {
    case 'ArrowLeft':
    case 'ArrowRight':
      if (vertical) {
        return null
      }
      return moveSplitterSeparator(
        sizes,
        constraints,
        index,
        (key === 'ArrowRight' ? amount : -amount) * forward,
      )
    case 'ArrowUp':
    case 'ArrowDown':
      if (!vertical) {
        return null
      }
      return moveSplitterSeparator(
        sizes,
        constraints,
        index,
        key === 'ArrowDown' ? amount : -amount,
      )
    case 'PageUp':
    case 'PageDown':
      return moveSplitterSeparator(
        sizes,
        constraints,
        index,
        (key === 'PageUp' ? options.largeStep : -options.largeStep) * grow,
      )
    case 'Home':
    case 'End': {
      const values = getSplitterSeparatorValues({ sizes, constraints, index, primaryPanel })
      const target = key === 'Home' ? values.min : values.max
      return resizeSplitterPanel(sizes, constraints, panel, target, index)
    }
    case 'Enter':
      return toggleSplitterPanel({
        sizes,
        constraints,
        panelIndex: panel,
        expandSize: options.expandSize,
        separatorIndex: index,
      })
    default:
      return null
  }
}

/**
 * The layout of a drag: the layout at the press moved by the pointer's offset since the press
 * (px along the axis, against it for a horizontal Root in RTL) in percent of the shared space.
 */
export function getSplitterDragLayout(options: {
  sizes: readonly number[]
  constraints: readonly SplitterPanelConstraints[]
  index: number
  offset: number
  size: number
  orientation: SplitterOrientation
  rtl: boolean
}): number[] {
  const { sizes, constraints, index, size } = options
  if (!(size > 0)) {
    return sizes.slice()
  }
  const reversed = options.orientation === 'horizontal' && options.rtl
  const delta = ((reversed ? -options.offset : options.offset) / size) * 100
  return moveSplitterSeparator(sizes, constraints, index, delta)
}

// ---------------------------------------------------------------------------------------------
// Initial layout, panel set changes and container resizes
// ---------------------------------------------------------------------------------------------

/**
 * The keys of panels whose size is a `defaultSize` in a unit other than percent that has no
 * metrics to resolve with: they render `flex: 0 0 <length>` until the first measurement.
 */
export function getSplitterPendingKeys(options: {
  panels: readonly SplitterPanelInput[]
  value?: SplitterValue | undefined
  defaultValue?: SplitterValue | undefined
}) {
  return options.panels
    .filter(
      (panel) =>
        options.value?.[panel.key] == null &&
        options.defaultValue?.[panel.key] == null &&
        isSplitterSizeAbsolute(panel.defaultSize),
    )
    .map((panel) => panel.key)
}

/**
 * The first layout: each panel's entry in `value`, else in `defaultValue`, else its `defaultSize`,
 * else an even share of what is left; then validated.
 */
export function getSplitterInitialLayout(options: {
  panels: readonly SplitterPanelInput[]
  constraints: readonly SplitterPanelConstraints[]
  value?: SplitterValue | undefined
  defaultValue?: SplitterValue | undefined
  metrics: SplitterMetrics | null
}): number[] {
  const { panels, value, defaultValue, metrics } = options
  const known = panels.map(
    (panel) =>
      value?.[panel.key] ??
      defaultValue?.[panel.key] ??
      resolveSplitterSize(panel.defaultSize, metrics),
  )
  const unknown = known.filter((size) => size == null).length
  const left = Math.max(100 - sum(known.map((size) => size ?? 0)), 0)
  const sizes = known.map((size) => size ?? left / unknown)
  return validateSplitterLayout(sizes, options.constraints)
}

/**
 * Resolves the pending panels at the first measurement: each takes its `defaultSize`, and the
 * others keep their proportions in what is left, as the browser laid them out.
 */
export function resolveSplitterPendingLayout(options: {
  panels: readonly SplitterPanelInput[]
  constraints: readonly SplitterPanelConstraints[]
  sizes: readonly number[]
  pendingKeys: readonly string[]
  metrics: SplitterMetrics
}): number[] {
  const { panels, sizes, pendingKeys, metrics } = options
  const resolved = panels.map((panel) =>
    pendingKeys.includes(panel.key) ? resolveSplitterSize(panel.defaultSize, metrics) : null,
  )
  const fixed = sum(resolved.map((size) => size ?? 0))
  const rest = sum(sizes.filter((_, index) => resolved[index] == null))
  const free = resolved.filter((size) => size == null).length
  const next = sizes.map((size, index) => {
    const own = resolved[index]
    if (own != null) {
      return own
    }
    const share = Math.max(100 - fixed, 0)
    return rest > EPSILON ? (size / rest) * share : share / free
  })
  return validateSplitterLayout(next, options.constraints)
}

/**
 * The layout after the panel set changed from `previousKeys` to `panels`. A panel that left gives
 * its size to the panel before it, or after it for the first, and its size is remembered by key
 * (reason `missing`). A panel that arrived takes its size from `value`, else the remembered size,
 * else `defaultValue`, else its `defaultSize`, else an even share, and the others keep their
 * proportions in what is left (reason `initial`). With no previous keys, the initial layout.
 * Keys of `value` that were never rendered are kept as they are.
 */
export function reconcileSplitterLayout(options: {
  previousKeys: readonly string[]
  panels: readonly SplitterPanelInput[]
  constraints: readonly SplitterPanelConstraints[]
  value: SplitterValue | undefined
  defaultValue?: SplitterValue | undefined
  remembered: SplitterValue
  metrics: SplitterMetrics | null
}): {
  value: SplitterValue
  sizes: number[]
  remembered: SplitterValue
  reason: typeof REASONS.initial | typeof REASONS.missing | null
} {
  const { previousKeys, panels, constraints, value, defaultValue, metrics } = options
  const keys = panels.map((panel) => panel.key)
  const extra: SplitterValue = {}
  for (const key of Object.keys(value ?? {})) {
    if (!previousKeys.includes(key) && !keys.includes(key)) {
      extra[key] = value![key]
    }
  }

  if (previousKeys.length === 0) {
    const sizes = getSplitterInitialLayout({ panels, constraints, value, defaultValue, metrics })
    return {
      value: getSplitterValue(keys, sizes, extra),
      sizes,
      remembered: options.remembered,
      reason: keys.length > 0 ? REASONS.initial : null,
    }
  }

  const remembered = { ...options.remembered }
  const kept = previousKeys.filter((key) => keys.includes(key))
  const keptSizes = new Map(kept.map((key) => [key, value?.[key] ?? 0]))
  const removed = previousKeys.filter((key) => !keys.includes(key))
  for (const key of removed) {
    const size = value?.[key] ?? 0
    remembered[key] = size
    const at = previousKeys.indexOf(key)
    let neighbour: string | undefined
    for (let i = at - 1; i >= 0 && neighbour == null; i -= 1) {
      neighbour = keptSizes.has(previousKeys[i]) ? previousKeys[i] : undefined
    }
    neighbour ??= previousKeys.slice(at + 1).find((other) => keptSizes.has(other))
    if (neighbour != null) {
      keptSizes.set(neighbour, keptSizes.get(neighbour)! + size)
    }
  }

  const added = keys.filter((key) => !keptSizes.has(key))
  const addedSizes = new Map<string, number>()
  for (const key of added) {
    const panel = panels[keys.indexOf(key)]
    const size =
      value?.[key] ??
      remembered[key] ??
      defaultValue?.[key] ??
      resolveSplitterSize(panel.defaultSize, metrics) ??
      100 / keys.length
    addedSizes.set(key, Math.max(size, 0))
    delete remembered[key]
  }
  const addedTotal = sum([...addedSizes.values()])
  const keptTotal = sum([...keptSizes.values()])
  const share = Math.max(100 - addedTotal, 0)
  const sizes = keys.map((key) => {
    if (addedSizes.has(key)) {
      return addedSizes.get(key)!
    }
    const size = keptSizes.get(key)!
    return keptTotal > EPSILON ? (size / keptTotal) * share : share / kept.length
  })
  const validated = validateSplitterLayout(sizes, constraints)
  let reason: typeof REASONS.initial | typeof REASONS.missing | null = null
  if (added.length > 0) {
    reason = REASONS.initial
  } else if (removed.length > 0) {
    reason = REASONS.missing
  }
  return { value: getSplitterValue(keys, validated, extra), sizes: validated, remembered, reason }
}

/**
 * The layout to render at the current shared size from the layout last requested (by the user or
 * the app) at `requestedSize`: `preserve-pixel-size` panels keep their px size and the others
 * share the rest in their proportions; then validated against constraints resolved at the current
 * size. At `requestedSize`, or without either size, it is the requested layout validated.
 */
export function getSplitterLayoutAtSize(options: {
  sizes: readonly number[]
  constraints: readonly SplitterPanelConstraints[]
  requestedSize: number | null
  size: number | null
}): number[] {
  const { sizes, constraints, requestedSize, size } = options
  if (!requestedSize || !size || Math.abs(requestedSize - size) < EPSILON) {
    return validateSplitterLayout(sizes, constraints)
  }
  const pixel = constraints.map(
    (panel, index) =>
      panel.resizeBehavior === 'preserve-pixel-size' &&
      !isSplitterPanelCollapsed(sizes[index], panel),
  )
  if (!pixel.some(Boolean)) {
    return validateSplitterLayout(sizes, constraints)
  }
  const scaled = sizes.map((value, index) =>
    pixel[index] ? (value * requestedSize) / size : value,
  )
  const fixed = sum(scaled.filter((_, index) => pixel[index]))
  const rest = sum(sizes.filter((_, index) => !pixel[index]))
  const free = pixel.filter((value) => !value).length
  const share = Math.max(100 - fixed, 0)
  const next = scaled.map((value, index) => {
    if (pixel[index]) {
      return value
    }
    return rest > EPSILON ? (value / rest) * share : share / free
  })
  return validateSplitterLayout(next, constraints)
}

// ---------------------------------------------------------------------------------------------
// Inline styles
// ---------------------------------------------------------------------------------------------

/** The line a separator draws: across the layout axis. */
export function getSplitterSeparatorOrientation(orientation: SplitterOrientation) {
  return orientation === 'vertical' ? 'horizontal' : 'vertical'
}

/** The Root's inline style: a flex container on the axis, no text selection while dragging. */
export function getSplitterRootStyle(options: {
  orientation: SplitterOrientation
  dragging: boolean
}): Record<string, string | undefined> {
  return {
    display: 'flex',
    flexDirection: options.orientation === 'vertical' ? 'column' : 'row',
    userSelect: options.dragging ? 'none' : undefined,
    WebkitUserSelect: options.dragging ? 'none' : undefined,
  }
}

/**
 * A Panel's inline style, the same on the server: `flex: <size> 1 0px` (`flex: 0 0 <length>` while
 * its size is a pending `defaultSize`), and `min-*`/`max-*` from the constraints in units other
 * than percent (`min-*: 0` otherwise); collapsed, the minimum is its `collapsedSize`'s length or 0,
 * so a px `minSize` does not hold it open.
 */
export function getSplitterPanelStyle(options: {
  size: number
  orientation: SplitterOrientation
  panel: SplitterPanelInput
  collapsed: boolean
  pending: boolean
}): Record<string, string | undefined> {
  const { panel, collapsed } = options
  const vertical = options.orientation === 'vertical'
  const pendingBasis = options.pending ? getSplitterSizeCss(panel.defaultSize) : undefined
  const size = Number.isFinite(options.size) ? Math.max(options.size, 0) : 0
  const minimum = collapsed
    ? (getSplitterSizeCss(panel.collapsedSize) ?? '0')
    : (getSplitterSizeCss(panel.minSize) ?? '0')
  return {
    flex: pendingBasis ? `0 0 ${pendingBasis}` : `${size} 1 0px`,
    [vertical ? 'minHeight' : 'minWidth']: minimum,
    [vertical ? 'maxHeight' : 'maxWidth']: collapsed
      ? undefined
      : getSplitterSizeCss(panel.maxSize),
  }
}

import { REASONS } from './events'
import type { ChangeEventDetails } from './events'
import type { Props, StateAttributesMapping } from './props'

export type TabsOrientation = 'horizontal' | 'vertical'

/** A tab's value: anything, or `null` for no active tab. */
export type TabValue = any | null

export type TabActivationDirection = 'left' | 'right' | 'up' | 'down' | 'none'

export interface TabMetadata {
  disabled: boolean
  id: string | undefined
  value: TabValue | undefined
}

/** The state `valueChangeAction` adds (decision 210). */
export interface TabsActionState {
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last run failed, until the next change starts. */
  actionError: unknown
}

export interface TabsState {
  orientation: TabsOrientation
  tabActivationDirection: TabActivationDirection
}

export type TabsAutomaticChangeReason =
  | typeof REASONS.initial
  | typeof REASONS.disabled
  | typeof REASONS.missing

export type TabsChangeEventReason = typeof REASONS.none | TabsAutomaticChangeReason

export type TabsChangeEventDetails = ChangeEventDetails<TabsChangeEventReason> & {
  activationDirection: TabActivationDirection
}

/** `data-activation-direction` of every part. */
export const tabsStateAttributesMapping: StateAttributesMapping<TabsState> = {
  tabActivationDirection: (direction) => ({ 'data-activation-direction': direction }),
}

/** The props of the tab list element. */
export function getTabsListProps(orientation: TabsOrientation): Props {
  return {
    'aria-orientation': orientation === 'vertical' ? 'vertical' : undefined,
    role: 'tablist',
  }
}

export interface TabPropsOptions {
  id: string | undefined
  active: boolean
  /** The id of the panel that belongs to this tab's value, when one is mounted. */
  panelId: string | undefined
}

/** The role and ARIA attributes of a tab. */
export function getTabAriaProps(options: TabPropsOptions): Props {
  return {
    role: 'tab',
    'aria-controls': options.panelId,
    'aria-selected': options.active,
    id: options.id,
  }
}

export interface TabPanelPropsOptions {
  id: string | undefined
  correspondingTabId: string | undefined
  hidden: boolean
  open: boolean
}

/** The role and ARIA attributes of a panel, without its `inert` and `data-index`. */
export function getTabPanelProps(options: TabPanelPropsOptions): Props {
  return {
    'aria-labelledby': options.correspondingTabId,
    hidden: options.hidden,
    id: options.id,
    role: 'tabpanel',
    tabIndex: options.open ? 0 : -1,
  }
}

/** The key of the entry whose tab has `value`, or `null`. */
export function findTabKey<Key>(
  tabMap: ReadonlyMap<Key, { value: TabValue | undefined }>,
  value: TabValue,
): Key | null {
  for (const [key, metadata] of tabMap.entries()) {
    if (value === metadata.value) {
      return key
    }
  }
  return null
}

/** The `id` of the tab that corresponds to a panel's value. */
export function getTabIdByPanelValue(
  tabs: Iterable<{ value: TabValue | undefined; id: string | undefined }>,
  panelValue: TabValue,
) {
  for (const tab of tabs) {
    if (panelValue === tab.value) {
      return tab.id
    }
  }
  return undefined
}

/** The metadata of the selected tab. */
export function findSelectedTab<Tab extends { value: TabValue | undefined }>(
  tabs: Iterable<Tab>,
  value: TabValue,
): Tab | undefined {
  for (const tab of tabs) {
    if (tab.value === value) {
      return tab
    }
  }
  return undefined
}

/** The first enabled tab's value: the fallback when the selection is disabled or missing. */
export function findFirstEnabledTabValue(
  tabs: Iterable<{ value: TabValue | undefined; disabled: boolean }>,
) {
  for (const tab of tabs) {
    if (!tab.disabled) {
      return tab.value
    }
  }
  return undefined
}

export interface TabActivationDirectionOptions {
  oldValue: TabValue
  newValue: TabValue
  orientation: TabsOrientation
  /**
   * The position of the tab with `oldValue` along the orientation's start edge (`left` for
   * horizontal, `top` for vertical), or `undefined` when no such tab is registered.
   */
  oldPosition: number | undefined
  /** Likewise for the tab with `newValue`. */
  newPosition: number | undefined
}

/** The direction the selection moved: from the tabs' positions, else from the values. */
export function getTabActivationDirection(
  options: TabActivationDirectionOptions,
): TabActivationDirection {
  const { oldValue, newValue, orientation, oldPosition, newPosition } = options
  if (oldValue == null || newValue == null) {
    return 'none'
  }

  const backward = orientation === 'horizontal' ? 'left' : 'up'
  const forward = orientation === 'horizontal' ? 'right' : 'down'

  if (oldPosition === undefined || newPosition === undefined) {
    // Fallback for dynamic tabs: when a tab element isn't registered yet (e.g. added and
    // selected in the same update), infer the direction from the values themselves. Works for
    // comparable types (numbers, strings).
    if (
      oldPosition !== newPosition &&
      (typeof oldValue === 'number' || typeof oldValue === 'string') &&
      typeof oldValue === typeof newValue
    ) {
      return newValue > oldValue ? forward : backward
    }
    return 'none'
  }

  if (newPosition < oldPosition) {
    return backward
  }
  if (newPosition > oldPosition) {
    return forward
  }
  return 'none'
}

export interface TabActivationDirectionStateInput {
  /** The value the committed direction was computed for. */
  previousValue: TabValue
  value: TabValue
  committedDirection: TabActivationDirection
  /** Computes the direction from the previous value to the current one. */
  computeDirection(): TabActivationDirection
  /** Whether a tab with this value is registered. */
  hasTab(value: TabValue): boolean
}

export interface TabActivationDirectionState {
  tabActivationDirection: TabActivationDirection
  /** The value to record as previous once the direction is committed. */
  nextPreviousValue: TabValue
  shouldSync: boolean
}

/**
 * The direction to render when the value changes. It is computed during render so children see it
 * on their first render after the selection update; the previous value is recorded after commit.
 */
export function resolveTabActivationDirectionState(
  input: TabActivationDirectionStateInput,
): TabActivationDirectionState {
  const { previousValue, value, committedDirection } = input

  let tabActivationDirection = committedDirection
  let directionComputationIncomplete = false

  if (previousValue !== value) {
    tabActivationDirection = input.computeDirection()

    // When a new tab is added and selected in the same controlled update, the tab may not yet be
    // registered, so the direction came from a value-based fallback. Keep the previous value
    // stale so the direction is computed again from the positions once the tab is registered.
    directionComputationIncomplete = previousValue != null && value != null && !input.hasTab(value)
  }

  const nextPreviousValue = directionComputationIncomplete ? previousValue : value
  return {
    tabActivationDirection,
    nextPreviousValue,
    shouldSync:
      previousValue !== nextPreviousValue || committedDirection !== tabActivationDirection,
  }
}

export interface TabsReconcileInput {
  value: TabValue
  /** How many tabs are registered. */
  tabCount: number
  /** The first registered tab element. */
  firstTab: { readonly isConnected: boolean } | undefined
  /** The registered tab with the current value. */
  selected: { disabled: boolean } | undefined
  /** The first enabled tab's value. */
  firstEnabledValue: TabValue | undefined
}

export interface TabsReconcileHandlers {
  /** Commits an automatic value and resets the activation direction. */
  commit(value: TabValue): void
  /** Reports an automatic change to `onValueChange`; it cannot be canceled. */
  notify(value: TabValue, reason: TabsAutomaticChangeReason): void
}

/**
 * The automatic selection of an uncontrolled `Tabs.Root`: it falls back to the first enabled tab
 * when the selection is disabled or missing, and reports the implicit initial selection. Controlled
 * roots keep the exact value their parent supplies and never call `reconcile`.
 */
export class TabsValueReconciler {
  // Implicit uncontrolled selections are still automatic changes, so notify once when the tabs
  // first register. Explicit defaults are treated as user-owned.
  private shouldNotifyInitialValueChange: boolean
  // An explicit defaultValue can intentionally point at a disabled tab on mount. Once that
  // selection becomes valid, later disabled states fall back.
  private shouldHonorDisabledDefaultValue: boolean
  private didRegisterTabs = false
  private lastKnownTab: { readonly isConnected: boolean } | undefined

  /**
   * @param initialDefaultValue The `defaultValue` at mount: `useControlled` warns when it changes,
   * but the policy needs a stable one.
   * @param hasExplicitDefaultValue Whether `defaultValue` was given and defined.
   */
  constructor(
    private initialDefaultValue: TabValue,
    hasExplicitDefaultValue: boolean,
  ) {
    this.shouldNotifyInitialValueChange = !hasExplicitDefaultValue
    this.shouldHonorDisabledDefaultValue = hasExplicitDefaultValue
  }

  reconcile(input: TabsReconcileInput, handlers: TabsReconcileHandlers) {
    const { value, tabCount, selected, firstEnabledValue } = input

    const commitAutomaticValueChange = (
      fallbackValue: TabValue,
      fallbackReason: TabsAutomaticChangeReason,
    ) => {
      handlers.commit(fallbackValue)
      handlers.notify(fallbackValue, fallbackReason)
      // Delivered only after the consumer callback returns. The fallback value is committed first
      // so automatic consistency updates are not cancelable through a throwing handler.
      this.shouldNotifyInitialValueChange = false
    }

    if (tabCount === 0) {
      // A Suspense boundary outside the root can clean up layout effects while keeping the
      // previous tabs connected. Don't treat that as removal.
      if (this.didRegisterTabs && value !== null && !this.lastKnownTab?.isConnected) {
        commitAutomaticValueChange(null, REASONS.missing)
      }
      return
    }

    this.didRegisterTabs = true
    this.lastKnownTab = input.firstTab

    const selectionIsDisabled = selected?.disabled
    const selectionIsMissing = selected == null && value !== null

    if (!selectionIsDisabled && value === this.initialDefaultValue) {
      this.shouldHonorDisabledDefaultValue = false
    }

    if (
      this.shouldHonorDisabledDefaultValue &&
      selectionIsDisabled &&
      value === this.initialDefaultValue
    ) {
      return
    }

    const shouldNotifyInitialValueChange = this.shouldNotifyInitialValueChange

    if (selectionIsDisabled || selectionIsMissing) {
      const fallbackValue = firstEnabledValue ?? null

      if (value === fallbackValue) {
        // Already at the fallback value; no commit or notification needed, but the implicit
        // initial transition has resolved.
        this.shouldNotifyInitialValueChange = false
        return
      }

      let fallbackReason: TabsAutomaticChangeReason = REASONS.missing
      if (shouldNotifyInitialValueChange) {
        fallbackReason = REASONS.initial
      } else if (selectionIsDisabled) {
        fallbackReason = REASONS.disabled
      }

      commitAutomaticValueChange(fallbackValue, fallbackReason)
      return
    }

    if (shouldNotifyInitialValueChange && selected != null) {
      handlers.notify(value, REASONS.initial)
      this.shouldNotifyInitialValueChange = false
    }
  }
}

/** Whether a focus on a tab activates it: keyboard and touch focus, or main button focus. */
export function shouldActivateTabOnFocus(options: {
  activateOnFocus: boolean
  pressing: boolean
  mainButton: boolean
}) {
  return options.activateOnFocus && (!options.pressing || options.mainButton)
}

export interface TabIndicatorGeometry {
  left: number
  right: number
  top: number
  bottom: number
  width: number
  height: number
}

export const TAB_INDICATOR_CSS_VARS = {
  left: '--active-tab-left',
  right: '--active-tab-right',
  top: '--active-tab-top',
  bottom: '--active-tab-bottom',
  width: '--active-tab-width',
  height: '--active-tab-height',
} as const

export type IndicatorCssVars = Record<keyof TabIndicatorGeometry, string>

export interface IndicatorRenderState {
  position: { left: number; right: number; top: number; bottom: number } | null
  size: { width: number; height: number } | null
  style: Record<string, string> | undefined
  hidden: boolean
}

export function getIndicatorRenderState(
  geometry: TabIndicatorGeometry | null,
  cssVars: IndicatorCssVars,
): IndicatorRenderState {
  if (geometry === null) {
    return { position: null, size: null, style: undefined, hidden: true }
  }

  const { left, right, top, bottom, width, height } = geometry
  return {
    position: { left, right, top, bottom },
    size: { width, height },
    style: {
      [cssVars.left]: `${left}px`,
      [cssVars.right]: `${right}px`,
      [cssVars.top]: `${top}px`,
      [cssVars.bottom]: `${bottom}px`,
      [cssVars.width]: `${width}px`,
      [cssVars.height]: `${height}px`,
    },
    hidden: !(width > 0 && height > 0),
  }
}

export interface TabIndicatorRenderState {
  activeTabPosition: { left: number; right: number; top: number; bottom: number } | null
  activeTabSize: { width: number; height: number } | null
  style: Record<string, string> | undefined
  /** The indicator stays hidden until the layout is settled. */
  hidden: boolean
}

/** What the indicator renders from the active tab's geometry (`null`: no tab is selected). */
export function getTabIndicatorRenderState(
  geometry: TabIndicatorGeometry | null,
): TabIndicatorRenderState {
  const { position, size, style, hidden } = getIndicatorRenderState(
    geometry,
    TAB_INDICATOR_CSS_VARS,
  )
  return { activeTabPosition: position, activeTabSize: size, style, hidden }
}

// `offsetLeft`/`offsetTop` are rounded to whole pixels and the error can compound across the
// offset parent chain.
export const MAX_LAYOUT_ROUNDING_ERROR = 2

/**
 * Prefers the sub-pixel rect offsets over the layout offsets when both axes agree (up to layout
 * rounding): then no rotation, skew, flip, perspective or 3D transform distorts the rect. A `NaN`
 * or `Infinity` rect offset, from a tab list scaled to zero, fails the check too. The active tab's
 * own translation moves the rect but not the layout offsets, so it is stripped from the
 * comparison.
 */
export function pickTabOffsets(options: {
  layout: { left: number; top: number }
  rect: { left: number; top: number }
  tabTranslation: { x: number; y: number }
}) {
  const { layout, rect, tabTranslation } = options
  return Math.abs(rect.left - tabTranslation.x - layout.left) <= MAX_LAYOUT_ROUNDING_ERROR &&
    Math.abs(rect.top - tabTranslation.y - layout.top) <= MAX_LAYOUT_ROUNDING_ERROR
    ? { left: rect.left, top: rect.top }
    : { left: layout.left, top: layout.top }
}

/**
 * Resolves one component of the `translate` longhand to pixels. A percentage resolves against the
 * given border-box size; anything that isn't a plain number or percentage (`calc(...)`) counts as
 * no translation, so the indicator falls back to the tab's layout slot rather than guessing.
 */
export function resolveTranslateLength(value: string | undefined, referenceSize: number): number {
  if (!value) {
    return 0
  }
  const numeric = parseFloat(value)
  if (!Number.isFinite(numeric)) {
    return 0
  }
  return value.endsWith('%') ? (numeric / 100) * referenceSize : numeric
}

import type { ChangeEventDetails, REASONS } from './events'
import type { Props, StateAttributesMapping } from './props'
import { collapsibleOpenStateMapping } from './collapsible'
import type { CollapsibleTransitionStatus } from './collapsible'

export type AccordionOrientation = 'horizontal' | 'vertical'

export type AccordionValue<Value = any> = Value[]

export type AccordionChangeEventDetails = ChangeEventDetails<
  typeof REASONS.triggerPress | typeof REASONS.none
>

export interface AccordionRootState<Value = any> {
  value: AccordionValue<Value>
  disabled: boolean
  orientation: AccordionOrientation
}

export interface AccordionItemState extends AccordionRootState {
  hidden: boolean
  index: number
  open: boolean
}

export const ACCORDION_PANEL_HEIGHT_VAR = '--accordion-panel-height'
export const ACCORDION_PANEL_WIDTH_VAR = '--accordion-panel-width'

/** The root renders its `value` through the state only, never as a data attribute. */
export const accordionRootStateAttributesMapping = {
  value: () => null,
}

/**
 * `data-open`, `data-closed`, `data-index`, the transition hooks and no `value`, shared by the
 * item, header, trigger and panel.
 */
export const accordionStateAttributesMapping: StateAttributesMapping<
  AccordionItemState & { transitionStatus?: CollapsibleTransitionStatus }
> = {
  ...collapsibleOpenStateMapping,
  index: (value) => ({ 'data-index': String(value) }),
  transitionStatus(value): Record<string, string> | null {
    if (value === 'starting') {
      return { 'data-starting-style': '' }
    }
    if (value === 'ending') {
      return { 'data-ending-style': '' }
    }
    return null
  },
  value: () => null,
}

/** Whether `hiddenUntilFound` makes `keepMounted={false}` meaningless (the panel must stay). */
export function isKeepMountedIgnored(
  hiddenUntilFound: boolean | undefined,
  keepMounted: boolean | undefined,
) {
  return Boolean(hiddenUntilFound) && keepMounted === false
}

/**
 * The accordion value after an item opens or closes. A single accordion holds at most one item
 * and closes it when it is pressed again.
 */
export function getNextAccordionValue<Value>(options: {
  multiple: boolean
  value: AccordionValue<Value>
  itemValue: Value
  nextOpen: boolean
}): AccordionValue<Value> {
  const { multiple, value, itemValue, nextOpen } = options
  if (!multiple) {
    return value[0] === itemValue ? [] : [itemValue]
  }
  if (nextOpen) {
    // Not `concat`: an item value can itself be an array, which `concat` would flatten.
    return [...value, itemValue]
  }
  return value.filter((v) => v !== itemValue)
}

/** Reports the next value to `onValueChange` and commits it unless that cancels the change. */
export function commitAccordionValue<Value>(options: {
  multiple: boolean
  value: AccordionValue<Value>
  itemValue: Value
  nextOpen: boolean
  details: AccordionChangeEventDetails
  onValueChange?:
    | ((value: AccordionValue<Value>, details: AccordionChangeEventDetails) => void)
    | undefined
  /** Commits an uncontrolled change. */
  setValue(value: AccordionValue<Value>): void
}) {
  const nextValue = getNextAccordionValue(options)

  options.onValueChange?.(nextValue, options.details)
  if (options.details.isCanceled) {
    return
  }
  options.setValue(nextValue)
}

/**
 * An item's `onOpenChange`: its own handler first, then the root's value change unless the item's
 * handler cancels it.
 */
export function handleAccordionItemOpenChange(options: {
  nextOpen: boolean
  details: AccordionChangeEventDetails
  onOpenChange?: ((open: boolean, details: AccordionChangeEventDetails) => void) | undefined
  handleValueChange(nextOpen: boolean, details: AccordionChangeEventDetails): void
}) {
  options.onOpenChange?.(options.nextOpen, options.details)

  if (options.details.isCanceled) {
    return
  }

  options.handleValueChange(options.nextOpen, options.details)
}

/** An item is disabled by the root or by its own prop. */
export function resolveAccordionItemDisabled(disabled: boolean, rootDisabled: boolean) {
  return disabled || rootDisabled
}

/** The state of an item and of the parts inside it. */
export function getAccordionItemState<Value>(options: {
  rootState: AccordionRootState<Value>
  open: boolean
  mounted: boolean
  index: number
  disabled: boolean
}): AccordionItemState {
  const { rootState, open, mounted, index, disabled } = options
  return { ...rootState, hidden: !open && !mounted, index, disabled, open }
}

/** The props of an item's trigger. */
export function getAccordionTriggerProps(options: {
  open: boolean
  panelId: string | undefined
  id: string | undefined
  onClick(event: any): void
}): Props {
  return {
    'aria-controls': options.open ? options.panelId : undefined,
    'aria-expanded': options.open,
    id: options.id,
    onClick: options.onClick,
  }
}

/** The role and label of a panel. */
export function getAccordionPanelProps(triggerId: string | undefined): Props {
  return { 'aria-labelledby': triggerId, role: 'region' }
}

/** The panel size custom properties. */
export function getAccordionPanelSizeStyle(height: number | undefined, width: number | undefined) {
  return {
    [ACCORDION_PANEL_HEIGHT_VAR]: height === undefined ? 'auto' : `${height}px`,
    [ACCORDION_PANEL_WIDTH_VAR]: width === undefined ? 'auto' : `${width}px`,
  }
}

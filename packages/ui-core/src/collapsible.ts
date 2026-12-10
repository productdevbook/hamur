import { createChangeEventDetails, REASONS, toNativeEvent } from './events'
import type { ChangeEventDetails } from './events'
import type { Props, StateAttributesMapping } from './props'

export type CollapsibleTransitionStatus = 'starting' | 'ending' | 'idle' | undefined

export interface CollapsibleState {
  open: boolean
  disabled: boolean
  transitionStatus: CollapsibleTransitionStatus
}

export type CollapsibleChangeEventDetails = ChangeEventDetails<
  typeof REASONS.triggerPress | typeof REASONS.none
>

export type CollapsibleAnimationType = 'css-transition' | 'css-animation' | 'none'

export interface PanelDimensions {
  height: number | undefined
  width: number | undefined
}

export const EMPTY_PANEL_DIMENSIONS: PanelDimensions = { height: undefined, width: undefined }

export const COLLAPSIBLE_PANEL_HEIGHT_VAR = '--collapsible-panel-height'
export const COLLAPSIBLE_PANEL_WIDTH_VAR = '--collapsible-panel-width'

const PANEL_OPEN_HOOK = { 'data-open': '' }
const PANEL_CLOSED_HOOK = { 'data-closed': '' }

/** `data-open` / `data-closed` of the root and the panel. */
export const collapsibleOpenStateMapping = {
  open(value: boolean) {
    return value ? PANEL_OPEN_HOOK : PANEL_CLOSED_HOOK
  },
} satisfies StateAttributesMapping<{ open: boolean }>

/** `data-panel-open` of the trigger. */
export const triggerOpenStateMapping: StateAttributesMapping<{ open: boolean }> = {
  open(value) {
    return value ? { 'data-panel-open': '' } : null
  },
}

export interface CollapsibleToggleOptions {
  open: boolean
  event: any
  onOpenChange(open: boolean, details: CollapsibleChangeEventDetails): void
  setOpen(open: boolean): void
}

/** The trigger press: `onOpenChange` first, then the uncontrolled commit unless canceled. */
export function toggleCollapsible(options: CollapsibleToggleOptions) {
  const nextOpen = !options.open
  const details = createChangeEventDetails(REASONS.triggerPress, toNativeEvent(options.event))
  options.onOpenChange(nextOpen, details)
  if (details.isCanceled) {
    return
  }
  options.setOpen(nextOpen)
}

export interface CollapsibleTriggerPropsOptions {
  open: boolean
  panelId: string | undefined
  onTrigger(event: any): void
}

export function getCollapsibleTriggerProps(options: CollapsibleTriggerPropsOptions): Props {
  return {
    'aria-controls': options.open ? options.panelId : undefined,
    'aria-expanded': options.open,
    onClick: options.onTrigger,
  }
}

/**
 * The panel id: `undefined` registered uses the generated fallback, `null` means the panel
 * unmounted.
 */
export function resolveCollapsiblePanelId(
  registeredPanelId: string | null | undefined,
  defaultPanelId: string | undefined,
) {
  return registeredPanelId === null ? undefined : (registeredPanelId ?? defaultPanelId)
}

/** State updater for a panel that registers its own id. */
export function registerCollapsiblePanelId(registeredId: string | undefined) {
  return (currentId: string | null | undefined) =>
    registeredId ?? (currentId === null ? undefined : currentId)
}

/** State updater for a panel that unmounts. */
export function unregisterCollapsiblePanelId(registeredId: string | undefined) {
  return (currentId: string | null | undefined) => (currentId === registeredId ? null : currentId)
}

export interface CollapsiblePanelRenderInput {
  open: boolean
  mounted: boolean
  hiddenUntilFound: boolean
  keepMounted: boolean
  transitionStatus: CollapsibleTransitionStatus
  forcePanelIdle: boolean
  dimensions: PanelDimensions
  lastMeasuredDimensions: PanelDimensions
  animationType: CollapsibleAnimationType | null
  /** The one-shot motion suppression flags, read from the last committed layout pass. */
  preventMountAnimation: boolean
  preventActivityResumeAnimation: boolean
}

export interface CollapsiblePanelRenderState {
  hidden: boolean
  transitionStatus: CollapsibleTransitionStatus | 'idle'
  shouldPreventOpenAnimation: boolean
  dimensions: PanelDimensions
  shouldPersistHiddenTransitionStyles: boolean
  shouldRender: boolean
}

/** What the panel renders from the committed state of the root and of its controller. */
export function getCollapsiblePanelRenderState(
  input: CollapsiblePanelRenderInput,
): CollapsiblePanelRenderState {
  const { open, mounted, hiddenUntilFound, animationType } = input
  const hidden = !open && !mounted
  const shouldPreventOpenAnimation =
    open && (input.preventMountAnimation || input.preventActivityResumeAnimation)
  // After a keyframe close the live dimensions are back to `auto`; fall back to the last
  // measured pixel size so the close animation can start from it.
  const dimensions =
    !open &&
    mounted &&
    animationType === 'css-animation' &&
    input.dimensions.height === undefined &&
    input.dimensions.width === undefined
      ? input.lastMeasuredDimensions
      : input.dimensions
  return {
    hidden,
    transitionStatus: input.forcePanelIdle ? 'idle' : input.transitionStatus,
    shouldPreventOpenAnimation,
    dimensions,
    shouldPersistHiddenTransitionStyles:
      hiddenUntilFound && hidden && animationType !== 'css-animation',
    shouldRender: input.keepMounted || hiddenUntilFound || mounted || open,
  }
}

export function getCollapsiblePanelProps(
  state: CollapsiblePanelRenderState,
  id: string | undefined,
): Props {
  return {
    ...(state.shouldPersistHiddenTransitionStyles ? { 'data-starting-style': '' } : undefined),
    hidden: state.hidden,
    id,
  }
}

/** The panel size custom properties. */
export function getCollapsiblePanelSizeStyle(dimensions: PanelDimensions) {
  return {
    [COLLAPSIBLE_PANEL_HEIGHT_VAR]:
      dimensions.height === undefined ? 'auto' : `${dimensions.height}px`,
    [COLLAPSIBLE_PANEL_WIDTH_VAR]:
      dimensions.width === undefined ? 'auto' : `${dimensions.width}px`,
  }
}

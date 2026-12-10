import { getCompositeDisabledIndices } from './composite'
import type { Props } from './props'

export type ToolbarOrientation = 'horizontal' | 'vertical'

export interface ToolbarState {
  disabled: boolean
  orientation: ToolbarOrientation
}

/** What a toolbar item registers with the toolbar's composite. */
export interface ToolbarItemMetadata {
  disabled: boolean
  focusableWhenDisabled: boolean
}

/** Links cannot be disabled, but they still occupy a focusable composite item slot. */
export const TOOLBAR_LINK_METADATA: ToolbarItemMetadata = {
  disabled: false,
  focusableWhenDisabled: true,
}

/** The props of the toolbar element. */
export function getToolbarProps(orientation: ToolbarOrientation): Props {
  return { 'aria-orientation': orientation, role: 'toolbar' }
}

/** The props of a toolbar group element. */
export function getToolbarGroupProps(): Props {
  return { role: 'group' }
}

/** A disabled toolbar, or toolbar group, disables each of its items. */
export function resolveToolbarItemDisabled(options: {
  toolbarDisabled: boolean
  groupDisabled: boolean | undefined
  disabled: boolean
}) {
  return options.toolbarDisabled || (options.groupDisabled ?? false) || options.disabled
}

/** A toolbar group is disabled by its toolbar or by its own prop. */
export function resolveToolbarGroupDisabled(toolbarDisabled: boolean, disabled: boolean) {
  return toolbarDisabled || disabled
}

/**
 * The composite indices that roving focus skips: the items that are disabled and not focusable
 * when disabled.
 */
export function getToolbarDisabledIndices(
  items: Iterable<ToolbarItemMetadata & { index: number }>,
) {
  return getCompositeDisabledIndices(items)
}

/** A separator sits across the toolbar: vertical in a horizontal toolbar and the reverse. */
export function getToolbarSeparatorOrientation(
  toolbarOrientation: ToolbarOrientation,
): ToolbarOrientation {
  return toolbarOrientation === 'vertical' ? 'horizontal' : 'vertical'
}

/**
 * The props a toolbar button forwards to a custom `render` element, such as another Base UI
 * component, so it can derive its own disabled state. The default element gets none, because a
 * disabled attribute would keep a focusable disabled button from being hovered (tooltips).
 */
export function getToolbarButtonRenderProps(hasRender: boolean, disabled: boolean): Props {
  return hasRender ? { disabled } : {}
}

/** The props of a toolbar input: a disabled input ignores clicks and pointer presses. */
export function getToolbarInputProps(disabled: boolean): Props {
  const preventWhenDisabled = (event: { preventDefault(): void }) => {
    if (disabled) {
      event.preventDefault()
    }
  }
  return { onClick: preventWhenDisabled, onPointerDown: preventWhenDisabled }
}

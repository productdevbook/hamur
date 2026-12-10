export * as Toolbar from './index.parts'
export type {
  ToolbarRootItemMetadata,
  ToolbarRootOrientation,
  ToolbarRootProps,
  ToolbarRootState,
} from './ToolbarRoot'
export type { ToolbarGroupProps, ToolbarGroupState } from './ToolbarGroup'
export type { ToolbarButtonProps, ToolbarButtonState } from './ToolbarButton'
export type { ToolbarLinkProps, ToolbarLinkState } from './ToolbarLink'
export type { ToolbarInputProps, ToolbarInputState } from './ToolbarInput'
export type { ToolbarSeparatorProps, ToolbarSeparatorState } from './ToolbarSeparator'
export type { ToolbarRootOrientation as Orientation } from './ToolbarRoot'

export const ToolbarRootDataAttributes = {
  /** Present when the toolbar is disabled. */
  disabled: 'data-disabled',
  /** Indicates the orientation of the toolbar. */
  orientation: 'data-orientation',
} as const

export const ToolbarGroupDataAttributes = {
  /** Present when the group is disabled. */
  disabled: 'data-disabled',
  /** Indicates the orientation of the toolbar. */
  orientation: 'data-orientation',
} as const

export const ToolbarButtonDataAttributes = {
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
  /** Indicates the orientation of the toolbar. */
  orientation: 'data-orientation',
  /** Present when the button remains focusable when disabled. */
  focusable: 'data-focusable',
} as const

export const ToolbarLinkDataAttributes = {
  /** Indicates the orientation of the toolbar. */
  orientation: 'data-orientation',
} as const

export const ToolbarInputDataAttributes = {
  /** Present when the input is disabled. */
  disabled: 'data-disabled',
  /** Indicates the orientation of the toolbar. */
  orientation: 'data-orientation',
  /** Present when the input remains focusable when disabled. */
  focusable: 'data-focusable',
} as const

export const ToolbarSeparatorDataAttributes = {
  /** Indicates the orientation of the separator, which is perpendicular to the toolbar. */
  orientation: 'data-orientation',
} as const

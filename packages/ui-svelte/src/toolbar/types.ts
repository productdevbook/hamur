import type { SeparatorOrientation } from '@hamur/ui-core'
import type { ToolbarItemMetadata, ToolbarOrientation, ToolbarState } from '@hamur/ui-core'
import type {
  HTMLAnchorAttributes,
  HTMLButtonAttributes,
  HTMLInputAttributes,
} from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'
import type { SeparatorProps, SeparatorState } from '../separator'

export type ToolbarRootItemMetadata = ToolbarItemMetadata
export type ToolbarRootOrientation = ToolbarOrientation
export type ToolbarRootState = ToolbarState

export interface ToolbarRootProps extends PartProps<ToolbarRootState> {
  /**
   * Whether the toolbar and its items are disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The orientation of the toolbar.
   * @default 'horizontal'
   */
  orientation?: ToolbarRootOrientation | undefined
  /**
   * If `true`, using keyboard navigation will wrap focus to the other end of the toolbar once the end is reached.
   * @default true
   */
  loopFocus?: boolean | undefined
}

export interface ToolbarGroupState extends ToolbarRootState {}

export interface ToolbarGroupProps extends PartProps<ToolbarGroupState> {
  /**
   * Disables the buttons and inputs in the group. Links remain usable.
   * @default false
   */
  disabled?: boolean | undefined
}

export interface ToolbarButtonState extends ToolbarRootState {
  /** Whether the component is disabled. */
  disabled: boolean
  /** Whether the component remains focusable when disabled. */
  focusable: boolean
}

export interface ToolbarButtonProps
  extends PartProps<ToolbarButtonState>, Omit<HTMLButtonAttributes, keyof PartProps | 'disabled'> {
  /**
   * When `true` the item is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * When `true` the item remains focusable when disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface ToolbarInputState extends ToolbarRootState {
  /** Whether the component is disabled. */
  disabled: boolean
  /** Whether the component remains focusable when disabled. */
  focusable: boolean
}

export interface ToolbarInputProps
  extends PartProps<ToolbarInputState>, Omit<HTMLInputAttributes, keyof PartProps | 'disabled'> {
  /**
   * When `true` the item is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * When `true` the item remains focusable when disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export interface ToolbarLinkState {
  /** The component orientation. */
  orientation: ToolbarRootOrientation
}

export interface ToolbarLinkProps
  extends PartProps<ToolbarLinkState>, Omit<HTMLAnchorAttributes, keyof PartProps> {}

export interface ToolbarSeparatorState extends SeparatorState {}

export interface ToolbarSeparatorProps extends SeparatorProps {
  /**
   * The orientation of the separator. Defaults to the opposite of the toolbar's
   * orientation, so a horizontal toolbar renders vertical separators.
   */
  orientation?: SeparatorOrientation | undefined
}

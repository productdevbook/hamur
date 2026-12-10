import type { Snippet } from 'svelte'
import type {
  FilterDropdownChangeEventDetails,
  FilterDropdownFilter,
} from '@hamur/ui-dom/popups/filterDropdown'
import type { MenuHandle } from '@hamur/ui-dom/menu'
import type { PartProps } from '../internals/primitive.svelte'
import type { AnchorPositioningProps } from '../internals/positionerProps'

export interface MenuChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface MenuHighlightEventDetails {
  reason: 'keyboard' | 'pointer' | 'none'
  event: Event
  /** The highlighted item's `label` prop, or its text content when the prop is not set. */
  label: string | undefined
}

export interface MenuRootActions {
  unmount: () => void
  close: () => void
}

export interface MenuRootProps<Payload = unknown> {
  /** Whether the menu is open. Controlled: pair with `onOpenChange`. */
  open?: boolean | undefined
  /** Whether the menu is initially open. */
  defaultOpen?: boolean | undefined
  onOpenChange?: ((open: boolean, details: MenuChangeEventDetails) => void) | undefined
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  disabled?: boolean | undefined
  modal?: boolean | undefined
  loopFocus?: boolean | undefined
  highlightItemOnHover?: boolean | undefined
  orientation?: 'horizontal' | 'vertical' | undefined
  closeParentOnEsc?: boolean | undefined
  /** Receives `{ unmount, close }` to control the menu imperatively. */
  actionsRef?: { current: MenuRootActions | null } | undefined
  /** Connects the Root to detached triggers created with `Menu.createHandle()`. */
  handle?: MenuHandle<Payload> | undefined
  triggerId?: string | null | undefined
  defaultTriggerId?: string | null | undefined
  onItemHighlighted?:
    | ((item: HTMLElement | undefined, details: MenuHighlightEventDetails) => void)
    | undefined
  children?: Snippet<[{ payload: Payload | undefined }]> | undefined
}

export type MenuSubmenuRootProps = Omit<
  MenuRootProps,
  'handle' | 'triggerId' | 'defaultTriggerId' | 'modal'
>

export interface MenuTriggerState {
  disabled: boolean
  open: boolean
}

export interface MenuTriggerProps extends PartProps<MenuTriggerState> {
  ref?: HTMLButtonElement | null | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  id?: string | undefined
  /** Whether the menu opens when the trigger is hovered. */
  openOnHover?: boolean | undefined
  /** How long to wait before opening on hover, in milliseconds. */
  delay?: number | undefined
  /** How long to wait before closing after the pointer leaves, in milliseconds. */
  closeDelay?: number | undefined
  /** Connects a trigger rendered outside `Menu.Root` to the menu of the same handle. */
  handle?: MenuHandle<any> | undefined
  /** Passed to `Menu.Root` children as `payload` when this trigger opens the menu. */
  payload?: unknown
}

export interface MenuSubmenuTriggerState {
  disabled: boolean
  highlighted: boolean
  open: boolean
}

export interface MenuSubmenuTriggerProps extends PartProps<MenuSubmenuTriggerState> {
  id?: string | undefined
  label?: string | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  /** Whether the submenu opens when the trigger is hovered. */
  openOnHover?: boolean | undefined
  delay?: number | undefined
  closeDelay?: number | undefined
}

export interface MenuPortalProps extends PartProps<Record<string, never>> {
  /** Keeps the portal mounted while the menu is closed. */
  keepMounted?: boolean | undefined
  /** The element to portal into. Defaults to `document.body`. */
  container?: any
}

export interface MenuPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  nested: boolean
  instant: string | undefined
}

export interface MenuPositionerProps
  extends PartProps<MenuPositionerState>, AnchorPositioningProps {}

export interface MenuPopupState {
  transitionStatus: 'starting' | 'ending' | undefined
  side: string
  align: string
  open: boolean
  nested: boolean
  instant: string | undefined
}

export interface MenuPopupProps extends PartProps<MenuPopupState> {
  id?: string | undefined
  /** The element to focus when the menu closes. */
  finalFocus?: any
}

export interface MenuArrowState {
  open: boolean
  side: string
  align: string
  uncentered: boolean
}

export interface MenuArrowProps extends PartProps<MenuArrowState> {}

export interface MenuBackdropState {
  open: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface MenuBackdropProps extends PartProps<MenuBackdropState> {}

export interface MenuViewportState {
  activationDirection: string | undefined
  transitioning: boolean
  instant: string | undefined
}

export interface MenuViewportProps extends PartProps<MenuViewportState> {}

export interface MenuListProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface MenuGroupProps extends PartProps<Record<string, never>> {}

export interface MenuGroupLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface MenuItemState {
  disabled: boolean
  highlighted: boolean
}

export interface MenuItemProps extends PartProps<MenuItemState> {
  id?: string | undefined
  /** The text used for typeahead. Defaults to the text content. */
  label?: string | undefined
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
  /** Whether the menu closes when the item is clicked. */
  closeOnClick?: boolean | undefined
}

export interface MenuLinkItemState {
  highlighted: boolean
}

export interface MenuLinkItemProps extends PartProps<MenuLinkItemState> {
  id?: string | undefined
  label?: string | undefined
  closeOnClick?: boolean | undefined
}

export interface MenuCheckboxItemState {
  disabled: boolean
  highlighted: boolean
  checked: boolean
}

export interface MenuCheckboxItemProps extends PartProps<MenuCheckboxItemState> {
  id?: string | undefined
  label?: string | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  closeOnClick?: boolean | undefined
  /** Whether the item is checked. Controlled: pair with `onCheckedChange`. */
  checked?: boolean | undefined
  defaultChecked?: boolean | undefined
  onCheckedChange?: ((checked: boolean, details: MenuChangeEventDetails) => void) | undefined
}

export interface MenuRadioGroupProps extends PartProps<{ disabled: boolean }> {
  /** The selected value. Controlled: pair with `onValueChange`. */
  value?: any
  defaultValue?: any
  disabled?: boolean | undefined
  onValueChange?: ((value: any, details: MenuChangeEventDetails) => void) | undefined
}

export interface MenuRadioItemState {
  disabled: boolean
  highlighted: boolean
  checked: boolean
}

export interface MenuRadioItemProps extends PartProps<MenuRadioItemState> {
  /** The value this item selects in its `Menu.RadioGroup`. */
  value: any
  id?: string | undefined
  label?: string | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  closeOnClick?: boolean | undefined
}

export interface MenuItemIndicatorState {
  checked: boolean
  disabled: boolean
  highlighted: boolean
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface MenuItemIndicatorProps extends PartProps<MenuItemIndicatorState> {
  /** Keeps the indicator mounted while the item is unchecked. */
  keepMounted?: boolean | undefined
}

export type MenuCheckboxItemIndicatorProps = MenuItemIndicatorProps
export type MenuRadioItemIndicatorProps = MenuItemIndicatorProps

export interface MenuFilterProviderProps {
  /** Matches an item's text against the query. `null` turns filtering off (external filtering). */
  filter?: FilterDropdownFilter | null | undefined
  /** The query. Controlled: pair with `onValueChange`. */
  value?: string | undefined
  /** The initial query. */
  defaultValue?: string | undefined
  onValueChange?: ((value: string, details: FilterDropdownChangeEventDetails) => void) | undefined
  /** Whether the first matching item is highlighted while typing, or always. */
  autoHighlight?: boolean | 'always' | undefined
  /** The locale the default filter compares with. */
  locale?: Intl.LocalesArgument | undefined
  children?: Snippet | undefined
}

export interface MenuInputState {
  highlighted: boolean
}

export interface MenuInputProps extends PartProps<MenuInputState> {
  id?: string | undefined
  disabled?: boolean | undefined
}

export interface MenuEmptyProps extends PartProps<Record<string, never>> {}

export interface MenuClearState {
  disabled: boolean
}

export interface MenuClearProps extends PartProps<MenuClearState> {
  disabled?: boolean | undefined
  /** Whether the rendered element is a native `<button>`. */
  nativeButton?: boolean | undefined
}

export interface MenuSeparatorState {
  orientation: 'horizontal' | 'vertical'
}

export interface MenuSeparatorProps extends PartProps<MenuSeparatorState> {
  orientation?: 'horizontal' | 'vertical' | undefined
}

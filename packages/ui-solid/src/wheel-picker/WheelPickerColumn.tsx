import { For, createComponent, createUniqueId, merge, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ChangeEventDetails, WheelPickerChangeReason } from '@hamur/ui-core'
import {
  wheelPickerColumnPrimitive,
  wheelPickerColumnTags,
  wheelPickerPrimitive,
} from '@hamur/ui-dom/wheel-picker'
import { wheelPickerPrehydrationScript } from '@hamur/ui-dom/wheel-picker-prehydration'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { useIsHydrating } from '../internals/hydration'
import { createParts, instanceContext, usePart, useRootInstance } from '../internals/primitive'
import type { RootCapability, UsePartProps } from '../internals/primitive'
import { SlotPart } from '../internals/slotPart'

const columnCapability: RootCapability = (instance, props, rest) => {
  const csp = useCSPContext()
  const hydrating = useIsHydrating()
  // The server renders the script after the Column, which it reads as its previous sibling.
  const script = () =>
    hydrating() && props.renderBeforeHydration ? wheelPickerPrehydrationScript : undefined
  return {
    props: merge(rest, {
      get children() {
        const renderItem = untrack(() => rest.children) as (item: unknown) => JSX.Element
        return (
          <For each={props.items as readonly unknown[]}>{(item) => renderItem(item)}</For>
        ) as unknown
      },
    }),
    after: () =>
      untrack(() => [
        script() ? <script nonce={csp().nonce} innerHTML={script()} /> : null,
        createComponent(SlotPart, { instance, slot: 'hiddenInput', tag: 'input' }),
      ]) as unknown as JSX.Element,
  }
}

const parts = createParts(
  wheelPickerColumnPrimitive,
  { root: wheelPickerColumnTags.root },
  columnCapability,
  () => {
    const root = useRootInstance(wheelPickerPrimitive, 'WheelPicker')
    return () => ({ root })
  },
)

export interface WheelPickerColumnState {
  /**
   * Whether the column is disabled.
   */
  disabled: boolean
  /**
   * Whether the column is read-only.
   */
  readOnly: boolean
  /**
   * Whether the column is scrolling.
   */
  scrolling: boolean
  /**
   * Whether the column is dragged with the mouse.
   */
  dragging: boolean
}

export type WheelPickerColumnChangeEventReason = WheelPickerChangeReason

export type WheelPickerColumnChangeEventDetails = ChangeEventDetails<WheelPickerChangeReason>

/**
 * A list of options that scrolls; the one at its centre is the value. Its children are a function
 * called with each of `items`.
 * Renders a `<div>` element, and a hidden input beside it when it has a `name`.
 */
export function WheelPickerColumn<Value>(props: WheelPickerColumnProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface WheelPickerColumnProps<Value = any>
  extends
    Omit<PartProps<WheelPickerColumnState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'onChange'> {
  /**
   * The items of the column, in order: strings, numbers or objects, each one once. When they
   * change and no longer hold the value, the item at the same position is selected, else the last.
   */
  items: readonly Value[]
  /**
   * Renders the option of an item: a `<WheelPicker.Item value={item}>`.
   */
  children: (item: Value) => JSX.Element
  /**
   * The item at the centre of the column. Use when controlled.
   */
  value?: Value | undefined
  /**
   * The item at the centre when the column is initially rendered. The first item that is not
   * disabled by default.
   */
  defaultValue?: Value | undefined
  /**
   * Event handler called when another item is selected.
   */
  onValueChange?:
    | ((value: Value, eventDetails: WheelPickerColumnChangeEventDetails) => void)
    | undefined
  /**
   * Whether the column should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the value. The column scrolls back to it.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   */
  form?: string | undefined
  /**
   * Whether an item cannot be selected. The column passes over it.
   */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * Custom comparison logic used to determine if an item matches the current value.
   */
  isItemEqualToValue?: ((item: Value, value: Value) => boolean) | undefined
  /**
   * When the items are objects, converts an item to the text that typing matches.
   */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /**
   * When the items are objects, converts an item to the string a form submits.
   */
  itemToStringValue?: ((item: Value) => string) | undefined
  /**
   * Whether to render an inline script that scrolls to the selected item before the page
   * hydrates, so server-rendered HTML shows it at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace WheelPickerColumn {
  export type State = WheelPickerColumnState
  export type Props<TValue = any> = WheelPickerColumnProps<TValue>
  export type ChangeEventReason = WheelPickerColumnChangeEventReason
  export type ChangeEventDetails = WheelPickerColumnChangeEventDetails
}

export interface WheelPickerItemState {
  /**
   * Whether the item is selected.
   */
  selected: boolean
  /**
   * Whether the item is disabled.
   */
  disabled: boolean
}

/**
 * One option of a column.
 * Renders a `<div>` element.
 */
export function WheelPickerItem(props: WheelPickerItemProps): JSX.Element {
  const column = useContext(instanceContext(wheelPickerColumnPrimitive))
  if (!column) {
    throw new Error(
      'Base UI: WheelPickerColumnContext is missing. <WheelPicker.Item> must be placed within <WheelPicker.Column>.',
    )
  }
  const key = createUniqueId()
  return usePart(column, 'item', merge(props, { key, partKey: key }) as UsePartProps, 'div')
}

export interface WheelPickerItemProps
  extends
    PartProps<WheelPickerItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The item this option stands for: one of the Column's `items`.
   */
  value: any
}

export namespace WheelPickerItem {
  export type State = WheelPickerItemState
  export type Props = WheelPickerItemProps
}

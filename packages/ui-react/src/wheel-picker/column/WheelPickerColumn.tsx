'use client'
import * as React from 'react'
import { stringifyAsValue } from '@hamur/ui-core'
import {
  wheelPickerColumnPrimitive,
  wheelPickerColumnTags,
  wheelPickerPrimitive,
} from '@hamur/ui-dom/wheel-picker'
import { wheelPickerPrehydrationScript } from '@hamur/ui-dom/wheel-picker-prehydration'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import { createParts, instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'
import type { REASONS } from '../../internals/reasons'
import type { BaseUIComponentProps } from '../../internals/types'

const ColumnContext = instanceContext(wheelPickerColumnPrimitive)

function HiddenInput(props: { instance: Parameters<typeof usePart>[0] }) {
  return usePart(props.instance, 'hiddenInput', {}, 'input')
}

const columnCapability: RootCapability = (instance, options, props) => {
  const items = options.items as readonly unknown[]
  const renderItem = props.children as (item: unknown) => React.ReactNode
  const itemToStringValue = options.itemToStringValue as ((item: unknown) => string) | undefined
  return {
    props: {
      ...props,
      children: items.map((item) => (
        <React.Fragment key={stringifyAsValue(item, itemToStringValue)}>
          {renderItem(item)}
        </React.Fragment>
      )),
    },
    after: (
      <React.Fragment>
        {options.renderBeforeHydration ? (
          <PrehydrationScript script={wheelPickerPrehydrationScript} />
        ) : null}
        <HiddenInput instance={instance} />
      </React.Fragment>
    ),
  }
}

const Root = createParts(wheelPickerColumnPrimitive, wheelPickerColumnTags, columnCapability)
  .Root as React.FC<any>

/**
 * A list of options that scrolls; the one at its centre is the value. Its children are a function
 * called with each of `items`.
 * Renders a `<div>` element, and a hidden input beside it when it has a `name`.
 */
export function WheelPickerColumn<Value>(props: WheelPickerColumn.Props<Value>): React.JSX.Element {
  const root = useRootInstance(instanceContext(wheelPickerPrimitive), 'WheelPicker')
  return <Root {...(props as object)} root={root} />
}

/**
 * One option of a column.
 * Renders a `<div>` element.
 */
export const WheelPickerItem = function WheelPickerItem(componentProps: WheelPickerItem.Props) {
  const column = React.useContext(ColumnContext)
  if (!column) {
    throw new Error(
      'Base UI: WheelPickerColumnContext is missing. <WheelPicker.Item> must be placed within <WheelPicker.Column>.',
    )
  }
  const partKey = React.useId()
  return usePart(column, 'item', { ...(componentProps as unknown as UsePartProps), partKey }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<WheelPickerItem.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface WheelPickerColumnProps<Value = any> extends Omit<
  BaseUIComponentProps<'div', WheelPickerColumnState>,
  'children' | 'defaultValue'
> {
  /**
   * The items of the column, in order: strings, numbers or objects, each one once. When they
   * change and no longer hold the value, the item at the same position is selected, else the last.
   */
  items: readonly Value[]
  /**
   * Renders the option of an item: a `<WheelPicker.Item value={item}>`.
   */
  children: (item: Value) => React.ReactNode
  /**
   * The item at the centre of the column. Use when controlled.
   */
  value?: Value | undefined
  /**
   * The item at the centre when the column is initially rendered. The first item that is not
   * disabled by default.
   *
   * To render a controlled column, use the `value` prop instead.
   */
  defaultValue?: Value | undefined
  /**
   * Event handler called when another item is selected: once a scroll has settled
   * (`'scroll'`, or `'drag'` with the mouse), at once for a key (`'keyboard'`) or a press
   * (`'item-press'`), and when the items no longer hold the value or a form is reset (`'none'`).
   */
  onValueChange?:
    | ((value: Value, eventDetails: WheelPickerColumn.ChangeEventDetails) => void)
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
   * Useful when the column is rendered outside the form.
   */
  form?: string | undefined
  /**
   * Whether an item cannot be selected. The column passes over it.
   */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * Custom comparison logic used to determine if an item matches the current value.
   * Useful when items are objects without matching referentially.
   * Defaults to `Object.is` comparison.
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
   * Whether to render an inline script that scrolls to the selected item before React hydrates,
   * so server-rendered HTML shows it at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export type WheelPickerColumnChangeEventReason =
  | 'scroll'
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.itemPress
  | typeof REASONS.none

export type WheelPickerColumnChangeEventDetails =
  BaseUIChangeEventDetails<WheelPickerColumn.ChangeEventReason>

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

export interface WheelPickerItemProps extends BaseUIComponentProps<'div', WheelPickerItemState> {
  /**
   * The item this option stands for: one of the Column's `items`.
   */
  value: any
}

export namespace WheelPickerItem {
  export type State = WheelPickerItemState
  export type Props = WheelPickerItemProps
}

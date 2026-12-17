'use client'
import * as React from 'react'
import type {
  SegmentGroupChangeEventReason,
  SegmentGroupOrientation,
  SegmentIndicatorActivationDirection,
} from '@hamur/ui-core'
import type { ActionDetails } from '@hamur/ui-core/action'
import { radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import { segmentGroupIndicatorPrehydrationScript as script } from '@hamur/ui-dom/segment-group-prehydration'
import {
  segmentGroupItemPrimitive,
  segmentGroupItemTags,
  segmentGroupPrimitive,
  segmentGroupTags,
} from '@hamur/ui-dom/segment-group'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import {
  LabelableContext,
  useLabelableContext,
} from '../../internals/labelable-provider/LabelableContext'
import { NOOP } from '../../internals/noop'
import {
  createParts,
  instanceContext,
  memo,
  usePart,
  useRootInstance,
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import { radioParent } from '../../radio/root/radioParent'
import type { RadioRootState } from '../../radio/root/RadioRoot'
import { radioGroupField } from '../../radio-group/RadioGroup'
import type { RadioGroupState } from '../../radio-group/RadioGroup'

const RadioGroupInstance = instanceContext(radioGroupPrimitive)
const SegmentGroupInstance = instanceContext(segmentGroupPrimitive)

// The group is the Field's control: an Item takes neither its control id nor its label.
const itemLabelable = memo((labelable: LabelableContext): LabelableContext => ({
  ...labelable,
  controlId: undefined,
  registerControlId: NOOP,
  resetControlId: NOOP,
  labelId: undefined,
  setLabelId: NOOP,
}))

const segmentGroupField: RootCapability = (instance, options, props) => {
  const control = radioGroupField(instance, options, props)
  const children = (
    <RadioGroupInstance.Provider value={instance}>
      <LabelableContext.Provider value={itemLabelable(useLabelableContext())}>
        {control.props.children as never}
      </LabelableContext.Provider>
    </RadioGroupInstance.Provider>
  )
  return { ...control, props: { ...control.props, children } }
}

const Root = createParts(segmentGroupPrimitive, segmentGroupTags, segmentGroupField).Root
const ItemRoot = createParts(segmentGroupItemPrimitive, segmentGroupItemTags, radioParent).Root

/**
 * Groups the segments of a single-choice bar and measures the checked one for the Indicator.
 * Renders a `<div>` element.
 */
export function SegmentGroupRoot<Value>(props: SegmentGroupRoot.Props<Value>): React.JSX.Element {
  return <Root {...(props as object)} hasValueChangeHandler={props.onValueChange !== undefined} />
}

/**
 * A segment of the group: a radio with its text as its name.
 * Renders a `<span>` element and a hidden `<input>` beside.
 */
export function SegmentGroupItem<Value>(props: SegmentGroupItem.Props<Value>): React.JSX.Element {
  useRootInstance(SegmentGroupInstance, 'SegmentGroup')
  return <ItemRoot {...(props as object)} />
}

/**
 * A visual indicator that can be styled to match the position of the checked segment.
 * Renders a `<span>` element.
 */
export function SegmentGroupIndicator(props: SegmentGroupIndicator.Props) {
  const instance = useRootInstance(SegmentGroupInstance, 'SegmentGroup')
  // The server can't measure the Item: the client's first render writes the position.
  const own = { ...props, suppressHydrationWarning: true }
  const element = usePart(instance, 'indicator', own, 'span')
  if (!element) return null
  return (
    <React.Fragment>
      {element}
      {props.renderBeforeHydration && <PrehydrationScript script={script} />}
    </React.Fragment>
  )
}

export interface SegmentGroupRootState extends RadioGroupState {
  /**
   * The checked value, or `null` when nothing is checked.
   */
  value: unknown
  /**
   * The layout direction of the segments.
   */
  orientation: SegmentGroupOrientation
}

export interface SegmentGroupRootProps<Value = any> extends Omit<
  BaseUIComponentProps<'div', SegmentGroupRootState>,
  'value'
> {
  /**
   * The controlled value of the checked segment, or `null` for none.
   *
   * To render an uncontrolled segment group, use the `defaultValue` prop instead.
   */
  value?: Value | null | undefined
  /**
   * The uncontrolled value of the segment checked when the component is initially rendered, and
   * the value a form reset brings back.
   *
   * To render a controlled segment group, use the `value` prop instead.
   */
  defaultValue?: Value | null | undefined
  /**
   * Callback fired when the value changes.
   */
  onValueChange?:
    | ((value: Value, eventDetails: SegmentGroupRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: Value,
        eventDetails: ActionDetails<SegmentGroupRoot.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: SegmentGroupRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * The layout direction of the segments.
   * @default 'horizontal'
   */
  orientation?: SegmentGroupOrientation | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to check a different segment.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   * Useful when the segment group is rendered outside the form.
   */
  form?: string | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type SegmentGroupRootChangeEventReason = SegmentGroupChangeEventReason

export type SegmentGroupRootChangeEventDetails =
  BaseUIChangeEventDetails<SegmentGroupRoot.ChangeEventReason>

export namespace SegmentGroupRoot {
  export type State = SegmentGroupRootState
  export type Props<TValue = any> = SegmentGroupRootProps<TValue>
  export type ChangeEventReason = SegmentGroupRootChangeEventReason
  export type ChangeEventDetails = SegmentGroupRootChangeEventDetails
}

export interface SegmentGroupItemState extends RadioRootState {
  /**
   * The layout direction of the segments.
   */
  orientation: SegmentGroupOrientation
}

export interface SegmentGroupItemProps<Value = any>
  extends NonNativeButtonProps, Omit<BaseUIComponentProps<'span', SegmentGroupItemState>, 'value'> {
  /**
   * The unique identifying value of the segment in the group.
   */
  value: Value
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to check the segment.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export namespace SegmentGroupItem {
  export type State = SegmentGroupItemState
  export type Props<TValue = any> = SegmentGroupItemProps<TValue>
}

export interface SegmentGroupIndicatorState {
  /**
   * The checked value.
   */
  value: unknown
  /**
   * The layout direction of the segments.
   */
  orientation: SegmentGroupOrientation
  /**
   * The direction of the last move, `none` for the first measure and a resize.
   */
  activationDirection: SegmentIndicatorActivationDirection
  /**
   * Whether the current geometry comes from a resize, until the next animation frame.
   */
  resizing: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface SegmentGroupIndicatorProps extends BaseUIComponentProps<
  'span',
  SegmentGroupIndicatorState
> {
  /**
   * Whether to render itself before React hydrates.
   * This minimizes the time that the indicator isn't visible after server-side rendering.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace SegmentGroupIndicator {
  export type State = SegmentGroupIndicatorState
  export type Props = SegmentGroupIndicatorProps
}

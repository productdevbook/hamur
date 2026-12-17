import { Show, createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ActionDetails,
  SegmentGroupChangeEventDetails,
  SegmentGroupChangeEventReason,
  SegmentGroupOrientation,
  SegmentIndicatorActivationDirection,
} from '@hamur/ui-core'
import { segmentGroupIndicatorPrehydrationScript } from '@hamur/ui-dom'
import { radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import {
  segmentGroupItemPrimitive,
  segmentGroupItemTags,
  segmentGroupPrimitive,
  segmentGroupTags,
} from '@hamur/ui-dom/segment-group'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { LabelableRootContext, useLabelableContext } from '../internals/field'
import type { LabelableContext } from '../internals/field'
import { useIsHydrating } from '../internals/hydration'
import {
  createParts,
  instanceContext,
  usePart,
  useRootInstance,
  useSelect,
} from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { RefInput } from '../internals/refs'
import { radioParent } from '../radio/RadioRoot'
import type { RadioRootState } from '../radio/RadioRoot'
import { radioGroupField } from '../radio-group/RadioGroup'
import type { RadioGroupState } from '../radio-group/RadioGroup'

const RadioGroupInstance = instanceContext(radioGroupPrimitive)

// The group is the Field's control: an Item takes neither its control id nor its label.
function itemLabelable(labelable: LabelableContext): LabelableContext {
  return {
    controlId: undefined,
    registerControlId() {},
    resetControlId() {},
    labelId: undefined,
    setLabelId() {},
    setMessageIds() {},
    get messageIds() {
      return labelable.messageIds
    },
    getDescriptionProps: (descriptionProps) => labelable.getDescriptionProps(descriptionProps),
    addMessageId: (id) => labelable.addMessageId(id),
    subscribeUpdated: (listener) => labelable.subscribeUpdated(listener),
    get provided() {
      return labelable.provided
    },
  }
}

const parts = createParts(segmentGroupPrimitive, segmentGroupTags, radioGroupField)
const itemParts = createParts(segmentGroupItemPrimitive, segmentGroupItemTags, radioParent)

/**
 * Groups the segments of a single-choice bar and measures the checked one for the Indicator.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Segment Group](https://base-ui.com/react/components/segment-group)
 */
export function SegmentGroupRoot<Value = any>(props: SegmentGroupRootProps<Value>): JSX.Element {
  return createComponent(
    parts.Root,
    merge(props, {
      get hasValueChangeHandler() {
        return props.onValueChange !== undefined
      },
    }) as never,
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

export interface SegmentGroupRootProps<Value = any>
  extends
    PartProps<SegmentGroupRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value' | 'form'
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
    | ((value: Value, eventDetails: SegmentGroupRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: Value, eventDetails: ActionDetails<SegmentGroupRootChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: SegmentGroupRootChangeEventDetails) => void)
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
  inputRef?: RefInput<HTMLInputElement>
  id?: string | undefined
}

export type SegmentGroupRootChangeEventReason = SegmentGroupChangeEventReason
export type SegmentGroupRootChangeEventDetails = SegmentGroupChangeEventDetails

export namespace SegmentGroupRoot {
  export type State = SegmentGroupRootState
  export type Props<Value = any> = SegmentGroupRootProps<Value>
  export type ChangeEventReason = SegmentGroupRootChangeEventReason
  export type ChangeEventDetails = SegmentGroupRootChangeEventDetails
}

/**
 * A segment of the group: a radio with its text as its name.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Segment Group](https://base-ui.com/react/components/segment-group)
 */
export function SegmentGroupItem<Value = any>(props: SegmentGroupItemProps<Value>): JSX.Element {
  const group = useRootInstance(segmentGroupPrimitive, 'SegmentGroup')
  const labelable = itemLabelable(useLabelableContext())
  // The Item reaches the group as a Radio reaches its RadioGroup.
  return (
    <RadioGroupInstance value={group}>
      <LabelableRootContext value={labelable}>
        {createComponent(itemParts.Root, props as never)}
      </LabelableRootContext>
    </RadioGroupInstance>
  )
}

export interface SegmentGroupItemState extends RadioRootState {
  /**
   * The layout direction of the segments.
   */
  orientation: SegmentGroupOrientation
}

export interface SegmentGroupItemProps<Value = any>
  extends
    PartProps<SegmentGroupItemState>,
    Omit<
      JSX.HTMLAttributes<HTMLElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id'
    > {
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
  inputRef?: RefInput<HTMLInputElement>
  /**
   * The id of the input element.
   */
  id?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace SegmentGroupItem {
  export type State = SegmentGroupItemState
  export type Props<Value = any> = SegmentGroupItemProps<Value>
}

/**
 * A visual indicator that can be styled to match the position of the checked segment.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Segment Group](https://base-ui.com/react/components/segment-group)
 */
export function SegmentGroupIndicator(props: SegmentGroupIndicatorProps): JSX.Element {
  const instance = useRootInstance(segmentGroupPrimitive, 'SegmentGroup')
  const csp = useCSPContext()
  // The pre-hydration script renders on the server and stays through the hydration; it is
  // removed once the indicator has mounted.
  const hydrating = useIsHydrating()
  const checked = useSelect(instance, (state) => state.value != null)
  const script = () =>
    hydrating() && (props.renderBeforeHydration ?? false)
      ? segmentGroupIndicatorPrehydrationScript
      : undefined
  return (
    <>
      {usePart(instance, 'indicator', props as UsePartProps, 'span')}
      <Show when={checked() && script()}>
        <script nonce={csp().nonce} innerHTML={script()} />
      </Show>
    </>
  )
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

export interface SegmentGroupIndicatorProps
  extends
    PartProps<SegmentGroupIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to render itself before hydration.
   * This minimizes the time that the indicator isn't visible after server-side rendering.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace SegmentGroupIndicator {
  export type State = SegmentGroupIndicatorState
  export type Props = SegmentGroupIndicatorProps
}

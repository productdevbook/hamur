import { computed, provide, ref } from 'vue'
import type { ChangeEventDetails } from '@hamur/ui-core'
import type {
  RadioGroupActionState,
  SegmentGroupChangeEventReason,
  SegmentGroupOrientation,
  SegmentIndicatorActivationDirection,
} from '@hamur/ui-core'
import { radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import {
  segmentGroupIndicatorPrehydrationScript,
  segmentGroupItemPrimitive,
  segmentGroupItemTags,
  segmentGroupPrimitive,
  segmentGroupTags,
} from '@hamur/ui-dom'
import { LabelableKey, useLabelableContext } from '../internals'
import { usePrehydrationScript } from '../prehydration'
import { formControl } from '../primitive-form'
import { createParts, injectInstance, instanceKey } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { radioParent } from '../radio/radioParent'
import type { RadioRootState } from '../radio'
import { radioGroupParent } from '../radio-group/radioGroupParent'
import type { RadioGroupRootState } from '../radio-group'

export type SegmentGroupRootChangeEventReason = SegmentGroupChangeEventReason
export type SegmentGroupRootChangeEventDetails = ChangeEventDetails<SegmentGroupChangeEventReason>

export interface SegmentGroupRootState extends RadioGroupRootState, RadioGroupActionState {
  /** The checked value, or `null` when nothing is checked. */
  value: unknown
  /** The layout direction of the segments. */
  orientation: SegmentGroupOrientation
}

export interface SegmentGroupItemState extends RadioRootState {
  /** The layout direction of the segments. */
  orientation: SegmentGroupOrientation
}

export interface SegmentGroupIndicatorState extends RadioGroupActionState {
  /** The checked value. */
  value: unknown
  /** The layout direction of the segments. */
  orientation: SegmentGroupOrientation
  /** The direction of the last move, `none` for the first measure and a resize. */
  activationDirection: SegmentIndicatorActivationDirection
  /** Whether the current geometry comes from a resize, until the next animation frame. */
  resizing: boolean
}

const FIELD_DATA_ATTRIBUTES = {
  /** Present when the part is in a valid state (when wrapped in Field.Root). */
  valid: 'data-valid',
  /** Present when the part is in an invalid state (when wrapped in Field.Root). */
  invalid: 'data-invalid',
  /** Present when the part has been touched (when wrapped in Field.Root). */
  touched: 'data-touched',
  /** Present when the value has changed (when wrapped in Field.Root). */
  dirty: 'data-dirty',
  /** Present when a segment is checked (when wrapped in Field.Root). */
  filled: 'data-filled',
  /** Present when a segment is focused (when wrapped in Field.Root). */
  focused: 'data-focused',
} as const

export const SegmentGroupRootDataAttributes = {
  /** Indicates the layout direction of the segments. */
  orientation: 'data-orientation',
  /** Present when the segment group is disabled. */
  disabled: 'data-disabled',
  /** Present while a `valueChangeAction` run is pending or waiting. */
  pending: 'data-pending',
  ...FIELD_DATA_ATTRIBUTES,
} as const
export const SegmentGroupItemDataAttributes = {
  /** Indicates the layout direction of the segments. */
  orientation: 'data-orientation',
  /** Present when the segment is checked. */
  checked: 'data-checked',
  /** Present when the segment is not checked. */
  unchecked: 'data-unchecked',
  /** Present when the segment is disabled. */
  disabled: 'data-disabled',
  /** Present when the segment is readonly. */
  readonly: 'data-readonly',
  /** Present when the segment is required. */
  required: 'data-required',
  ...FIELD_DATA_ATTRIBUTES,
} as const
export const SegmentGroupIndicatorDataAttributes = {
  /** Indicates the layout direction of the segments. */
  orientation: 'data-orientation',
  /** Indicates the direction of the last move (based on the previously checked segment). */
  activationDirection: 'data-activation-direction',
  /** Present from a re-measure that is not a change of value until the next animation frame. */
  resizing: 'data-resizing',
  /** Present while a `valueChangeAction` run is pending or waiting. */
  pending: 'data-pending',
} as const
export const SegmentGroupIndicatorCssVars = {
  /** The distance from the left edge of the Root's padding box to the checked segment. */
  activeSegmentLeft: '--active-segment-left',
  /** The distance from the checked segment to the right edge of the Root's padding box. */
  activeSegmentRight: '--active-segment-right',
  /** The distance from the top edge of the Root's padding box to the checked segment. */
  activeSegmentTop: '--active-segment-top',
  /** The distance from the checked segment to the bottom edge of the Root's padding box. */
  activeSegmentBottom: '--active-segment-bottom',
  /** The width of the checked segment. */
  activeSegmentWidth: '--active-segment-width',
  /** The height of the checked segment. */
  activeSegmentHeight: '--active-segment-height',
} as const

const MISSING_ROOT =
  'Base UI: SegmentGroupRootContext is missing. SegmentGroup parts must be placed within ' +
  '<SegmentGroup.Root>.'

/**
 * The group is its Field's control, as RadioGroup, and the radios inside it reach it as a
 * RadioGroup's. The Field's label names the group: an Item takes neither its control id nor its
 * label id.
 */
const root: RootCapability = {
  ...radioGroupParent,
  before: (props, attrs) => () => ({
    hasValueChangeHandler: props.onValueChange != null || attrs['onUpdate:value'] != null,
  }),
  setup(instance, props, attrs, expose, sync) {
    const control = radioGroupParent.setup(instance, props, attrs, expose, sync)
    const labelable = useLabelableContext()
    provide(instanceKey(radioGroupPrimitive), instance)
    provide(LabelableKey, {
      ...labelable,
      controlId: computed(() => undefined),
      registerControlId() {},
      resetControlId() {},
      labelId: ref<string>(),
    })
    return control
  },
}

const item: RootCapability<{ inputRef?: unknown }> = {
  ...radioParent,
  props: { inputRef: formControl.props.inputRef },
  before() {
    if (!injectInstance(segmentGroupPrimitive)) throw new Error(MISSING_ROOT)
    return () => ({})
  },
}

/** The attributes the server's script and the first client render may disagree on. */
function allowMismatch(attrs: Record<string, unknown>) {
  return new Proxy(attrs, {
    get: (target, name, receiver) =>
      name === 'data-allow-mismatch' ? 'style,attribute' : Reflect.get(target, name, receiver),
    has: (target, name) => name === 'data-allow-mismatch' || Reflect.has(target, name),
    ownKeys: (target) => [...new Set([...Reflect.ownKeys(target), 'data-allow-mismatch'])],
    getOwnPropertyDescriptor: (target, name) =>
      name === 'data-allow-mismatch'
        ? { value: 'style,attribute', enumerable: true, configurable: true, writable: true }
        : Reflect.getOwnPropertyDescriptor(target, name),
  })
}

/** The Indicator renders the prehydration script after it, which positions it before hydration. */
const indicatorLife: PartLife = (_instance, props, attrs, element, expose) => {
  expose?.({
    get $el() {
      return element() ?? null
    },
  })
  const script = usePrehydrationScript(segmentGroupIndicatorPrehydrationScript)
  const withScript = props.renderBeforeHydration && script() != null
  return withScript ? { attrs: allowMismatch(attrs), after: () => [script()] } : undefined
}

const rootParts = createParts(segmentGroupPrimitive, segmentGroupTags, root, {
  indicator: indicatorLife,
})
const itemParts = createParts(segmentGroupItemPrimitive, segmentGroupItemTags, item)

/**
 * Groups the segments of a single-choice bar and measures the checked one for the Indicator.
 * Renders a `<div>` element.
 */
export const SegmentGroupRoot = rootParts.Root

/**
 * A segment of the group: a radio with its text as its name.
 * Renders a `<span>` element and a hidden `<input>` beside.
 */
export const SegmentGroupItem = itemParts.Root

/**
 * A visual indicator that can be styled to match the position of the checked segment.
 * Renders a `<span>` element.
 */
export const SegmentGroupIndicator = rootParts.Indicator

export const SegmentGroup = {
  Root: SegmentGroupRoot,
  Item: SegmentGroupItem,
  Indicator: SegmentGroupIndicator,
}

import {
  createTextVNode,
  defineComponent,
  h,
  inject,
  onMounted,
  onUpdated,
  provide,
  watch,
} from 'vue'
import type { InjectionKey } from 'vue'
import type {
  StepperActivationDirection,
  StepperChangeEventDetails,
  StepperChangeReason,
  StepperItemState,
  StepperLabels,
  StepperOrientation,
  StepperPanelState as CoreStepperPanelState,
  StepperPattern,
} from '@hamur/ui-core'
import type { StepperInitialFocus } from '@hamur/ui-dom'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import {
  getStepperItemInfo,
  getStepperTitleStateText,
  getStepperValueValues,
  stepperPrimitive,
  stepperTags,
} from '@hamur/ui-dom/stepper'
import type { StepperApi, StepperItemRef } from '@hamur/ui-dom/stepper'
import { CompositeRootKey } from '../composite'
import { useDirection } from '../direction'
import { useBaseUiId, useFormContext } from '../internals'
import type { TransitionStatus } from '../internals'
import { labelledLife } from '../labelledLife'
import { createParts, injectInstance, useOption } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { withoutAttrs } from '../primitive-form'
import { isServerRendering } from '../server'
import { resolveElementTarget } from '../useRender'

export type { StepperActivationDirection, StepperLabels, StepperOrientation, StepperPattern }

export interface StepperRootState {
  /** The orientation of the step list. */
  orientation: StepperOrientation
  /** The pattern of the stepper: a list of steps, or a tablist. */
  pattern: StepperPattern
  /** Whether a forward move validates the current step. */
  linear: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export interface StepperListState extends Pick<StepperRootState, 'orientation' | 'pattern'> {}
export type { StepperItemState }
export interface StepperTriggerState extends StepperItemState {}
export interface StepperIndicatorState extends StepperItemState {}
export interface StepperTitleState extends StepperItemState {}
export interface StepperDescriptionState extends StepperItemState {}
export interface StepperSeparatorState extends StepperItemState {}
export interface StepperPanelState extends CoreStepperPanelState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}
export interface StepperNavigationState {
  /** Whether the button cannot be used: at its bound, or when the stepper is disabled. */
  disabled: boolean
  /** The orientation of the step list. */
  orientation: StepperOrientation
}
export interface StepperPreviousState extends StepperNavigationState {}
export interface StepperNextState extends StepperNavigationState {}
export interface StepperValueState {}

export interface StepperValueValues {
  /** The current step's 1-based position. */
  index: number
  /** The number of steps. */
  count: number
  /** The current step's value. */
  value: any
  /** The current step's title. */
  title: string
}

export interface StepperRootActions {
  /** Moves to the next enabled step as Next does; returns whether the step changed. */
  next(): boolean
  /** Moves to the previous enabled step as Previous does; returns whether the step changed. */
  previous(): boolean
  /** Validates the current step without moving; returns whether it is valid. */
  validate(): boolean
}

export type StepperRootChangeEventReason = StepperChangeReason
export type StepperRootChangeEventDetails = StepperChangeEventDetails

/**
 * The element a Panel's `initialFocus` names: `true` for the Panel, `false` for none, a ref
 * (`{ current }`, a Vue `ref` or a component instance), or a function.
 */
export type StepperPanelInitialFocus =
  | boolean
  | { current: HTMLElement | null }
  | { value: unknown }
  | (() => boolean | HTMLElement | null | void)

export const StepperRootDataAttributes = {
  /** Indicates the orientation of the stepper. */
  orientation: 'data-orientation',
  /** Indicates the pattern of the stepper. */
  pattern: 'data-pattern',
  /** Present when a forward move validates the current step. */
  linear: 'data-linear',
  /** Present when the stepper is disabled. */
  disabled: 'data-disabled',
} as const

export const StepperItemDataAttributes = {
  /** The 0-based position of the step. */
  index: 'data-index',
  /** Present when the step is the current one. */
  current: 'data-current',
  /** Present when the step is completed. */
  completed: 'data-completed',
  /** Present when the step has errors. */
  invalid: 'data-invalid',
  /** Present when the step is optional. */
  optional: 'data-optional',
  /** Present when the step is disabled. */
  disabled: 'data-disabled',
  /** Present when the step cannot be reached yet. */
  unreachable: 'data-unreachable',
  /** Indicates the orientation of the stepper. */
  orientation: 'data-orientation',
} as const

export const StepperPanelDataAttributes = {
  /** The 0-based position of the panel's step. */
  index: 'data-index',
  /** Present when the panel is hidden. */
  hidden: 'data-hidden',
  /** Present when the panel's step is the current one. */
  current: 'data-current',
  /** Present when the panel's step is completed. */
  completed: 'data-completed',
  /** Present when the panel's step has errors. */
  invalid: 'data-invalid',
  /** Indicates the orientation of the stepper. */
  orientation: 'data-orientation',
  /** Indicates the direction of the last step change. */
  activationDirection: 'data-activation-direction',
  /** Present when the panel begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the panel is animating out. */
  endingStyle: 'data-ending-style',
} as const

const StepperItemKey: InjectionKey<StepperItemRef> = Symbol('StepperItem')

const OUTSIDE_ITEM =
  'Base UI: StepperItemContext is missing. Stepper.Trigger, Indicator, Title, Description ' +
  'and Separator must be placed within <Stepper.Item>.'
const OUTSIDE_ROOT =
  'Base UI: StepperRootContext is missing. Stepper parts must be placed within <Stepper.Root>.'

const selectVersion = (state: { version: number }) => state.version
const selectValue = (state: { value: unknown }) => state.value
const selectValues = (state: any, options: any) => getStepperValueValues(state, options)
const selectLink = (_: unknown, options: { pattern: string; getStepHref: unknown }) =>
  options.pattern === 'list' && options.getStepHref !== undefined

/**
 * The status region follows the Root, which renders again for what the parts read of the
 * controller (`version`, `value`) and calls `sync()` after every commit.
 */
const stepperRoot: RootCapability = {
  props: {},
  late: true,
  before() {
    const formRef = { current: useFormContext().form }
    return () => ({ formRef })
  },
  setup(instance, props, _attrs, expose) {
    const direction = useDirection()
    const version = useOption(instance, selectVersion)
    const value = useOption(instance, selectValue)
    const server = isServerRendering()
    const sync = () => (instance.api as unknown as StepperApi).sync()
    onMounted(sync)
    onUpdated(sync)
    watch(() => Object.values(props), sync, { flush: 'post' })
    let root: Element | undefined
    expose({
      get $el() {
        return root ?? null
      },
    })
    return {
      attrs(rest) {
        if (!server)
          (instance.api as unknown as RovingFocusRootApi).setRtl(direction.value === 'rtl')
        void version.value
        void value.value
        return rest
      },
      after: () => [h(parts.Status)],
      element: (element) => void (root = element),
    }
  },
}

const useItem = (strict: boolean) => {
  const item = inject(StepperItemKey, undefined)
  if (strict && !item) throw new Error(OUTSIDE_ITEM)
  return item
}

/** The part's `item` and `key`, which the primitive's parts take from the renderer. */
const owned = (props: Record<string, unknown>, item: StepperItemRef | undefined, key: string) =>
  new Proxy(props, {
    get: (target, name) =>
      name === 'item' ? item : name === 'partKey' ? key : target[name as string],
  })

const identified = (attrs: Record<string, unknown>, id: () => string | undefined) =>
  withoutAttrs(attrs, [], {
    get id() {
      return id()
    },
  })

/** An Item's `completed` and `invalid` are booleans: the bare attribute of a template is `''`. */
const booleanProp = (value: unknown) => (value === '' ? true : value)

const itemLife: PartLife = (_instance, props) => {
  const key = useBaseUiId().value
  const item: StepperItemRef = {
    get value() {
      return props.value
    },
    get disabled() {
      return props.disabled as boolean | undefined
    },
    get optional() {
      return props.optional as boolean | undefined
    },
  }
  provide(StepperItemKey, item)
  // Only the Trigger joins the tab list: a Menu.Trigger in the step would take the list's arrow keys.
  provide(CompositeRootKey, undefined)
  return {
    props: new Proxy(props, {
      get: (target, name) =>
        name === 'partKey'
          ? key
          : name === 'completed' || name === 'invalid'
            ? booleanProp(target[name])
            : target[name as string],
    }),
  }
}

const triggerLife: PartLife = (_instance, props, attrs) => {
  const item = useItem(false)
  const key = useBaseUiId().value
  const generated = useBaseUiId()
  return {
    props: owned(props, item, key),
    attrs: identified(
      attrs,
      () => (props.id as string | undefined) ?? (item ? generated.value : undefined),
    ),
  }
}
triggerLife.props = { id: String }

const indicatorLife: PartLife = (instance, props) => {
  const item = useItem(true)!
  const key = useBaseUiId().value
  return {
    props: owned(props, item, key),
    children:
      (slot) =>
      ({ state }) => {
        if (slot) return slot({ ...state, state } as never)
        const { index } = getStepperItemInfo(
          instance.state as never,
          instance.options as never,
          item,
        )
        return index >= 0 ? [createTextVNode(String(index + 1))] : []
      },
  }
}

const titleLife: PartLife = (instance, props, attrs) => {
  const item = useItem(true)!
  const key = useBaseUiId().value
  const generated = useBaseUiId()
  return {
    props: owned(props, item, key),
    attrs: identified(attrs, () => (props.id as string | undefined) ?? generated.value),
    children: (slot) => (args) => {
      const state = getStepperTitleStateText(
        instance.state as never,
        instance.options as never,
        item,
      )
      return [
        ...(slot?.(args) ?? []),
        ...(state
          ? [h(parts.TitleState, { partKey: `${key}-state` }, () => [createTextVNode(state)])]
          : []),
      ]
    },
  }
}
titleLife.props = { id: String }

const describedLife: PartLife = (_instance, props, attrs) => {
  const item = useItem(true)!
  const key = useBaseUiId().value
  const generated = useBaseUiId()
  return {
    props: owned(props, item, key),
    attrs: identified(attrs, () => (props.id as string | undefined) ?? generated.value),
  }
}
describedLife.props = { id: String }

const separatorLife: PartLife = (_instance, props) => ({
  props: owned(props, useItem(true), useBaseUiId().value),
})

const valueLife: PartLife = (instance) => {
  const view = useOption(instance, selectValues)
  return {
    children:
      (slot) =>
      ({ state }) => {
        const { values, text } = view.value
        return slot
          ? slot({ ...values, state } as never)
          : text == null
            ? []
            : [createTextVNode(text)]
      },
  }
}

/** A Panel's `initialFocus` also takes a Vue ref or a component instance. */
const initialFocusOf = (() => {
  const converted = new WeakMap<object, StepperInitialFocus>()
  return (source: unknown): StepperInitialFocus | undefined => {
    if (source == null || typeof source === 'boolean' || typeof source === 'function') {
      return source as undefined
    }
    let focus = converted.get(source as object)
    if (!focus) {
      focus = {
        get current() {
          return resolveElementTarget<HTMLElement | null>(source) ?? null
        },
      }
      converted.set(source as object, focus)
    }
    return focus
  }
})()

const panelLife: PartLife<{ initialFocus?: StepperPanelInitialFocus | undefined }> = (
  _instance,
  props,
  attrs,
) => {
  const key = useBaseUiId().value
  const generated = useBaseUiId()
  return {
    props: new Proxy(props, {
      get: (target, name) =>
        name === 'partKey'
          ? key
          : name === 'initialFocus'
            ? initialFocusOf(target.initialFocus)
            : target[name as string],
    }),
    attrs: identified(attrs, () => (props.id as string | undefined) ?? generated.value),
  }
}
panelLife.props = { id: String }

const parts = createParts(stepperPrimitive, stepperTags, stepperRoot, {
  list: labelledLife(),
  item: itemLife,
  trigger: triggerLife,
  link: triggerLife,
  indicator: indicatorLife,
  title: titleLife,
  description: describedLife,
  separator: separatorLife,
  panel: panelLife,
  value: valueLife,
})

/**
 * Groups all parts of the stepper: the steps of a process, their panels and the Previous and
 * Next buttons. Renders a `<div>` element, followed by the status region.
 */
export const StepperRoot = parts.Root

/**
 * The list of steps: an ordered list, or the tablist in `pattern="tabs"`.
 * Renders an `<ol>` element.
 */
export const StepperList = parts.List

/**
 * A step of the process: its Trigger, Indicator, Title, Description and Separator, and in
 * `pattern="list"` its Panel too. Renders an `<li>` element.
 */
export const StepperItem = parts.Item

type StepperTriggerComponent = new () => {
  $props: InstanceType<typeof parts.Trigger>['$props']
  $slots: InstanceType<typeof parts.Trigger>['$slots']
}

/**
 * Activates its step and is named by the step's Title: a button, a tab in `pattern="tabs"`, or
 * a link when the Root has `getStepHref`.
 * Renders a `<button>` element, or an `<a>` element with `getStepHref`.
 */
export const StepperTrigger: StepperTriggerComponent = /* @__PURE__ */ defineComponent({
  name: 'StepperTrigger',
  inheritAttrs: false,
  props: {
    /** Whether the component renders a native `<button>` element. @default true */
    nativeButton: { type: Boolean, default: undefined },
    /**
     * Whether the Trigger stays focusable while its step is disabled or cannot be reached, with
     * `aria-disabled`. When `false`, a disabled button gets the native `disabled` attribute.
     * @default true
     */
    focusableWhenDisabled: { type: Boolean, default: undefined },
    id: String,
    render: { type: null, default: undefined },
  },
  setup(props, { attrs, slots }) {
    const instance = injectInstance(stepperPrimitive)
    if (!instance) throw new Error(OUTSIDE_ROOT)
    const item = inject(StepperItemKey, undefined)
    const link = useOption(instance, selectLink)
    return () => h(item && link.value ? parts.Link : parts.Trigger, { ...attrs, ...props }, slots)
  },
})

/**
 * The step's marker, hidden from assistive technology. Shows the step's 1-based position unless
 * it has children. Renders a `<span>` element.
 */
export const StepperIndicator = parts.Indicator

/**
 * The step's name: it names the Trigger and the Panel, and ends with a visually hidden text of
 * the step's state (completed, error, optional). Renders a `<span>` element.
 */
export const StepperTitle = parts.Title

/** A description of the step, which describes its Trigger. Renders a `<span>` element. */
export const StepperDescription = parts.Description

/**
 * The line between steps, hidden from assistive technology and styled by its step's state.
 * Renders a `<div>` element.
 */
export const StepperSeparator = parts.Separator

/**
 * The content of a step, shown while it is current: a `group` in `pattern="list"`, a
 * `tabpanel` in `pattern="tabs"`, labelled by the step's Title. Renders a `<div>` element.
 */
export const StepperPanel = parts.Panel

/**
 * Goes to the previous enabled step, without validating. It is `aria-disabled`, not
 * `disabled`, at the first enabled step, so it keeps focus. Renders a `<button>` element.
 */
export const StepperPrevious = parts.Previous

/**
 * Goes to the next enabled step, validating the current one with `linear`. It is never a submit
 * button, and is `aria-disabled`, not `disabled`, at the last enabled step.
 * Renders a `<button>` element.
 */
export const StepperNext = parts.Next

/**
 * The current step's position as text: "Step 2 of 4". Plain text, not a live region. The default
 * slot, when given, is called with `{ index, count, value, title }`. Renders a `<span>` element.
 */
export const StepperValue = parts.Value

export const Stepper: {
  Root: typeof StepperRoot
  List: typeof StepperList
  Item: typeof StepperItem
  Trigger: typeof StepperTrigger
  Indicator: typeof StepperIndicator
  Title: typeof StepperTitle
  Description: typeof StepperDescription
  Separator: typeof StepperSeparator
  Panel: typeof StepperPanel
  Previous: typeof StepperPrevious
  Next: typeof StepperNext
  Value: typeof StepperValue
} = {
  Root: StepperRoot,
  List: StepperList,
  Item: StepperItem,
  Trigger: StepperTrigger,
  Indicator: StepperIndicator,
  Title: StepperTitle,
  Description: StepperDescription,
  Separator: StepperSeparator,
  Panel: StepperPanel,
  Previous: StepperPrevious,
  Next: StepperNext,
  Value: StepperValue,
}

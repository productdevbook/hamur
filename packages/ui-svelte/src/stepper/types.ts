import type { Snippet } from 'svelte'
import type {
  ChangeEventDetails,
  StepperActivationDirection,
  StepperChangeReason,
  StepperItemState as CoreStepperItemState,
  StepperLabels,
  StepperOrientation,
  StepperPanelState as CoreStepperPanelState,
  StepperPattern,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'
import type { TransitionStatus } from '../internals/internals.svelte'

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

export interface StepperRootActions {
  /** Moves to the next enabled step as Next does; returns whether the step changed. */
  next(): boolean
  /** Moves to the previous enabled step as Previous does; returns whether the step changed. */
  previous(): boolean
  /** Validates the current step without moving; returns whether it is valid. */
  validate(): boolean
}

export type StepperRootChangeEventReason = StepperChangeReason

export type StepperRootChangeEventDetails = ChangeEventDetails<StepperRootChangeEventReason> & {
  activationDirection: StepperActivationDirection
}

export interface StepperRootProps extends PartProps<StepperRootState> {
  /** The value of the current step. Use when controlled. */
  value?: any
  /**
   * The value of the step that is current when the stepper is first rendered.
   * Use when uncontrolled.
   * @default 0
   */
  defaultValue?: any
  /**
   * Event handler called before the current step changes. `eventDetails.cancel()` keeps the
   * step.
   */
  onValueChange?: ((value: any, eventDetails: StepperRootChangeEventDetails) => void) | undefined
  /**
   * The pattern of the stepper. `'list'`: a list of steps with `aria-current="step"`, each in the
   * Tab sequence. `'tabs'`: a tablist with one tab stop and arrow keys.
   * @default 'list'
   */
  pattern?: StepperPattern | undefined
  /**
   * Whether a forward move validates the current step and is refused while it is invalid, and a
   * later step can be reached only past completed, optional or disabled steps.
   * @default true
   */
  linear?: boolean | undefined
  /**
   * The orientation of the step list.
   * @default 'horizontal'
   */
  orientation?: StepperOrientation | undefined
  /**
   * `'tabs'` only: whether the arrow keys wrap at the ends of the list.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** `'list'` only: the `href` of each step. The Triggers render links. */
  getStepHref?: ((value: any) => string) | undefined
  /** A ref to move and validate from the app. */
  actionsRef?: { current: StepperRootActions | null } | undefined
  /**
   * The texts of the status region, the `Value` part and the state of each Title.
   * `{index}`, `{count}` and `{title}` are replaced; an empty text is not announced.
   */
  labels?: Partial<StepperLabels> | undefined
}

export interface StepperListState extends Pick<StepperRootState, 'orientation' | 'pattern'> {}

export interface StepperListProps extends PartProps<StepperListState> {}

export interface StepperItemState extends CoreStepperItemState {}

export interface StepperItemProps extends PartProps<StepperItemState> {
  /** The value of the step. The Root's `value` names the current step with it. */
  value: any
  /**
   * Whether the step cannot be activated. It keeps its place, number and count, and Next and
   * Previous skip it.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the step does not block reaching the steps after it.
   * @default false
   */
  optional?: boolean | undefined
  /** Whether the step is completed, overriding the state the Root tracks. */
  completed?: boolean | undefined
  /**
   * Whether the step has errors: it shows the error state and, with `linear`, refuses a forward
   * move out of or past it.
   */
  invalid?: boolean | undefined
  /** The step's name in announcements. Defaults to the Title's text, else the Trigger's. */
  label?: string | undefined
}

export interface StepperTriggerState extends StepperItemState {}

export interface StepperTriggerProps extends PartProps<StepperTriggerState> {
  /**
   * Whether the Trigger stays focusable while its step is disabled or cannot be reached, with
   * `aria-disabled`. When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface StepperLinkProps extends PartProps<StepperTriggerState> {}

export interface StepperIndicatorState extends StepperItemState {}

export interface StepperIndicatorProps extends PartProps<StepperIndicatorState> {}

export interface StepperTitleState extends StepperItemState {}

export interface StepperTitleProps extends PartProps<StepperTitleState> {
  id?: string | undefined
}

export interface StepperTitleStateProps extends PartProps<unknown> {}

export interface StepperDescriptionState extends StepperItemState {}

export interface StepperDescriptionProps extends PartProps<StepperDescriptionState> {
  id?: string | undefined
}

export interface StepperSeparatorState extends StepperItemState {}

export interface StepperSeparatorProps extends PartProps<StepperSeparatorState> {}

export interface StepperPanelState extends CoreStepperPanelState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface StepperPanelProps extends PartProps<StepperPanelState> {
  /** The value of the step this panel belongs to. */
  value: any
  /**
   * Whether to keep the element in the DOM while the step is not current, so its fields keep
   * their values and stay registered with the Form.
   * @default true
   */
  keepMounted?: boolean | undefined
  /**
   * The element to focus when a move made from inside the stepper shows this panel.
   *
   * - `true`: the panel itself.
   * - `false`: do not move focus.
   * - `{ current }`: the ref's element.
   * - `function`: return an element, `true` or `null` for the panel, or `false` to do nothing.
   * @default true
   */
  initialFocus?:
    | boolean
    | { current: HTMLElement | null }
    | (() => boolean | HTMLElement | null | void)
    | undefined
  id?: string | undefined
}

export interface StepperNextState {
  /**
   * Whether the button cannot be used: at the last enabled step, or when the stepper is disabled.
   */
  disabled: boolean
  /** The orientation of the step list. */
  orientation: StepperOrientation
}

export interface StepperNextProps extends PartProps<StepperNextState> {
  /**
   * Whether the button stays focusable while it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface StepperPreviousState {
  /**
   * Whether the button cannot be used: at the first enabled step, or when the stepper is disabled.
   */
  disabled: boolean
  /** The orientation of the step list. */
  orientation: StepperOrientation
}

export interface StepperPreviousProps extends PartProps<StepperPreviousState> {
  /**
   * Whether the button stays focusable while it is disabled, with `aria-disabled`.
   * When `false`, a disabled button gets the native `disabled` attribute.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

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

export interface StepperValueState {}

export interface StepperValueProps extends Pick<
  PartProps<StepperValueState>,
  'render' | 'class' | 'style' | 'ref'
> {
  /**
   * The text, or a snippet of the current step's position, the number of steps, its value and
   * its title.
   */
  children?: Snippet<[values: StepperValueValues]> | undefined
  [attribute: string]: unknown
}

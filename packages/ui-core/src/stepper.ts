import { formatPaginationLabel } from './pagination'
import { REASONS } from './events'
import type { ChangeEventDetails } from './events'
import type { Props, StateAttributesMapping } from './props'
import { getTabAriaProps, getTabPanelProps, getTabsListProps } from './tabs'
import type { TabsAutomaticChangeReason } from './tabs'

/**
 * The pure decisions of Stepper (`docs/design/log/stepper.md`): which steps can be reached, where
 * Next and Previous land, which step a move validates, the steps the Root tracks as completed,
 * the texts, and the ARIA and state of every part in the `'list'` and `'tabs'` patterns.
 */

export type StepperPattern = 'list' | 'tabs'

export type StepperOrientation = 'horizontal' | 'vertical'

export type StepperActivationDirection = 'forward' | 'backward' | 'none'

export type StepperUserChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.nextPress
  | typeof REASONS.previousPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.none

export type StepperChangeReason = StepperUserChangeReason | TabsAutomaticChangeReason

export type StepperChangeEventDetails = ChangeEventDetails<StepperChangeReason> & {
  activationDirection: StepperActivationDirection
}

/** A registered step, in document order. */
export interface StepperStep {
  value: any
  disabled: boolean
  optional: boolean
  /** The step's completed state: the Item's `completed`, else the tracked one. */
  completed: boolean
  /** The step's invalid state: the Item's `invalid`, or its last validation failed. */
  invalid: boolean
}

// ---------------------------------------------------------------------------------------------
// Moves
// ---------------------------------------------------------------------------------------------

/** The index of the step with `value` (`Object.is`), or -1. */
export function getStepperIndex(steps: readonly { value: any }[], value: any) {
  return steps.findIndex((step) => Object.is(step.value, value))
}

/**
 * Whether each step can be reached from the current one. A disabled step never can. With
 * `linear`, a later step can when every step between the current one and it is disabled, or
 * completed or optional without being invalid; an earlier step always can.
 */
export function getStepperReachability(options: {
  steps: readonly StepperStep[]
  current: number
  linear: boolean
}): boolean[] {
  const { steps, current, linear } = options
  const result: boolean[] = []
  let open = true
  for (let index = 0; index < steps.length; index += 1) {
    const step = steps[index]
    if (!linear || current < 0 || index <= current) {
      result.push(!step.disabled)
      continue
    }
    result.push(open && !step.disabled)
    if (!step.disabled && (step.invalid || !(step.completed || step.optional))) {
      open = false
    }
  }
  return result
}

/** The value of the next enabled step after `current`, or `undefined` at the last one. */
export function getStepperNextValue(steps: readonly StepperStep[], current: number) {
  for (let index = current + 1; index < steps.length; index += 1) {
    if (!steps[index].disabled) {
      return steps[index].value
    }
  }
  return undefined
}

/** The value of the previous enabled step before `current`, or `undefined` at the first one. */
export function getStepperPreviousValue(steps: readonly StepperStep[], current: number) {
  for (let index = Math.min(current, steps.length) - 1; index >= 0; index -= 1) {
    if (!steps[index].disabled) {
      return steps[index].value
    }
  }
  return undefined
}

export type StepperMoveCheck =
  | { allowed: false }
  | {
      allowed: true
      /** Whether the step being left is validated. */
      validate: boolean
      /** Whether a failed validation refuses the move. */
      blocking: boolean
      direction: StepperActivationDirection
    }

/**
 * Whether a user move from step `from` to step `to` may be tried, and how the step being left is
 * validated: in `linear`, a forward move validates and is refused when the step is invalid, a
 * backward move never validates; without `linear`, every move validates without blocking.
 */
export function getStepperMoveCheck(options: {
  steps: readonly StepperStep[]
  from: number
  to: number
  linear: boolean
}): StepperMoveCheck {
  const { steps, from, to, linear } = options
  const target = steps[to]
  if (!target || target.disabled || to === from) {
    return { allowed: false }
  }
  const direction = getStepperActivationDirection(from, to)
  if (!linear) {
    return { allowed: true, validate: from >= 0, blocking: false, direction }
  }
  if (from < 0 || to < from) {
    return { allowed: true, validate: false, blocking: false, direction }
  }
  if (!getStepperReachability({ steps, current: from, linear })[to]) {
    return { allowed: false }
  }
  return { allowed: true, validate: true, blocking: true, direction }
}

/** `forward` or `backward` from the positions of the two steps; `none` when either is missing. */
export function getStepperActivationDirection(
  from: number,
  to: number,
): StepperActivationDirection {
  if (from < 0 || to < 0 || from === to) {
    return 'none'
  }
  return to > from ? 'forward' : 'backward'
}

/**
 * The completed and invalid states the Root tracks, by step value. A step becomes completed when
 * a move leaves it after its validation passed and stops being completed when its validation
 * fails; in `linear` the steps before the initial value start completed.
 */
export class StepperCompletion {
  private completed: any[] = []
  private invalid: any[] = []
  private seeded = false

  isCompleted(value: any) {
    return this.completed.some((entry) => Object.is(entry, value))
  }

  isInvalid(value: any) {
    return this.invalid.some((entry) => Object.is(entry, value))
  }

  /** Marks the steps before the initial one completed, once, when the steps first register. */
  seed(values: readonly any[], current: number, linear: boolean) {
    if (this.seeded || values.length === 0) {
      return false
    }
    this.seeded = true
    if (!linear || current <= 0) {
      return false
    }
    this.completed = values.slice(0, current)
    return true
  }

  /** Records a validation of the step: valid clears its invalid state, invalid sets it. */
  setValidity(value: any, valid: boolean) {
    const wasInvalid = this.isInvalid(value)
    const wasCompleted = this.isCompleted(value)
    if (valid) {
      this.invalid = this.invalid.filter((entry) => !Object.is(entry, value))
    } else {
      if (!wasInvalid) {
        this.invalid = [...this.invalid, value]
      }
      this.completed = this.completed.filter((entry) => !Object.is(entry, value))
    }
    return wasInvalid !== this.isInvalid(value) || wasCompleted !== this.isCompleted(value)
  }

  /** Marks a step completed once a move left it after its validation passed. */
  complete(value: any) {
    if (this.isCompleted(value)) {
      return false
    }
    this.completed = [...this.completed, value]
    return true
  }

  /** Forgets the invalid state of a step (its Item's `invalid` turned `false`). */
  clearInvalid(value: any) {
    return this.setValidity(value, true)
  }
}

// ---------------------------------------------------------------------------------------------
// Texts
// ---------------------------------------------------------------------------------------------

export interface StepperLabels {
  /** Announced after a change made while focus is inside the Root. */
  status: string
  /** Announced when a forward move is refused and no control took focus. */
  blocked: string
  /** The `Value` part's text. */
  value: string
  /** Appended in `Title` for a completed step that is not invalid. */
  stateCompleted: string
  /** Appended in `Title` for an invalid step. */
  stateInvalid: string
  /** Appended in `Title`, after the other state, for an optional step. */
  stateOptional: string
}

export const DEFAULT_STEPPER_LABELS: StepperLabels = {
  status: 'Step {index} of {count}: {title}',
  blocked: '{title} has errors',
  value: 'Step {index} of {count}',
  stateCompleted: ', completed',
  stateInvalid: ', error',
  stateOptional: ', optional',
}

/** The texts with the given ones replacing the defaults. */
export function getStepperLabels(labels: Partial<StepperLabels> | undefined): StepperLabels {
  const result = { ...DEFAULT_STEPPER_LABELS }
  if (labels) {
    for (const key of Object.keys(labels) as (keyof StepperLabels)[]) {
      const value = labels[key]
      if (value !== undefined) {
        result[key] = value
      }
    }
  }
  return result
}

/** Replaces `{index}`, `{count}` and `{title}`; an unknown placeholder stays as written. */
export function formatStepperLabel(
  template: string,
  values: Record<string, number | string | null | undefined>,
) {
  return formatPaginationLabel(template, values)
}

/** The visually hidden text a Title appends: the invalid or completed state, then optional. */
export function getStepperStateText(
  labels: StepperLabels,
  state: { completed: boolean; invalid: boolean; optional: boolean },
) {
  let text = ''
  if (state.invalid) {
    text = labels.stateInvalid
  } else if (state.completed) {
    text = labels.stateCompleted
  }
  if (state.optional) {
    text += labels.stateOptional
  }
  return text
}

export type StepperAnnouncement =
  | { type: 'status'; index: number; count: number; title: string }
  | { type: 'blocked'; index: number; count: number; title: string }

/** The text of an announcement; `index` is 0-based and written 1-based. */
export function getStepperAnnouncement(labels: StepperLabels, announcement: StepperAnnouncement) {
  return formatStepperLabel(labels[announcement.type], {
    index: announcement.index + 1,
    count: announcement.count,
    title: announcement.title,
  })
}

/** The `Value` part's text; `index` is 0-based and written 1-based. */
export function getStepperValueText(
  labels: StepperLabels,
  values: { index: number; count: number; title: string },
) {
  return formatStepperLabel(labels.value, {
    index: values.index + 1,
    count: values.count,
    title: values.title,
  })
}

// ---------------------------------------------------------------------------------------------
// State and ARIA
// ---------------------------------------------------------------------------------------------

export interface StepperState {
  orientation: StepperOrientation
  pattern: StepperPattern
  linear: boolean
  disabled: boolean
}

export function getStepperState(options: StepperState): StepperState {
  return {
    orientation: options.orientation,
    pattern: options.pattern,
    linear: options.linear,
    disabled: options.disabled,
  }
}

export const stepperStateAttributes: StateAttributesMapping<StepperState> = {}

export interface StepperItemState {
  /** The step's 0-based position among the registered steps; -1 before it registers. */
  index: number
  current: boolean
  completed: boolean
  invalid: boolean
  optional: boolean
  disabled: boolean
  unreachable: boolean
  orientation: StepperOrientation
}

export function getStepperItemState(options: StepperItemState): StepperItemState {
  return {
    index: options.index,
    current: options.current,
    completed: options.completed,
    invalid: options.invalid,
    optional: options.optional,
    disabled: options.disabled,
    unreachable: options.unreachable,
    orientation: options.orientation,
  }
}

const indexAttribute = (index: number) => (index >= 0 ? { 'data-index': String(index) } : null)

export const stepperItemStateAttributes: StateAttributesMapping<StepperItemState> = {
  index: indexAttribute,
}

export interface StepperPanelState {
  index: number
  hidden: boolean
  current: boolean
  completed: boolean
  invalid: boolean
  orientation: StepperOrientation
  activationDirection: StepperActivationDirection
}

export const stepperPanelStateAttributes: StateAttributesMapping<StepperPanelState> = {
  index: indexAttribute,
  activationDirection: (direction) => ({ 'data-activation-direction': direction }),
}

/** The props of the List: an `ol`, a `tablist` in `'tabs'`. */
export function getStepperListProps(pattern: StepperPattern, orientation: StepperOrientation) {
  return pattern === 'tabs' ? getTabsListProps(orientation) : {}
}

/**
 * The props of an Item's `li`: `role="presentation"` in `'tabs'`; in `'list'`,
 * `aria-current="step"` on the current step until a Trigger inside it carries it.
 */
export function getStepperItemProps(options: {
  pattern: StepperPattern
  current: boolean
  hasTrigger: boolean
}): Props {
  if (options.pattern === 'tabs') {
    return { role: 'presentation' }
  }
  return { 'aria-current': options.current && !options.hasTrigger ? 'step' : undefined }
}

/** The ARIA of a Trigger, named by its Title and described by its Description. */
export function getStepperTriggerAriaProps(options: {
  pattern: StepperPattern
  id: string | undefined
  current: boolean
  panelId: string | undefined
  titleId: string | undefined
  descriptionId: string | undefined
}): Props {
  const named = {
    'aria-labelledby': options.titleId,
    'aria-describedby': options.descriptionId,
  }
  if (options.pattern === 'tabs') {
    return {
      ...getTabAriaProps({ id: options.id, active: options.current, panelId: options.panelId }),
      ...named,
    }
  }
  return { id: options.id, 'aria-current': options.current ? 'step' : undefined, ...named }
}

/**
 * The props of a Panel: Tabs' `tabpanel` in `'tabs'`, a `group` in `'list'`, labelled by its
 * step's Title; `hidden` while not current.
 */
export function getStepperPanelProps(options: {
  pattern: StepperPattern
  id: string | undefined
  titleId: string | undefined
  hidden: boolean
  current: boolean
}): Props {
  if (options.pattern === 'tabs') {
    return getTabPanelProps({
      id: options.id,
      correspondingTabId: options.titleId,
      hidden: options.hidden,
      open: options.current,
    })
  }
  return {
    id: options.id,
    role: 'group',
    'aria-labelledby': options.titleId,
    hidden: options.hidden,
    tabIndex: -1,
  }
}

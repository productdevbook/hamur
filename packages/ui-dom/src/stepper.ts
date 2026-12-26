import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  StepperCompletion,
  comesBeforeInSameTree,
  createChangeEventDetails,
  focusFirstInvalidWithin,
  getInvalidFieldsWithin,
  getStepperAnnouncement,
  getStepperIndex,
  getStepperMoveCheck,
  getStepperNextValue,
  getStepperPreviousValue,
  getStepperReachability,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  FormRegistry,
  Props,
  StepperActivationDirection,
  StepperAnnouncement,
  StepperChangeEventDetails,
  StepperChangeReason,
  StepperLabels,
  StepperPattern,
  StepperStep,
  StepperUserChangeReason,
} from '@hamur/ui-core'
import {
  TabsValueReconciler,
  getStepperLabels,
  getStepperStateText,
  getStepperValueText,
  styleToString,
} from '@hamur/ui-core'
import type { StepperOrientation } from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  keyed,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type { Behavior, Context, Keyed, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { Frame, Timeout, flushStyles } from './popups/timeout'
import { createAnimationsFinished } from './popups/animations'
import { LiveStatus } from './live-status'
import { isPaginationModifiedClick } from './pagination'
import { ACTIVE_COMPOSITE_ITEM } from './popups/compositeRoot'
import { rovingFocusRoot, rovingFocusSlots } from './roving-focus'
import type { RovingFocusRootApi } from './roving-focus'

/**
 * The DOM glue of Stepper: the registry of Items and Panels in document order, the move pipeline
 * (validation of the step being left, reachability, `onValueChange`, completion, focus and the
 * announcement), the submit reveal and the status region. The adapters hold `value` and render
 * what `getItemInfo` and `getPanelInfo` say.
 */

export interface StepperItemMeta {
  value: any
  disabled: boolean
  optional: boolean
  /** The Item's `completed`, overriding the tracked state when set. */
  completed: boolean | undefined
  /** The Item's `invalid`. */
  invalid: boolean | undefined
  /** The Item's `label`. */
  label: string | undefined
  titleId: string | undefined
  descriptionId: string | undefined
  /** The Title's text without its state text. */
  getTitleText(): string | undefined
  getTrigger(): HTMLElement | null
}

/** Dialog's `initialFocus` shape, without the interaction type. */
export type StepperInitialFocus =
  | boolean
  | { current: HTMLElement | null }
  | (() => boolean | HTMLElement | null | void)

export interface StepperPanelMeta {
  value: any
  id: string | undefined
  initialFocus: StepperInitialFocus
}

export interface StepperControllerParams {
  pattern: StepperPattern
  linear: boolean
  disabled: boolean
  labels: StepperLabels
  /** The form registry the Root reads: the nearest Form's, or the default one. */
  form: FormRegistry
  getValue(): any
  /** Calls `onValueChange` and commits unless canceled; returns whether the value changed. */
  commit(value: any, details: StepperChangeEventDetails): boolean
  onStateChange(): void
}

export interface StepperItemInfo {
  index: number
  count: number
  current: boolean
  completed: boolean
  invalid: boolean
  optional: boolean
  disabled: boolean
  unreachable: boolean
}

interface Entry<Meta> {
  element: HTMLElement
  getMeta: () => Meta
}

interface PendingFocus {
  value: any
  /** The control the submit reveal focuses instead of the Panel's target. */
  control?: HTMLElement | undefined
  report?: boolean | undefined
}

/** The step last asked for: what follows the move waits until the value is it. */
interface AskedStep {
  value: any
  direction: StepperActivationDirection
  /** The steps left with a passing validation, more than one when moves share a render. */
  passed: any[]
  focus: PendingFocus | null
  announce: boolean
  /** What had focus: focus the user has moved to another control since then stays there. */
  focused: Element | null
}

/**
 * The style of a Title's state text: hidden from view but inline, so it joins the Title's text in
 * the Trigger's name ("Address, completed"). A positioned element (`visuallyHidden`) is
 * block-level, and the name computation puts a space before it ("Address , completed").
 */
export const STEPPER_STATE_TEXT_STYLE = {
  clipPath: 'inset(50%)',
  whiteSpace: 'nowrap',
  fontSize: 0,
} as const

/** The event details of a step change. */
export function createStepperChangeDetails(
  reason: StepperChangeReason,
  event?: Event,
  trigger?: Element,
  activationDirection: StepperActivationDirection = 'none',
): StepperChangeEventDetails {
  return createChangeEventDetails(reason, event, trigger, {
    activationDirection,
  }) as StepperChangeEventDetails
}

const NATIVE_CONTROLS = 'input, select, textarea'

export class StepperController {
  private items = new Map<HTMLElement, Entry<StepperItemMeta>>()
  private panels = new Map<HTMLElement, Entry<StepperPanelMeta>>()
  private ordered: Entry<StepperItemMeta>[] = []
  private orderedRevision = -1
  private revision = 0
  private completion = new StepperCompletion()
  private status = new LiveStatus()
  private root: HTMLElement | null = null
  private form: HTMLFormElement | null = null
  private lastValue: any
  private hasLastValue = false
  private pendingFocus: PendingFocus | null = null
  private asked: AskedStep | null = null
  private direction: StepperActivationDirection = 'none'
  private validating = false
  private revealScheduled = false
  private caughtInvalid: HTMLElement[] = []
  private revealEvent: Event | undefined
  private itemInvalid = new Map<any, boolean | undefined>()
  /** The direction of the last change, for the Panels' `data-activation-direction`. */
  get activationDirection() {
    const { asked } = this
    return asked && Object.is(asked.value, this.getParams().getValue())
      ? asked.direction
      : this.direction
  }

  constructor(private readonly getParams: () => StepperControllerParams) {}

  /** Removes the listeners of the submit reveal. */
  dispose() {
    this.setRootElement(null)
  }

  // -------------------------------------------------------------------------------------------
  // Registry
  // -------------------------------------------------------------------------------------------

  registerItem = (element: HTMLElement, getMeta: () => StepperItemMeta) => {
    this.items.set(element, { element, getMeta })
    this.itemInvalid.set(getMeta().value, getMeta().invalid)
    this.invalidate()
    return () => {
      this.items.delete(element)
      this.invalidate()
    }
  }

  registerPanel = (element: HTMLElement, getMeta: () => StepperPanelMeta) => {
    this.panels.set(element, { element, getMeta })
    this.invalidate()
    return () => {
      this.panels.delete(element)
      this.invalidate()
    }
  }

  /** A mounted Item's or Panel's meta changed: read it again. */
  itemChanged() {
    for (const entry of this.items.values()) {
      const meta = entry.getMeta()
      const previous = this.itemInvalid.get(meta.value)
      if (previous === true && meta.invalid !== true) {
        this.completion.clearInvalid(meta.value)
      }
      this.itemInvalid.set(meta.value, meta.invalid)
    }
    this.invalidate()
  }

  private invalidate() {
    this.revision += 1
    this.notify()
  }

  private notify() {
    this.getParams().onStateChange()
  }

  private getOrdered() {
    if (this.orderedRevision === this.revision) {
      return this.ordered
    }
    const list = Array.from(this.items.values()).filter((entry) => entry.element.isConnected)
    list.sort((a, b) => (comesBeforeInSameTree(a.element, b.element) ? -1 : 1))
    this.ordered = list
    this.orderedRevision = this.revision
    return list
  }

  private seed() {
    const params = this.getParams()
    const ordered = this.getOrdered()
    const values = ordered.map((entry) => entry.getMeta().value)
    this.completion.seed(
      values,
      getStepperIndex(ordered.map(toValue), params.getValue()),
      params.linear,
    )
  }

  /** The registered steps in document order, with their completed and invalid states. */
  getSteps(): StepperStep[] {
    this.seed()
    return this.getOrdered().map((entry) => {
      const meta = entry.getMeta()
      return {
        value: meta.value,
        disabled: meta.disabled,
        optional: meta.optional,
        completed: meta.completed ?? this.completion.isCompleted(meta.value),
        invalid: meta.invalid === true || this.completion.isInvalid(meta.value),
      }
    })
  }

  /** The number of registered steps. */
  getCount() {
    return this.getOrdered().length
  }

  /** The 0-based position of the current step, or -1. */
  getCurrentIndex() {
    return getStepperIndex(this.getSteps(), this.getParams().getValue())
  }

  /** What an Item and its parts render. */
  getItemInfo(value: any, own: { disabled: boolean; optional: boolean }): StepperItemInfo {
    const params = this.getParams()
    const steps = this.getSteps()
    const index = getStepperIndex(steps, value)
    const current = Object.is(value, params.getValue())
    const step = steps[index]
    if (!step) {
      return {
        index,
        count: steps.length,
        current,
        completed: false,
        invalid: false,
        optional: own.optional,
        disabled: own.disabled || params.disabled,
        unreachable: false,
      }
    }
    const currentIndex = getStepperIndex(steps, params.getValue())
    const reachable = getStepperReachability({
      steps,
      current: currentIndex,
      linear: params.linear,
    })
    return {
      index,
      count: steps.length,
      current,
      completed: step.completed,
      invalid: step.invalid,
      optional: step.optional,
      disabled: step.disabled || params.disabled,
      unreachable: !step.disabled && !reachable[index],
    }
  }

  /** The Item's meta for a step, when one is registered. */
  getItemMeta(value: any) {
    return this.getOrdered()
      .find((entry) => Object.is(entry.getMeta().value, value))
      ?.getMeta()
  }

  /** The id of the mounted Panel of a step. */
  getPanelId(value: any) {
    return this.findPanel(value)?.getMeta().id
  }

  private findPanel(value: any) {
    for (const entry of this.panels.values()) {
      if (Object.is(entry.getMeta().value, value)) {
        return entry
      }
    }
    return undefined
  }

  /** The `{title}` of a step: its Item's `label`, else its Title's text, else its Trigger's. */
  getTitle(value: any) {
    const meta = this.getItemMeta(value)
    if (!meta) {
      return ''
    }
    return meta.label ?? meta.getTitleText() ?? meta.getTrigger()?.textContent ?? ''
  }

  /** The first registered Item element, which tells the fallback the steps were removed. */
  getFirstElement() {
    return this.getOrdered()[0]?.element
  }

  /** The current step's Trigger, which holds the tab stop in `'tabs'` once focus leaves. */
  getCurrentTrigger() {
    return this.getItemMeta(this.getParams().getValue())?.getTrigger() ?? null
  }

  // -------------------------------------------------------------------------------------------
  // Validation
  // -------------------------------------------------------------------------------------------

  private getNativeControls(panel: HTMLElement) {
    const fieldControls = new Set<Element>()
    for (const field of this.getParams().form.fields.values()) {
      if (field.controlRef.current) {
        fieldControls.add(field.controlRef.current)
      }
    }
    return Array.from(panel.querySelectorAll<HTMLElement>(NATIVE_CONTROLS)).filter(
      (control) =>
        !fieldControls.has(control) &&
        !control.matches(':disabled') &&
        control.getAttribute('aria-hidden') !== 'true' &&
        (control as HTMLInputElement).willValidate,
    )
  }

  /**
   * Validates a step: every Field whose control is inside its Panel is `validate()`d, every other
   * form control in it has `checkValidity()` run, and the Item's `invalid` counts.
   */
  private validateStep(value: any) {
    const params = this.getParams()
    const meta = this.getItemMeta(value)
    const panel = this.findPanel(value)?.element
    let invalidNative: HTMLElement[] = []
    let fieldsValid = true
    if (panel) {
      for (const field of Array.from(params.form.fields.values())) {
        const control = field.controlRef.current
        if (control && contains(panel, control)) {
          field.validate()
        }
      }
      fieldsValid = getInvalidFieldsWithin(params.form, panel).length === 0
      this.validating = true
      try {
        invalidNative = this.getNativeControls(panel).filter(
          (control) => !(control as HTMLInputElement).checkValidity(),
        )
      } finally {
        this.validating = false
      }
    }
    const valid = meta?.invalid !== true && fieldsValid && invalidNative.length === 0
    this.completion.setValidity(value, valid)
    return { valid, panel, invalidNative }
  }

  /** Focuses the first invalid control of a refused step, or announces that it has errors. */
  private refuse(value: any, panel: HTMLElement | undefined, invalidNative: HTMLElement[]) {
    const params = this.getParams()
    const focused = panel ? focusFirstInvalidWithin(params.form, panel, invalidNative) : null
    if (focused && invalidNative.includes(focused) && !this.isNoValidate()) {
      this.withoutReveal(() => (focused as HTMLInputElement).reportValidity())
    }
    if (!focused) {
      this.announce('blocked', value)
    }
    this.notify()
  }

  private isNoValidate() {
    const form = this.form ?? (this.root ? closest(this.root, 'form') : null)
    return !form || (form as HTMLFormElement).noValidate
  }

  private withoutReveal(run: () => void) {
    this.validating = true
    try {
      run()
    } finally {
      this.validating = false
    }
  }

  /** Validates the current step without moving; returns whether it is valid. */
  validate() {
    const value = this.getParams().getValue()
    const { valid } = this.validateStep(value)
    this.notify()
    return valid
  }

  // -------------------------------------------------------------------------------------------
  // Moves
  // -------------------------------------------------------------------------------------------

  /**
   * Moves to the step with `value`: validates the step being left as `getStepperMoveCheck` says,
   * then asks `onValueChange`. Completion, the direction, focus and the announcement follow once
   * the value is the new one (`syncValue`). Returns whether the step changed.
   */
  move(
    value: any,
    reason: StepperUserChangeReason,
    event?: Event,
    trigger?: HTMLElement | null,
  ): boolean {
    const params = this.getParams()
    if (params.disabled) {
      return false
    }
    const steps = this.getSteps()
    const fromValue = params.getValue()
    const from = getStepperIndex(steps, fromValue)
    const to = getStepperIndex(steps, value)
    const check = getStepperMoveCheck({ steps, from, to, linear: params.linear })
    if (!check.allowed) {
      return false
    }
    const doc = this.root ? ownerDocument(this.root) : null
    const focused = doc ? activeElement(doc) : null
    const focusInside = Boolean(this.root && focused && contains(this.root, focused))

    let passed = false
    if (check.validate) {
      const result = this.validateStep(fromValue)
      passed = result.valid
      if (!passed && check.blocking) {
        this.refuse(fromValue, result.panel, result.invalidNative)
        return false
      }
    }

    const details = createStepperChangeDetails(reason, event, trigger ?? undefined, check.direction)
    const triggerHoldsFocus = trigger != null && focused === trigger
    const { asked } = this
    const left = asked && Object.is(asked.value, fromValue) ? asked.passed : []
    const committed = this.ask(details, {
      value,
      direction: check.direction,
      passed: passed ? [...left, fromValue] : left,
      focus: focusInside && !triggerHoldsFocus ? { value } : null,
      announce: focusInside && !(params.pattern === 'tabs' && triggerHoldsFocus),
      focused,
    })
    if (!committed) {
      return false
    }
    this.notify()
    return true
  }

  private ask(details: StepperChangeEventDetails, asked: AskedStep) {
    const previous = this.asked
    // Set first, since an adapter may render (and sync) inside `commit`.
    this.asked = asked
    if (!this.getParams().commit(asked.value, details)) {
      this.asked = previous
      this.notify()
      return false
    }
    return true
  }

  /** Moves to the next enabled step (Next, `actionsRef.next()`). */
  next(reason: StepperUserChangeReason, event?: Event) {
    const steps = this.getSteps()
    const target = getStepperNextValue(steps, getStepperIndex(steps, this.getParams().getValue()))
    return target === undefined ? false : this.move(target, reason, event)
  }

  /** Moves to the previous enabled step (Previous, `actionsRef.previous()`). */
  previous(reason: StepperUserChangeReason, event?: Event) {
    const steps = this.getSteps()
    const target = getStepperPreviousValue(
      steps,
      getStepperIndex(steps, this.getParams().getValue()),
    )
    return target === undefined ? false : this.move(target, reason, event)
  }

  /** Whether Next (`'next'`) or Previous (`'previous'`) is at its bound or the Root is disabled. */
  isBoundDisabled(part: 'next' | 'previous') {
    const params = this.getParams()
    if (params.disabled) {
      return true
    }
    const steps = this.getSteps()
    const current = getStepperIndex(steps, params.getValue())
    const target =
      part === 'next'
        ? getStepperNextValue(steps, current)
        : getStepperPreviousValue(steps, current)
    return target === undefined
  }

  /** A value the adapter committed on its own (the automatic fallback): no focus, no text. */
  expectValue(value: any) {
    this.lastValue = value
    this.hasLastValue = true
    this.direction = 'none'
  }

  /**
   * Call after every commit with the current value, once the Panels rendered it: focuses the new
   * Panel's target after a move, and handles a controlled change made by the app.
   */
  syncValue(value: any) {
    if (!this.hasLastValue) {
      this.lastValue = value
      this.hasLastValue = true
      return
    }
    if (!Object.is(value, this.lastValue)) {
      const from = this.lastValue
      this.direction = getStepperActivationDirectionOf(this.getSteps(), from, value)
      this.lastValue = value
      const doc = this.root ? ownerDocument(this.root) : null
      const focused = doc ? activeElement(doc) : null
      const inside = Boolean(this.root && focused && contains(this.root, focused))
      const { asked } = this
      this.asked = null
      this.pendingFocus = null
      if (asked && Object.is(asked.value, value)) {
        for (const step of asked.passed) {
          if (!this.completion.isInvalid(step)) {
            this.completion.complete(step)
          }
        }
        const lost =
          !focused || focused === doc?.body || contains(this.findPanel(from)?.element, focused)
        if (lost || focused === asked.focused) {
          this.pendingFocus = asked.focus
        }
        if (asked.announce && (lost || inside)) {
          this.announce('status', value)
        }
      } else if (inside) {
        this.pendingFocus = { value }
        this.announce('status', value)
      }
      this.notify()
    }
    const pending = this.pendingFocus
    if (!pending || !Object.is(pending.value, value)) {
      return
    }
    this.pendingFocus = null
    if (pending.control) {
      pending.control.focus()
      if (pending.report && !this.isNoValidate()) {
        this.withoutReveal(() => (pending.control as HTMLInputElement).reportValidity())
      }
      return
    }
    const panel = this.findPanel(value)
    if (!panel) {
      return
    }
    const target = resolveInitialFocus(panel.getMeta().initialFocus, panel.element)
    target?.focus()
  }

  private announce(type: StepperAnnouncement['type'], value: any) {
    const steps = this.getSteps()
    const announcement: StepperAnnouncement = {
      type,
      index: getStepperIndex(steps, value),
      count: steps.length,
      title: this.getTitle(value),
    }
    this.status.announce(getStepperAnnouncement(this.getParams().labels, announcement))
  }

  // -------------------------------------------------------------------------------------------
  // Submit reveal
  // -------------------------------------------------------------------------------------------

  /** Registers the Root element: the `invalid` and `submit` listeners of the submit reveal. */
  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    if (this.root) {
      this.root.removeEventListener('invalid', this.handleInvalid, true)
    }
    if (this.form) {
      this.form.removeEventListener('submit', this.handleSubmit, true)
      this.form = null
    }
    this.root = element
    if (element) {
      element.addEventListener('invalid', this.handleInvalid, true)
      const form = closest(element, 'form') as HTMLFormElement | null
      if (form) {
        this.form = form
        form.addEventListener('submit', this.handleSubmit, true)
      }
    }
  }

  private handleInvalid = (event: Event) => {
    if (this.validating) {
      return
    }
    const target = getTarget(event) as HTMLElement | null
    if (target) {
      this.caughtInvalid.push(target)
    }
    this.scheduleReveal(event)
  }

  private handleSubmit = (event: Event) => {
    this.scheduleReveal(event)
  }

  private scheduleReveal(event: Event) {
    this.revealEvent ??= event
    if (this.revealScheduled) {
      return
    }
    this.revealScheduled = true
    queueMicrotask(() => {
      this.revealScheduled = false
      const caught = this.caughtInvalid
      const revealEvent = this.revealEvent
      this.caughtInvalid = []
      this.revealEvent = undefined
      this.reveal(caught, revealEvent)
    })
  }

  /**
   * After a refused submit: when the first invalid control inside the Root is in a step that is
   * not current, that step becomes current (reason `none`) and the control takes focus.
   */
  private reveal(caught: HTMLElement[], event: Event | undefined) {
    const root = this.root
    if (!root) {
      return
    }
    const params = this.getParams()
    const native = caught.filter((control) => contains(root, control))
    const controls = [...getInvalidFieldsWithin(params.form, root), ...native]
    if (controls.length === 0) {
      return
    }
    let first = controls[0]
    for (const control of controls) {
      if (comesBeforeInSameTree(control, first)) {
        first = control
      }
    }
    const stepOf = (control: HTMLElement) => {
      for (const entry of this.panels.values()) {
        if (contains(entry.element, control)) {
          return { found: true as const, value: entry.getMeta().value }
        }
      }
      return { found: false as const, value: undefined }
    }
    const target = stepOf(first)
    const current = params.getValue()
    if (!target.found || Object.is(target.value, current) || params.disabled) {
      return
    }
    const steps = this.getSteps()
    const to = getStepperIndex(steps, target.value)
    if (to < 0) {
      return
    }
    for (const control of controls) {
      const step = stepOf(control)
      if (step.found) {
        this.completion.setValidity(step.value, false)
      }
    }
    const details = createStepperChangeDetails(
      REASONS.none,
      event,
      undefined,
      getStepperActivationDirectionOf(steps, current, target.value),
    )
    const asked = {
      value: target.value,
      direction: details.activationDirection,
      passed: [],
      focus: { value: target.value, control: first, report: native.includes(first) },
      announce: false,
      focused: activeElement(ownerDocument(root)),
    }
    if (this.ask(details, asked)) {
      this.notify()
    }
  }

  // -------------------------------------------------------------------------------------------
  // Status region
  // -------------------------------------------------------------------------------------------

  setStatusElement(element: HTMLElement | null) {
    this.status.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.status.getStatusProps()
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  /** The development warnings of the registered parts; call after mount and each change. */
  checkParts(options: { listElement: HTMLElement | null; getStepHref: unknown }) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    checkStepperParts({
      pattern: this.getParams().pattern,
      value: this.getParams().getValue(),
      items: this.getOrdered().map((entry) => ({
        value: entry.getMeta().value,
        hasTrigger: entry.getMeta().getTrigger() != null,
      })),
      panels: Array.from(this.panels.values()).map((entry) => ({
        value: entry.getMeta().value,
        element: entry.element,
      })),
      listElement: options.listElement,
      getStepHref: options.getStepHref,
    })
  }
}

function toValue(entry: Entry<StepperItemMeta>) {
  return { value: entry.getMeta().value }
}

function getStepperActivationDirectionOf(
  steps: readonly StepperStep[],
  from: any,
  to: any,
): StepperActivationDirection {
  const a = getStepperIndex(steps, from)
  const b = getStepperIndex(steps, to)
  if (a < 0 || b < 0 || a === b) {
    return 'none'
  }
  return b > a ? 'forward' : 'backward'
}

/** The element a Panel's `initialFocus` names: the Panel itself for `true` and `null`. */
export function resolveInitialFocus(
  initialFocus: StepperInitialFocus,
  panel: HTMLElement,
): HTMLElement | null {
  if (typeof initialFocus === 'function') {
    const result = initialFocus()
    if (result === true || result === null) {
      return panel
    }
    return result || null
  }
  if (typeof initialFocus === 'boolean') {
    return initialFocus ? panel : null
  }
  return initialFocus.current
}

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

export interface StepperTriggerOptions {
  controller: StepperController
  pattern: StepperPattern
  value: any
  /** The step's `href` when the Root has `getStepHref`. */
  href: string | undefined
  current: boolean
  /** Disabled, unreachable, or the Root disabled. */
  blocked: boolean
}

export interface StepperTriggerResult {
  tag: 'a' | 'button'
  props: Props
}

/**
 * The element and handlers of a Trigger: a link in `'list'` with `getStepHref` (no `href` while
 * blocked), else a button. A press moves to the step; Enter and Space activate a tab on
 * `keydown`. A refused or canceled link press prevents the navigation.
 */
export function getStepperTriggerProps(options: StepperTriggerOptions): StepperTriggerResult {
  const { controller, pattern, value, current, blocked } = options
  const link = pattern === 'list' && options.href !== undefined
  const press = (event: Event, element: HTMLElement) => {
    if (blocked || current) {
      return false
    }
    return controller.move(value, REASONS.triggerPress, event, element)
  }
  const props: Props = {
    onClick(event: any) {
      const native = toNativeEvent(event) as MouseEvent
      if (link && !blocked && isPaginationModifiedClick(native)) {
        return
      }
      const moved = press(native, event.currentTarget as HTMLElement)
      if (link && !moved && !current) {
        native.preventDefault()
      }
    },
  }
  if (pattern === 'tabs') {
    props.onKeyDown = (event: any) => {
      const native = toNativeEvent(event) as KeyboardEvent
      if (native.key !== 'Enter' && native.key !== ' ') {
        return
      }
      native.preventDefault()
      press(native, event.currentTarget as HTMLElement)
    }
  }
  if (link) {
    if (blocked) {
      props.role = 'link'
      props['aria-disabled'] = 'true'
      props.tabIndex = 0
    } else {
      props.href = options.href
    }
  }
  return { tag: link ? 'a' : 'button', props }
}

/** The click handler of Next or Previous. */
export function getStepperNavigationProps(
  controller: StepperController,
  part: 'next' | 'previous',
): Props {
  return {
    onClick(event: any) {
      const native = toNativeEvent(event)
      if (part === 'next') {
        controller.next(REASONS.nextPress, native)
      } else {
        controller.previous(REASONS.previousPress, native)
      }
    },
  }
}

/**
 * Whether a key event on the List belongs to it: not from a portaled popup or a nested Stepper's
 * list, whose keys the List ignores.
 */
export function isStepperListKey(
  event: { target?: EventTarget | null; nativeEvent?: Event },
  list: HTMLElement | null,
) {
  const target = getTarget((event.nativeEvent ?? event) as Event) as Element | null
  if (!list || !target || !contains(list, target)) {
    return false
  }
  return closest(target, '[role="tablist"]') === list
}

/** Whether focus left the List, so the tab stop goes back to the current step. */
export function isStepperListFocusOut(
  event: { relatedTarget?: EventTarget | null; nativeEvent?: Event },
  list: HTMLElement | null,
) {
  const related = ((event.nativeEvent ?? event) as FocusEvent).relatedTarget as Element | null
  return !list || !related || !contains(list, related)
}

// ---------------------------------------------------------------------------------------------
// Development warnings
// ---------------------------------------------------------------------------------------------

const NAME_WARNING =
  'A Stepper list has no accessible name. Add `aria-label` or `aria-labelledby` to ' +
  '<Stepper.List> so screen readers can announce it.'

/** The development warning for a List without an accessible name, a tick after mount. */
export class StepperNameCheck {
  private timeout = new Timeout()

  /** Call after every commit with whatever names the List (aria-label, aria-labelledby). */
  check(accessibleName: unknown) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (accessibleName) {
      this.timeout.clear()
      return
    }
    this.timeout.start(0, () => warn(NAME_WARNING))
  }

  dispose() {
    this.timeout.clear()
  }
}

/** The development warnings of the registered parts (decisions file, Development warnings). */
export function checkStepperParts(options: {
  pattern: StepperPattern
  value: any
  items: { value: any; hasTrigger: boolean }[]
  panels: { value: any; element: HTMLElement }[]
  listElement: HTMLElement | null
  getStepHref: unknown
}) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  const { pattern, items, panels, listElement } = options
  if (pattern === 'tabs') {
    if (items.some((item) => !item.hasTrigger)) {
      warn(
        '<Stepper.Root pattern="tabs"> has a <Stepper.Item> without a <Stepper.Trigger>. In ' +
          'the tabs pattern each step is a tab, so a step without one cannot be reached or ' +
          'announced. Add a <Stepper.Trigger> to every <Stepper.Item>.',
      )
    }
    if (listElement && panels.some((panel) => contains(listElement, panel.element))) {
      warn(
        '<Stepper.Root pattern="tabs"> has a <Stepper.Panel> inside <Stepper.List>. A tablist ' +
          'can only hold tabs, so screen readers miss the panel. Render the Panels outside ' +
          'the List, or use pattern="list".',
      )
    }
    if (options.getStepHref != null) {
      warn(
        '<Stepper.Root pattern="tabs"> has `getStepHref`. A tab cannot be a link, so the ' +
          'Triggers stay buttons. Use pattern="list" for steps that are pages.',
      )
    }
  }
  const seen: any[] = []
  for (const item of items) {
    if (seen.some((value) => Object.is(value, item.value))) {
      warn(
        `<Stepper.Item> values must be unique; ${String(item.value)} is used twice. Steps ` +
          'with the same value are the same step, so one of them cannot be reached. Give each ' +
          'Item its own `value`.',
      )
      break
    }
    seen.push(item.value)
  }
  for (const panel of panels) {
    if (!items.some((item) => Object.is(item.value, panel.value))) {
      warn(
        `<Stepper.Panel value={${String(panel.value)}}> matches no <Stepper.Item>, so it is ` +
          'never shown. Give it the `value` of its step.',
      )
      break
    }
  }
  if (items.length > 0 && !items.some((item) => Object.is(item.value, options.value))) {
    warn(
      `<Stepper.Root> value ${String(options.value)} matches no <Stepper.Item>, so no step ` +
        'is current. Pass the `value` of one of the Items.',
    )
  }
}

/** The development warning for a Trigger rendered outside an Item. */
export function warnStepperTriggerOutsideItem() {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  warn(
    '<Stepper.Trigger> must be placed inside a <Stepper.Item>. It names and activates its ' +
      'step, so outside one it has no step to go to.',
  )
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const EMPTY_FORM: FormRegistry = { fields: new Map() }

const stepperOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<any, StepperChangeReason>({
    controlled: true,
    default: 0,
    reasons: [
      REASONS.triggerPress,
      REASONS.nextPress,
      REASONS.previousPress,
      REASONS.imperativeAction,
      REASONS.none,
      REASONS.initial,
      REASONS.disabled,
      REASONS.missing,
    ],
    doc: 'The value of the current step. Use when controlled.',
  }),
  pattern: /* @__PURE__ */ opt.enum(['list', 'tabs'] as const, {
    default: 'list',
    doc: "The pattern of the stepper. `'list'`: a list of steps with `aria-current=\"step\"`, each in the\nTab sequence. `'tabs'`: a tablist with one tab stop and arrow keys.",
  }),
  linear: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether a forward move validates the current step and is refused while it is invalid, and a\nlater step can be reached only past completed, optional or disabled steps.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
    default: 'horizontal',
    doc: 'The orientation of the step list.',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: "`'tabs'` only: whether the arrow keys wrap at the ends of the list.",
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  getStepHref: /* @__PURE__ */ opt.callback<(value: any) => string>({
    doc: "`'list'` only: the `href` of each step. The Triggers render links.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: StepperActions | null }>({
    doc: 'A ref to move and validate from the app.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<StepperLabels>>({
    doc: 'The texts of the status region, the `Value` part and the state of each Title.\n`{index}`, `{count}` and `{title}` are replaced; an empty text is not announced.',
  }),
  /** The nearest Form's registry, which the validation of a step reads. */
  formRef: /* @__PURE__ */ opt.value<{ current: FormRegistry }>({ internal: true }),
})

type StepperFlags = ResolvedOptions<typeof stepperOptions> & {
  readonly defaultValue?: unknown
}

export interface StepperActions {
  next(): boolean
  previous(): boolean
  validate(): boolean
}

/** The Item a part belongs to: its props, which the renderer passes from the Item's context. */
export interface StepperItemRef {
  value: any
  disabled?: boolean | undefined
  optional?: boolean | undefined
}

export interface StepperControllerBox {
  controller: StepperController | undefined
  read: () => { state: StepperView; options: StepperFlags }
  commit: (value: any, details: StepperChangeEventDetails) => boolean
  notify: () => void
  live: boolean
}

export interface StepperView {
  readonly value: any
  /** Bumped on each change of the controller's state, which the parts read. */
  readonly version: number
  readonly titleIds: ReadonlyMap<any, string>
  readonly descriptionIds: ReadonlyMap<any, string>
  readonly panelIds: ReadonlyMap<any, string>
  /** The steps whose Trigger is mounted: it carries `aria-current` from then on. */
  readonly triggers: ReadonlySet<any>
  readonly tabStop: Keyed<unknown>
  /** The keys of the Panels whose step left while their exit animations run. */
  readonly exiting: ReadonlySet<unknown>
  /** The step whose Panels start their enter transition, for one frame. */
  readonly entering: Keyed<unknown>
  readonly box: StepperControllerBox
}

const labelsCache = new WeakMap<object, StepperLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getStepperLabels(undefined)
const labelsOf = (labels: Partial<StepperLabels> | undefined) => {
  if (!labels) return DEFAULT_LABELS
  let merged = labelsCache.get(labels)
  if (!merged) labelsCache.set(labels, (merged = getStepperLabels(labels)))
  return merged
}

/** The instance's controller, made with its state so the server's render has one too. */
function controllerOf(state: StepperView, options: StepperFlags) {
  const { box } = state
  if (!box.live) box.read = () => ({ state, options })
  box.controller ??= new StepperController(() => {
    const current = box.read()
    return {
      pattern: current.options.pattern,
      linear: current.options.linear,
      disabled: current.options.disabled,
      labels: labelsOf(current.options.labels),
      form: current.options.formRef?.current ?? EMPTY_FORM,
      getValue: () => current.state.value,
      commit: (value, details) => box.commit(value, details),
      onStateChange: () => box.notify(),
    }
  })
  return box.controller
}

/** What the parts of a step render: its position and states, tracked on the controller's. */
export function getStepperItemInfo(
  state: StepperView,
  options: StepperFlags,
  item: StepperItemRef,
): StepperItemInfo {
  void state.version
  void state.value
  return controllerOf(state, options).getItemInfo(item.value, {
    disabled: item.disabled ?? false,
    optional: item.optional ?? false,
  })
}

/** The state of an Item and of its parts (`Stepper.Item.State`). */
export function getStepperItemPartState(
  state: StepperView,
  options: StepperFlags,
  item: StepperItemRef,
) {
  const info = getStepperItemInfo(state, options, item)
  return {
    index: info.index,
    current: info.current,
    completed: info.completed,
    invalid: info.invalid,
    optional: info.optional,
    disabled: info.disabled,
    unreachable: info.unreachable,
    orientation: options.orientation as StepperOrientation,
  }
}

/** The visually hidden text a Title ends with: the step's state (completed, error, optional). */
export const getStepperTitleStateText = (
  state: StepperView,
  options: StepperFlags,
  item: StepperItemRef,
) => getStepperStateText(labelsOf(options.labels), getStepperItemPartState(state, options, item))

/** The values of the Value part, and its default text (`null` while no step is current). */
export function getStepperValueValues(state: StepperView, options: StepperFlags) {
  void state.version
  const controller = controllerOf(state, options)
  const index = controller.getCurrentIndex()
  const values = {
    index: index + 1,
    count: controller.getCount(),
    value: state.value,
    title: controller.getTitle(state.value),
  }
  const text =
    index < 0
      ? null
      : getStepperValueText(labelsOf(options.labels), {
          index,
          count: values.count,
          title: values.title,
        })
  return { values, text }
}

export interface StepperApi {
  readonly controller: StepperController
  /** After every commit of the Root: the fallback of an uncontrolled value, focus and checks. */
  sync(): void
}

interface StepperInternalApi extends StepperApi {
  attachRoot(element: Element): () => void
  attachList(element: Element, props: () => Record<string, unknown>): () => void
  attachItem(element: Element, props: () => StepperItemPartProps): () => void
  attachTitle(element: Element, item: () => StepperItemRef): () => void
  attachDescription(element: Element, item: () => StepperItemRef): () => void
  attachTrigger(element: Element, item: () => StepperItemRef | undefined): () => void
  attachPanel(element: Element, props: () => StepperPanelPartProps): () => void
}

interface StepperItemPartProps extends StepperItemRef {
  completed?: boolean | undefined
  invalid?: boolean | undefined
  label?: string | undefined
}

interface StepperPanelPartProps {
  key?: unknown
  value: any
  initialFocus?: StepperInitialFocus | undefined
}

const withEntry = <K, V>(map: ReadonlyMap<K, V>, key: K, value: V | undefined) => {
  const next = new Map(map)
  if (value === undefined) next.delete(key)
  else next.set(key, value)
  return next
}

function createApi(context: Context<any, any>): StepperInternalApi {
  const state = context.state as StepperView
  const options = () => context.options as StepperFlags
  const { box } = state
  const controller = controllerOf(state, options())
  box.read = () => ({ state: context.state as StepperView, options: options() })
  box.live = true
  box.commit = (value, details) =>
    context.change(
      'value' as never,
      value as never,
      {
        reason: details.reason,
        event: details.event,
        shared: details as never,
      } as never,
    )
  box.notify = () => context.set('version', (context.state as StepperView).version + 1)

  const titleElements = new Map<any, Element>()
  const triggerElements = new Map<any, HTMLElement>()
  const roving = () => (context.instance.api as unknown as RovingFocusRootApi).roving
  let listElement: HTMLElement | null = null
  let reconciler: TabsValueReconciler | undefined

  const { instance } = context
  const frame = new Frame()
  const panelElements = new Set<Element>()
  let shown = state.value
  context.own(
    instance.watch((tracker) => {
      const { value } = instance.view(tracker).state as unknown as StepperView
      if (Object.is(value, shown)) return
      shown = value
      context.set('entering', value)
      frame.request(() => {
        // Resolve the starting style before it goes, or a renderer that removes it in a
        // microtask makes the enter transition start from nothing.
        for (const panel of panelElements)
          if (panel.hasAttribute('data-starting-style')) flushStyles(panel)
        if (Object.is((context.state as StepperView).entering.value, value))
          context.set('entering', undefined)
      })
    }),
  )
  context.own(() => frame.cancel())

  const setMap = (key: 'titleIds' | 'descriptionIds' | 'panelIds', value: any, id?: string) => {
    context.set(key, withEntry((context.state as StepperView)[key], value, id))
  }

  // The controller seeds a linear stepper's completed steps on its first read of them: what the
  // parts of the first pass register waits for the root's first commit, then lands in one batch.
  const held = new Set<() => void>()
  const holding = () => instance.host.env === 'browser' && !instance.committed
  if (holding()) {
    const stop = context.onCommit(() => {
      stop()
      const registers = [...held]
      held.clear()
      for (const register of registers) register()
    })
  }
  const atCommit =
    <A extends unknown[]>(attach: (...args: A) => () => void) =>
    (...args: A) => {
      if (!holding()) return attach(...args)
      let release: (() => void) | undefined
      const register = () => {
        release = attach(...args)
      }
      held.add(register)
      return () => {
        if (!held.delete(register)) release?.()
      }
    }

  return {
    controller,
    attachRoot(element) {
      controller.setRootElement(element as HTMLElement)
      const actions: StepperActions = {
        next: () => controller.next(REASONS.imperativeAction),
        previous: () => controller.previous(REASONS.imperativeAction),
        validate: () => controller.validate(),
      }
      const ref = options().actionsRef
      if (ref) ref.current = actions
      return () => {
        if (ref && ref.current === actions) ref.current = null
        controller.dispose()
      }
    },
    attachList(element, props) {
      listElement = element as HTMLElement
      const nameCheck = new StepperNameCheck()
      const check = () => nameCheck.check(props()['aria-labelledby'] ?? props()['aria-label'])
      check()
      return () => {
        nameCheck.dispose()
        if (listElement === element) listElement = null
      }
    },
    attachItem: atCommit((element: Element, props: () => StepperItemPartProps) => {
      const meta = (): StepperItemMeta => {
        const current = props()
        const view = context.state as StepperView
        return {
          value: current.value,
          disabled: current.disabled ?? false,
          optional: current.optional ?? false,
          completed: current.completed,
          invalid: current.invalid,
          label: current.label,
          titleId: view.titleIds.get(current.value),
          descriptionId: view.descriptionIds.get(current.value),
          getTitleText() {
            const title = titleElements.get(current.value)
            if (!title) return undefined
            const text = title.textContent ?? ''
            const stateText = getStepperTitleStateText(view, options(), current)
            return stateText && text.endsWith(stateText) ? text.slice(0, -stateText.length) : text
          },
          getTrigger: () => triggerElements.get(current.value) ?? null,
        }
      }
      return controller.registerItem(element as HTMLElement, meta)
    }),
    attachTitle: atCommit((element: Element, item: () => StepperItemRef) => {
      const { value } = item()
      titleElements.set(value, element)
      setMap('titleIds', value, element.id || undefined)
      controller.itemChanged()
      return () => {
        if (titleElements.get(value) === element) titleElements.delete(value)
        setMap('titleIds', value)
        controller.itemChanged()
      }
    }),
    attachDescription: atCommit((element: Element, item: () => StepperItemRef) => {
      const { value } = item()
      setMap('descriptionIds', value, element.id || undefined)
      controller.itemChanged()
      return () => {
        setMap('descriptionIds', value)
        controller.itemChanged()
      }
    }),
    attachTrigger: atCommit((element: Element, item: () => StepperItemRef | undefined) => {
      const owner = item()
      if (!owner) {
        warnStepperTriggerOutsideItem()
        return () => {}
      }
      const { value } = owner
      triggerElements.set(value, element as HTMLElement)
      context.set('triggers', new Set((context.state as StepperView).triggers).add(value))
      return () => {
        if (triggerElements.get(value) === element) triggerElements.delete(value)
        const next = new Set((context.state as StepperView).triggers)
        next.delete(value)
        context.set('triggers', next)
      }
    }),
    attachPanel: atCommit((element: Element, props: () => StepperPanelPartProps) => {
      const { value } = props()
      setMap('panelIds', value, element.id || undefined)
      const release = controller.registerPanel(element as HTMLElement, () => ({
        value: props().value,
        id: element.id || undefined,
        initialFocus: props().initialFocus ?? true,
      }))
      const exit = createAnimationsFinished({ getElement: () => element as HTMLElement })
      let abort: AbortController | undefined
      const isOpen = (view: StepperView) => panelOpen(view, options(), props())
      let open = isOpen(context.state as StepperView)
      const exiting = (add: boolean) => {
        const own = props().key
        const current = (context.state as StepperView).exiting
        if (current.has(own) === add) return
        const next = new Set(current)
        if (add) next.add(own)
        else next.delete(own)
        context.set('exiting', next)
      }
      const sync = (view: StepperView) => {
        const next = isOpen(view)
        if (next === open) return
        open = next
        abort?.abort()
        abort = undefined
        if (next) {
          exiting(false)
          return
        }
        exiting(true)
        const signal = (abort = new AbortController()).signal
        exit.run(() => exiting(false), signal)
      }
      panelElements.add(element)
      const stop = instance.watch((tracker) =>
        sync(instance.view(tracker).state as unknown as StepperView),
      )
      return () => {
        stop()
        abort?.abort()
        exit.cancel()
        exiting(false)
        panelElements.delete(element)
        release()
        setMap('panelIds', value)
      }
    }),
    sync() {
      const current = options()
      const view = context.state as StepperView
      if (listElement) controller.checkParts({ listElement, getStepHref: current.getStepHref })
      if (current.value === undefined) {
        reconciler ??= new TabsValueReconciler(
          current.defaultValue === undefined ? 0 : current.defaultValue,
          current.defaultValue !== undefined,
        )
        const steps = controller.getSteps()
        reconciler.reconcile(
          {
            value: view.value,
            tabCount: steps.length,
            firstTab: controller.getFirstElement(),
            selected: steps.find((step) => Object.is(step.value, view.value)),
            firstEnabledValue: steps.find((step) => !step.disabled)?.value,
          },
          {
            commit(fallback) {
              controller.expectValue(fallback)
              context.set('value', fallback)
            },
            notify(next, reason) {
              context.change(
                'value' as never,
                next as never,
                {
                  reason,
                  shared: createStepperChangeDetails(reason),
                } as never,
              )
            },
          },
        )
      }
      controller.syncValue((context.state as StepperView).value)
      if (current.pattern === 'tabs' && listElement) {
        const trigger = controller.getCurrentTrigger()
        const engine = roving()
        const index = trigger ? engine.indexOf(trigger) : -1
        if (index >= 0 && index !== engine.highlightedIndex) {
          const focused = activeElement(ownerDocument(listElement))
          if (!focused || !contains(listElement, focused)) engine.highlight(index)
        }
      }
    },
  }
}

const flag = (value: unknown) => (value ? '' : undefined)

/** The props of a part of an Item: its Item, from the renderer. */
export interface StepperPartOwner {
  item: StepperItemRef | undefined
  key?: unknown
}

const infoOf = (state: StepperView, options: StepperFlags, props: StepperPartOwner) =>
  props.item ? getStepperItemInfo(state, options, props.item) : undefined

type ItemOf = (props: any) => StepperItemRef | undefined

/** The data attributes of an Item and its parts; none outside an Item. */
const itemAttrsFor = (itemOf: ItemOf) => {
  const info = (state: StepperView, options: StepperFlags, props: unknown) => {
    const item = itemOf(props)
    return item ? getStepperItemInfo(state, options, item) : undefined
  }
  return {
    'data-index': (state: StepperView, options: StepperFlags, props: unknown) => {
      const index = info(state, options, props)?.index ?? -1
      return index >= 0 ? String(index) : undefined
    },
    'data-current': (state: StepperView, options: StepperFlags, props: unknown) =>
      flag(info(state, options, props)?.current),
    'data-completed': (state: StepperView, options: StepperFlags, props: unknown) =>
      flag(info(state, options, props)?.completed),
    'data-invalid': (state: StepperView, options: StepperFlags, props: unknown) =>
      flag(info(state, options, props)?.invalid),
    'data-optional': (state: StepperView, options: StepperFlags, props: unknown) =>
      flag(info(state, options, props)?.optional),
    'data-disabled': (state: StepperView, options: StepperFlags, props: unknown) =>
      flag(info(state, options, props)?.disabled),
    'data-unreachable': (state: StepperView, options: StepperFlags, props: unknown) =>
      flag(info(state, options, props)?.unreachable),
    'data-orientation': (_: StepperView, options: StepperFlags, props: unknown) =>
      itemOf(props) ? options.orientation : undefined,
  }
}

const itemAttrs = /* @__PURE__ */ itemAttrsFor((props: StepperPartOwner) => props.item)
const ITEM_ATTRIBUTES = Object.keys(itemAttrs)

const itemState = (state: StepperView, options: StepperFlags, props: StepperPartOwner) =>
  (props.item ? getStepperItemPartState(state, options, props.item) : undefined) as never

const itemProp = /* @__PURE__ */ opt.value<StepperItemRef>({ internal: true })

const isBlocked = (state: StepperView, options: StepperFlags, props: StepperPartOwner) => {
  const info = infoOf(state, options, props)
  return Boolean(info && (info.disabled || info.unreachable))
}

const nativeOf = (props: { nativeButton?: boolean }) => props.nativeButton ?? true
const focusableOf = (props: { focusableWhenDisabled?: boolean }) =>
  props.focusableWhenDisabled ?? true

/** `aria-disabled` while blocked: kept focusable, or not a native button. */
const ariaDisabled = (
  blocked: boolean,
  props: { nativeButton?: boolean; focusableWhenDisabled?: boolean },
) => (blocked && (focusableOf(props) || !nativeOf(props)) ? 'true' : undefined)

const isTabs = (options: StepperFlags) => options.pattern === 'tabs'

/** The `aria-current` a Trigger carries in `'list'`, once mounted. */
const triggerCurrent = (state: StepperView, options: StepperFlags, props: StepperPartOwner) =>
  !isTabs(options) &&
  props.item &&
  state.triggers.has(props.item.value) &&
  infoOf(state, options, props)?.current
    ? 'step'
    : undefined

const triggerNames = {
  'aria-labelledby': (state: StepperView, _: StepperFlags, props: StepperPartOwner) =>
    props.item ? state.titleIds.get(props.item.value) : undefined,
  'aria-describedby': (state: StepperView, _: StepperFlags, props: StepperPartOwner) =>
    props.item ? state.descriptionIds.get(props.item.value) : undefined,
}

const stateTextStyle = /* @__PURE__ */ styleToString(
  STEPPER_STATE_TEXT_STYLE as Record<string, unknown>,
)
const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

/** Keys from a portaled popup or a nested Stepper's list are not the List's. */
const listKeyGuard: Behavior = {
  name: 'stepperListKeys',
  slots: {
    list: {
      on: {
        keydown(event: Event, part: any) {
          if (isTabs(part.options) && !isStepperListKey(event, part.el)) {
            ;(event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented = true
          }
        },
      },
    },
  },
}

const NO_INDICES: number[] = []

/** A bound Next or Previous that stays focusable takes focus on press, as it does nothing. */
const keepBoundFocus = (part: 'next' | 'previous'): Behavior => ({
  name: `stepperKeepFocus.${part}`,
  slots: {
    [part]: {
      on: {
        pointerdown(event: Event, ctx: any) {
          if (focusableOf(ctx.props) && boundDisabled(ctx.state, ctx.options, part)) {
            ;(event as { baseUIHandlerPrevented?: boolean }).baseUIHandlerPrevented = true
          }
        },
      },
    },
  },
})

/**
 * Stepper as a primitive (01 · The primitive, `docs/design/log/stepper.md`): a root holding the
 * current step (`value`) whose moves, validation, completion, focus and announcements are
 * `StepperController`'s, one per instance; a List that is a roving focus group in `'tabs'`;
 * Items and their parts, which the renderer gives their Item through the internal `item` prop;
 * Panels shown while their step is current; Next, Previous and Value; and the `status` region
 * the renderer renders after the Root.
 */
export const stepperPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'stepper',
  options: stepperOptions,
  uses: [
    listKeyGuard,
    /* @__PURE__ */ keepBoundFocus('next'),
    /* @__PURE__ */ keepBoundFocus('previous'),
    /* @__PURE__ */ rovingFocusRoot({
      slot: 'list',
      enabled: (_: StepperView, options: StepperFlags) => isTabs(options),
      params: (_: StepperView, options: StepperFlags) => ({
        orientation: options.orientation,
        loopFocus: options.loopFocus,
        enableHomeAndEndKeys: true,
        disabledIndices: NO_INDICES,
      }),
    }),
    /* @__PURE__ */ rovingFocusSlots({
      slots: ['trigger'],
      roving: (_: StepperView, options: StepperFlags, api: Partial<RovingFocusRootApi>) =>
        isTabs(options) ? api.roving : undefined,
    }),
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: isBlocked,
      native: (_: unknown, props: { nativeButton?: boolean }) => nativeOf(props),
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        focusableOf(props),
    }),
    /* @__PURE__ */ pressable({
      slot: 'next',
      disabled: (state: StepperView, options: StepperFlags) =>
        boundDisabled(state, options, 'next'),
      native: (_: unknown, props: { nativeButton?: boolean }) => nativeOf(props),
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        focusableOf(props),
    }),
    /* @__PURE__ */ pressable({
      slot: 'previous',
      disabled: (state: StepperView, options: StepperFlags) =>
        boundDisabled(state, options, 'previous'),
      native: (_: unknown, props: { nativeButton?: boolean }) => nativeOf(props),
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        focusableOf(props),
    }),
  ],
  state: () => ({
    version: 0,
    titleIds: new Map() as ReadonlyMap<any, string>,
    descriptionIds: new Map() as ReadonlyMap<any, string>,
    panelIds: new Map() as ReadonlyMap<any, string>,
    triggers: new Set() as ReadonlySet<any>,
    exiting: new Set() as ReadonlySet<unknown>,
    entering: keyed<unknown>(undefined),
    box: {
      controller: undefined,
      read: () => ({}) as never,
      commit: () => false,
      notify: () => {},
      live: false,
    } as StepperControllerBox,
  }),
  api: (context) => createApi(context as never) as StepperApi,
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-orientation': (_, options) => options.orientation,
        'data-pattern': (_, options) => options.pattern,
        'data-linear': (_, options) => flag(options.linear),
        'data-disabled': (_, options) => flag(options.disabled),
      },
      bind: (el, part) => (part.api as unknown as StepperInternalApi).attachRoot(el),
      state: (_, options) => ({
        orientation: options.orientation,
        pattern: options.pattern,
        linear: options.linear,
        disabled: options.disabled,
      }),
    }),
    status: slot({
      attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', style: statusStyle },
      bind: (el, part) => {
        part.api.controller.setStatusElement(el as HTMLElement)
        return () => part.api.controller.setStatusElement(null)
      },
    }),
    list: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: (_, options) => (isTabs(options) ? 'tablist' : undefined),
        'aria-orientation': (_, options) =>
          isTabs(options) && options.orientation === 'vertical' ? 'vertical' : undefined,
        'aria-label': (_, __, props) => props['aria-label'],
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'data-orientation': (_, options) => options.orientation,
        'data-pattern': (_, options) => options.pattern,
      },
      on: {
        focusout(event, part) {
          if (
            !isTabs(part.options as StepperFlags) ||
            !isStepperListFocusOut(event, part.el as HTMLElement)
          )
            return
          const trigger = part.api.controller.getCurrentTrigger()
          if (trigger) (part.api as unknown as RovingFocusRootApi).roving.highlightElement(trigger)
        },
      },
      bind: (el, part) =>
        (part.api as unknown as StepperInternalApi).attachList(
          el,
          () => part.props as Record<string, unknown>,
        ),
      state: (_, options) => ({ orientation: options.orientation, pattern: options.pattern }),
    }),
    item: slot({
      props: {
        value: /* @__PURE__ */ opt.value<any>({
          required: true,
          doc: "The value of the step. The Root's `value` names the current step with it.",
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the step cannot be activated. It keeps its place, number and count, and Next and\nPrevious skip it.',
        }),
        optional: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the step does not block reaching the steps after it.',
        }),
        completed: /* @__PURE__ */ opt.value<boolean>({
          doc: 'Whether the step is completed, overriding the state the Root tracks.',
        }),
        invalid: /* @__PURE__ */ opt.value<boolean>({
          doc: 'Whether the step has errors: it shows the error state and, with `linear`, refuses a forward\nmove out of or past it.',
        }),
        label: /* @__PURE__ */ opt.string({
          doc: "The step's name in announcements. Defaults to the Title's text, else the Trigger's.",
        }),
      },
      attrs: {
        role: (_, options) => (isTabs(options) ? 'presentation' : undefined),
        'aria-current': (state, options, props) =>
          !isTabs(options) &&
          !state.triggers.has(props.value) &&
          getStepperItemInfo(state, options, props as StepperItemRef).current
            ? 'step'
            : undefined,
        ...itemAttrsFor((props: StepperItemRef) => props),
      },
      bind: (el, part) => {
        const api = part.api as unknown as StepperInternalApi
        const props = () => part.props as StepperItemPartProps
        const release = api.attachItem(el, props)
        const key = () => {
          const current = props()
          return [
            current.value,
            current.disabled,
            current.optional,
            current.completed,
            current.invalid,
            current.label,
          ]
        }
        let last = key()
        const stop = part.watchProps?.(() => {
          const next = key()
          if (next.every((value, index) => Object.is(value, last[index]))) return
          last = next
          api.controller.itemChanged()
        })
        return () => {
          stop?.()
          release()
        }
      },
      state: (state, options, props) =>
        getStepperItemPartState(state, options, props as StepperItemRef),
    }),
    trigger: slot({
      props: {
        item: itemProp,
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the Trigger stays focusable while its step is disabled or cannot be reached, with\n`aria-disabled`. When `false`, a disabled button gets the native `disabled` attribute.',
        }),
      },
      attrs: {
        role: (_, options, props) =>
          props.item && isTabs(options) ? 'tab' : nativeOf(props) ? undefined : 'button',
        'aria-selected': (state, options, props) =>
          props.item && isTabs(options)
            ? String(Boolean(infoOf(state, options, props)?.current))
            : undefined,
        'aria-controls': (state, options, props) =>
          props.item && isTabs(options) ? state.panelIds.get(props.item.value) : undefined,
        'aria-current': triggerCurrent,
        ...triggerNames,
        tabindex: (state, options, props) => {
          if (!props.item) return undefined
          if (isTabs(options)) {
            const stop = state.tabStop
            if (stop.value === undefined) return infoOf(state, options, props)?.current ? '0' : '-1'
            return stop.is(props.key) ? '0' : '-1'
          }
          return !nativeOf(props) && !focusableOf(props) && isBlocked(state, options, props)
            ? '-1'
            : '0'
        },
        'aria-disabled': (state, options, props) =>
          props.item ? ariaDisabled(isBlocked(state, options, props), props) : undefined,
        [ACTIVE_COMPOSITE_ITEM]: (state, options, props) =>
          props.item && isTabs(options) ? flag(infoOf(state, options, props)?.current) : undefined,
        ...itemAttrs,
      },
      on: {
        keydown(event, part) {
          const props = part.props as StepperPartOwner
          if (!props.item || !isTabs(part.options as StepperFlags)) return
          if (event.key !== 'Enter' && event.key !== ' ') return
          event.preventDefault()
          pressTrigger(part, event)
        },
      },
      press: (part, event) => pressTrigger(part, event),
      bind: (el, part) =>
        (part.api as unknown as StepperInternalApi).attachTrigger(
          el,
          () => (part.props as StepperPartOwner).item,
        ),
      state: itemState,
    }),
    link: slot({
      props: { item: itemProp },
      attrs: {
        href: (state, options, props) =>
          props.item && !isBlocked(state, options, props)
            ? options.getStepHref?.(props.item.value)
            : undefined,
        role: (state, options, props) => (isBlocked(state, options, props) ? 'link' : undefined),
        'aria-disabled': (state, options, props) =>
          isBlocked(state, options, props) ? 'true' : undefined,
        tabindex: (state, options, props) => (isBlocked(state, options, props) ? '0' : undefined),
        'aria-current': triggerCurrent,
        ...triggerNames,
        ...itemAttrs,
      },
      on: {
        click(event, part) {
          const props = part.props as StepperPartOwner
          if (!props.item) return
          const blocked = isBlocked(part.state as StepperView, part.options as StepperFlags, props)
          if (!blocked && isPaginationModifiedClick(event)) return
          const current = infoOf(
            part.state as StepperView,
            part.options as StepperFlags,
            props,
          )?.current
          const moved =
            !blocked &&
            !current &&
            part.api.controller.move(
              props.item.value,
              REASONS.triggerPress,
              event,
              part.el as HTMLElement,
            )
          if (!moved && !current) event.preventDefault()
        },
      },
      bind: (el, part) =>
        (part.api as unknown as StepperInternalApi).attachTrigger(
          el,
          () => (part.props as StepperPartOwner).item,
        ),
      state: itemState,
    }),
    indicator: slot({
      props: { item: itemProp },
      attrs: { 'aria-hidden': 'true', ...itemAttrs },
      state: itemState,
    }),
    title: slot({
      props: { item: itemProp },
      attrs: itemAttrs,
      bind: (el, part) =>
        (part.api as unknown as StepperInternalApi).attachTitle(
          el,
          () => (part.props as StepperPartOwner).item!,
        ),
      state: itemState,
    }),
    titleState: slot({
      attrs: { style: stateTextStyle },
    }),
    description: slot({
      props: { item: itemProp },
      attrs: itemAttrs,
      bind: (el, part) =>
        (part.api as unknown as StepperInternalApi).attachDescription(
          el,
          () => (part.props as StepperPartOwner).item!,
        ),
      state: itemState,
    }),
    separator: slot({
      props: { item: itemProp },
      attrs: { 'aria-hidden': 'true', ...itemAttrs },
      state: itemState,
    }),
    panel: slot({
      props: {
        value: /* @__PURE__ */ opt.value<any>({
          required: true,
          doc: 'The value of the step this panel belongs to.',
        }),
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether to keep the element in the DOM while the step is not current, so its fields keep\ntheir values and stay registered with the Form.',
        }),
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        initialFocus: /* @__PURE__ */ opt.value<StepperInitialFocus>({
          default: true,
          doc: 'The element to focus when a move made from inside the stepper shows this panel.\n\n- `true`: the panel itself.\n- `false`: do not move focus.\n- `RefObject`: the ref element.\n- `function`: return an element, `true` or `null` for the panel, or `false` to do nothing.',
        }),
      },
      attrs: {
        role: (_, options) => (isTabs(options) ? 'tabpanel' : 'group'),
        'aria-labelledby': (state, _, props) => state.titleIds.get(props.value),
        hidden: (state, options, props) => flag(!panelMounted(state, options, props)),
        tabindex: (state, options, props) =>
          isTabs(options) && panelOpen(state, options, props) ? '0' : '-1',
        inert: (state, options, props) => flag(!panelOpen(state, options, props)),
        'data-index': (state, options, props) => {
          const { index } = getStepperItemInfo(state, options, { value: props.value })
          return index >= 0 ? String(index) : undefined
        },
        'data-hidden': (state, options, props) => flag(!panelMounted(state, options, props)),
        'data-current': (state, options, props) => flag(panelOpen(state, options, props)),
        'data-completed': (state, options, props) =>
          flag(getStepperItemInfo(state, options, { value: props.value }).completed),
        'data-invalid': (state, options, props) =>
          flag(getStepperItemInfo(state, options, { value: props.value }).invalid),
        'data-orientation': (_, options) => options.orientation,
        'data-activation-direction': (state, options) => {
          void state.version
          return controllerOf(state, options).activationDirection
        },
        'data-starting-style': (state, options, props) =>
          flag(panelStatus(state, options, props) === 'starting'),
        'data-ending-style': (state, options, props) =>
          flag(panelStatus(state, options, props) === 'ending'),
      },
      present: (state, options, props) =>
        Boolean(props.keepMounted) || panelMounted(state, options, props),
      bind: (el, part) =>
        (part.api as unknown as StepperInternalApi).attachPanel(
          el,
          () => part.props as StepperPanelPartProps,
        ),
      state: (state, options, props) => {
        const info = getStepperItemInfo(state, options, { value: props.value })
        return {
          index: info.index,
          hidden: !panelMounted(state, options, props),
          current: info.current,
          completed: info.completed,
          invalid: info.invalid,
          orientation: options.orientation,
          activationDirection: controllerOf(state, options).activationDirection,
          transitionStatus: panelStatus(state, options, props),
        }
      },
    }),
    next: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the button stays focusable while it is disabled, with `aria-disabled`.\nWhen `false`, a disabled button gets the native `disabled` attribute.',
        }),
      },
      attrs: {
        'aria-disabled': (state, options, props) =>
          ariaDisabled(boundDisabled(state, options, 'next'), props),
        'data-disabled': (state, options) => flag(boundDisabled(state, options, 'next')),
        'data-orientation': (_, options) => options.orientation,
      },
      press: (part, event) => {
        part.api.controller.next(REASONS.nextPress, event)
      },
      state: (state, options) => ({
        disabled: boundDisabled(state, options, 'next'),
        orientation: options.orientation,
      }),
    }),
    previous: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the button stays focusable while it is disabled, with `aria-disabled`.\nWhen `false`, a disabled button gets the native `disabled` attribute.',
        }),
      },
      attrs: {
        'aria-disabled': (state, options, props) =>
          ariaDisabled(boundDisabled(state, options, 'previous'), props),
        'data-disabled': (state, options) => flag(boundDisabled(state, options, 'previous')),
        'data-orientation': (_, options) => options.orientation,
      },
      press: (part, event) => {
        part.api.controller.previous(REASONS.previousPress, event)
      },
      state: (state, options) => ({
        disabled: boundDisabled(state, options, 'previous'),
        orientation: options.orientation,
      }),
    }),
    value: slot({}),
  }),
})

/** Whether Next or Previous is at its bound, or the Root is disabled. */
const boundDisabled = (state: StepperView, options: StepperFlags, part: 'next' | 'previous') => {
  void state.version
  void state.value
  return controllerOf(state, options).isBoundDisabled(part)
}

/** Its step is current: read without the controller, which a bind must not seed early. */
const panelOpen = (state: StepperView, _: StepperFlags, props: { value: any }) =>
  Object.is(props.value, state.value)

/** Shown: its step is current, or it left and its exit animations still run. */
const panelMounted = (state: StepperView, options: StepperFlags, props: StepperPanelPartProps) =>
  panelOpen(state, options, props) || state.exiting.has(props.key)

/** The Panel's `transitionStatus`, as `useTransitionStatus` gave it. */
const panelStatus = (state: StepperView, options: StepperFlags, props: StepperPanelPartProps) => {
  if (!panelOpen(state, options, props)) return state.exiting.has(props.key) ? 'ending' : undefined
  return state.entering.is(props.value) ? 'starting' : undefined
}

function pressTrigger(part: any, event: Event) {
  const props = part.props as StepperPartOwner
  if (!props.item) return
  const info = infoOf(part.state, part.options, props)
  if (!info || info.disabled || info.unreachable || info.current) return
  part.api.controller.move(props.item.value, REASONS.triggerPress, event, part.el)
}

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const stepperTags = {
  root: 'div',
  status: 'div',
  list: 'ol',
  item: 'li',
  trigger: 'button',
  link: 'a',
  indicator: 'span',
  title: 'span',
  titleState: 'span',
  description: 'span',
  separator: 'div',
  panel: 'div',
  next: 'button',
  previous: 'button',
  value: 'span',
} as const

const ITEM_DOC_ATTRIBUTES = {
  'data-index': 'The 0-based position of the step.',
  'data-current': 'Present when the step is the current one.',
  'data-completed': 'Present when the step is completed.',
  'data-invalid': 'Present when the step has errors.',
  'data-optional': 'Present when the step is optional.',
  'data-disabled': 'Present when the step is disabled.',
  'data-unreachable': 'Present when the step cannot be reached yet.',
  'data-orientation': 'Indicates the orientation of the stepper.',
}

/** A part of an Item whose state attributes are not documented today. */
const itemChild = (slot: string, name: string, description: string, accepted?: string[]) => ({
  slot,
  export: `Stepper${name}`,
  description,
  attributes: {},
  internal: ITEM_ATTRIBUTES,
  accepted,
})

const createStepperDocs = () => ({
  component: 'Stepper',
  source: 'packages/ui-dom/src/stepper.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'StepperRoot',
      description:
        'Groups all parts of the stepper: the steps of a process, their panels and the Previous and\nNext buttons. Renders a `<div>` element, followed by the status region.',
      options: true,
      props: {
        value: { type: 'any' },
        defaultValue: {
          type: 'any',
          default: '0',
          description:
            'The value of the step that is current when the stepper is first rendered.\nUse when uncontrolled.',
        },
        onValueChange: {
          type: '((value: any, eventDetails: StepperRootChangeEventDetails) => void)',
          description:
            'Event handler called before the current step changes. `eventDetails.cancel()` keeps the\nstep.',
        },
        pattern: { type: 'StepperPattern' },
        orientation: { type: 'StepperOrientation' },
        getStepHref: { type: '((value: any) => string)' },
        actionsRef: { type: 'React.RefObject<StepperRootActions | null>' },
        labels: { type: 'Partial<StepperLabels>' },
      },
      attributes: {
        'data-orientation': 'Indicates the orientation of the stepper.',
        'data-pattern': 'Indicates the pattern of the stepper.',
        'data-linear': 'Present when a forward move validates the current step.',
        'data-disabled': 'Present when the stepper is disabled.',
      },
    },
    List: {
      slot: 'list',
      export: 'StepperList',
      description:
        'The list of steps: an ordered list, or the tablist in `pattern="tabs"`.\nRenders an `<ol>` element.',
      attributes: {},
      internal: ['data-orientation', 'data-pattern'],
    },
    Item: {
      slot: 'item',
      export: 'StepperItem',
      description:
        'A step of the process: its Trigger, Indicator, Title, Description and Separator, and in\n`pattern="list"` its Panel too.\nRenders an `<li>` element.',
      props: {
        value: { type: 'any' },
        completed: { type: 'boolean' },
        invalid: { type: 'boolean' },
      },
      attributes: ITEM_DOC_ATTRIBUTES,
    },
    Trigger: {
      ...itemChild(
        'trigger',
        'Trigger',
        'Activates its step and is named by the step\'s Title: a button, a tab in `pattern="tabs"`, or a\nlink when the Root has `getStepHref`.\nRenders a `<button>` element, or an `<a>` element with `getStepHref`.',
      ),
      internal: [...ITEM_ATTRIBUTES, ACTIVE_COMPOSITE_ITEM],
      accepted: ['id'],
    },
    Indicator: itemChild(
      'indicator',
      'Indicator',
      "The step's marker, hidden from assistive technology. Shows the step's 1-based position unless\nit has children.\nRenders a `<span>` element.",
    ),
    Title: itemChild(
      'title',
      'Title',
      "The step's name: it names the Trigger and the Panel, and ends with a visually hidden text of\nthe step's state (completed, error, optional).\nRenders a `<span>` element.",
      ['id'],
    ),
    Description: itemChild(
      'description',
      'Description',
      'A description of the step, which describes its Trigger.\nRenders a `<span>` element.',
      ['id'],
    ),
    Separator: itemChild(
      'separator',
      'Separator',
      "The line between steps, hidden from assistive technology and styled by its step's state.\nRenders a `<div>` element.",
    ),
    Panel: {
      slot: 'panel',
      export: 'StepperPanel',
      description:
        'The content of a step, shown while it is current: a `group` in `pattern="list"`, a `tabpanel`\nin `pattern="tabs"`, labelled by the step\'s Title.\nRenders a `<div>` element.',
      props: {
        value: { type: 'any' },
        initialFocus: {
          type: 'boolean | React.RefObject<HTMLElement | null> | (() => boolean | void | HTMLElement | null)',
        },
      },
      attributes: {
        'data-index': "The 0-based position of the panel's step.",
        'data-hidden': 'Present when the panel is hidden.',
        'data-current': "Present when the panel's step is the current one.",
        'data-completed': "Present when the panel's step is completed.",
        'data-invalid': "Present when the panel's step has errors.",
        'data-orientation': 'Indicates the orientation of the stepper.',
        'data-activation-direction': 'Indicates the direction of the last step change.',
        'data-starting-style': 'Present when the panel begins animating in.',
        'data-ending-style': 'Present when the panel is animating out.',
      },
      accepted: ['id'],
    },
    Next: {
      slot: 'next',
      export: 'StepperNext',
      description:
        'Goes to the next enabled step, validating the current one with `linear`. It is never a submit\nbutton, and is `aria-disabled`, not `disabled`, at the last enabled step.\nRenders a `<button>` element.',
      attributes: {},
      internal: ['data-disabled', 'data-orientation'],
    },
    Previous: {
      slot: 'previous',
      export: 'StepperPrevious',
      description:
        'Goes to the previous enabled step, without validating. It is `aria-disabled`, not\n`disabled`, at the first enabled step, so it keeps focus.\nRenders a `<button>` element.',
      attributes: {},
      internal: ['data-disabled', 'data-orientation'],
    },
    Value: {
      slot: 'value',
      export: 'StepperValue',
      description:
        'The current step\'s position as text: "Step 2 of 4". Plain text, not a live region.\nRenders a `<span>` element.',
      props: {
        children: {
          type: 'React.ReactNode | ((values: StepperValueValues) => React.ReactNode)',
          description:
            "The text, or a function of the current step's position, the number of steps, its value and\nits title.",
        },
      },
      attributes: {},
    },
  },
})

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const stepperDocs = /* @__PURE__ */ createStepperDocs()

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const stepperSamples = {
  value: ['address', 'payment'],
  defaultValue: [undefined, 'shipping', 'nowhere'],
}

const stepperSteps = ['address', 'shipping', 'payment']

const stepperPanel = (step: string, when: string): PartNode => ({
  part: 'Panel',
  when,
  props: { value: step },
  bind: { keepMounted: 'keepMounted' },
  children: [step, ' form'],
})

export const stepperTree: PartTree = {
  component: 'Stepper',
  root: {
    part: 'Root',
    options: true,
    bind: { value: 'value', pattern: 'pattern' },
    handlers: { onValueChange: 'value?' },
    calls: { getStepHref: { template: '/checkout/$0', when: 'href' } },
    children: [
      {
        part: 'List',
        props: { 'aria-label': 'Checkout' },
        children: stepperSteps.map((step, index): PartNode => ({
          part: 'Item',
          props: { value: step },
          bind: {
            ...(index === 0 ? { completed: { when: 'completed', value: true } } : {}),
            ...(index === 1 ? { invalid: { when: 'invalid', value: true } } : {}),
          },
          children: [
            {
              part: 'Trigger',
              children: [
                { part: 'Indicator' },
                { part: 'Title', children: [step] },
                ...(index === 1
                  ? [{ part: 'Description', children: ['Where it goes'] } as PartNode]
                  : []),
              ],
            },
            ...(index < stepperSteps.length - 1 ? [{ part: 'Separator' } as PartNode] : []),
            stepperPanel(step, '!pattern=tabs'),
          ],
        })),
      },
      ...stepperSteps.map((step) => stepperPanel(step, 'pattern=tabs')),
      { part: 'Previous', children: ['Back'] },
      { part: 'Next', children: ['Continue'] },
      { part: 'Value' },
    ],
  },
}

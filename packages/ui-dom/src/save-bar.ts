import {
  LIVE_ANNOUNCER_CLEAR_DELAY,
  REASONS,
  SAVE_BAR_DEFAULTS,
  SAVE_BAR_DIRTY_DELAY,
  SAVE_BAR_INITIAL_STATE,
  SAVE_BAR_NESTED_STATUS_WARNING,
  SAVE_BAR_STATUS_WARNING,
  STICKY_AVAILABLE_HEIGHT,
  STICKY_OFFSET,
  comesBeforeInSameTree,
  createChangeEventDetails,
  createGenericEventDetails,
  errorFollowers,
  getInvalidFieldsWithin,
  getSaveBarFormWarning,
  getSaveBarLabels,
  getSaveBarStatus,
  isSaveBarShown,
  mergeSaveBarValues,
  reduceSaveBar,
} from '@hamur/ui-core'
import type {
  FormErrors,
  SaveBarActionEventDetails,
  SaveBarActions,
  SaveBarDirtyChangeEventDetails,
  SaveBarEvent,
  SaveBarLabels,
  SaveBarReason,
  SaveBarSaveEventDetails,
  SaveBarSaveResult,
  SaveBarState,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { FormBaseline } from './form-baseline'
import { getOwnerForm, watchFormControls } from './form-controls'
import { getFormOwner } from './form-owner'
import type { FormOwner, FormPhase } from './form-owner'
import { registerHotkey } from './hotkeys'
import { LiveStatus } from './live-status'
import { getFirstTabbableElement } from './popups/focusScope'
import { Frame, Timeout } from './popups/timeout'
import { addStickyLayer } from './sticky-layers'
import type { StickyLayer } from './sticky-layers'
import { focusWithTabIndex, isFocused } from './temporary-focus'

export type SaveBarForm = string | HTMLFormElement | null | undefined

const saveBarOptions = /* @__PURE__ */ defineOptions({
  forms: /* @__PURE__ */ opt.value<readonly SaveBarForm[] | undefined>({
    doc: 'The forms to track: the `id` of each `<form>`, or the element.',
  }),
  dirty: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether there are unsaved changes no form holds, such as a new order of a list. The changes of\n`forms` count beside it.',
  }),
  saveAction: /* @__PURE__ */ opt.value<
    | ((
        values: Record<string, any>,
        eventDetails: SaveBarSaveEventDetails,
      ) => void | SaveBarSaveResult | Promise<void | SaveBarSaveResult>)
    | undefined
  >({
    doc: 'Saves the values of every form in one call. A rejection or returned `errors` keep the changes\nunsaved. Without it each form with changes is submitted.',
  }),
  onActionError: /* @__PURE__ */ opt.callback<
    (error: unknown, eventDetails: SaveBarSaveEventDetails) => void
  >({
    doc: 'Event handler called when `saveAction` throws or rejects. Without it the error is reported to\nthe page.',
  }),
  onDiscard: /* @__PURE__ */ opt.callback<(eventDetails: SaveBarActionEventDetails) => void>({
    doc: 'Event handler called after the forms were reset, to put back the values the app holds and the\nfields that were added, removed or mounted again. It is not called when a form refused its reset.',
  }),
  onDirtyChange: /* @__PURE__ */ opt.callback<
    (dirty: boolean, eventDetails: SaveBarDirtyChangeEventDetails) => void
  >({
    doc: 'Event handler called when there are unsaved changes and when there are none again.',
  }),
  guard: /* @__PURE__ */ opt.boolean({
    default: SAVE_BAR_DEFAULTS.guard,
    doc: "Whether the browser asks before the page is left with unsaved changes. A navigation of a client\nrouter is the app's to stop.",
  }),
  hotkey: /* @__PURE__ */ opt.value<string | false>({
    default: SAVE_BAR_DEFAULTS.hotkey,
    doc: 'The hotkey that saves, or `false` for none.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<SaveBarLabels>>({
    doc: 'The name of the Bar and the announced texts, in English by default. An empty text announces\nnothing.',
  }),
  hydrating: /* @__PURE__ */ opt.boolean({
    default: false,
    internal: true,
    doc: "Whether the first render is the server's or its hydration: a value unlike its default is then\none the user typed before.",
  }),
})

export type SaveBarOptions = ResolvedOptions<typeof saveBarOptions>

export interface SaveBarView extends SaveBarState {
  readonly stuck: boolean
  readonly offset: number | null
  readonly availableHeight: number | null
}

export interface SaveBarApi extends SaveBarActions {
  pressSave(event: Event): void
  pressDiscard(event: Event): void
  attachBar(element: HTMLElement): () => void
  attachStatus(element: HTMLElement): () => void
  attachSave(element: HTMLElement): () => void
  attachDiscard(element: HTMLElement): () => void
}

const ERRORS_TIMEOUT = 100
/** The properties whose transition moves the Bar over other content. */
const MOVES = /^(translate|transform|top|bottom|inset|margin|height)/

interface Tracked {
  readonly form: HTMLFormElement
  readonly baseline: FormBaseline
  owner: FormOwner | undefined
  readonly stops: (() => void)[]
}

interface Discard {
  readonly reason: SaveBarReason
  readonly event: Event
  /** The forms whose reset has not finished. */
  readonly forms: Set<HTMLFormElement>
  isRefused: boolean
}

type Outcome = 'running' | 'success' | 'failure'

interface Submission {
  readonly commit: () => void
  outcome: Outcome
  hasErrors: boolean
  errorsShown: boolean
}

interface Run {
  readonly own: boolean
  /** While its forms are being submitted, so that a first quick answer does not end it. */
  submitting: boolean
  readonly submissions: Map<Tracked, Submission>
  readonly releases: (() => void)[]
  readonly promise: Promise<boolean>
  readonly resolve: (saved: boolean) => void
}

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  value != null && typeof (value as { then?: unknown }).then === 'function'

function focusField(element: HTMLElement) {
  element.focus()
  const { HTMLInputElement } = ownerWindow(element) as Window & typeof globalThis
  if (element instanceof HTMLInputElement) element.select()
}

const firstOf = (elements: readonly HTMLElement[]) =>
  elements.reduce<HTMLElement | null>(
    (first, element) => (!first || comesBeforeInSameTree(element, first) ? element : first),
    null,
  )

const invalidFields = ({ form, owner }: Tracked) =>
  owner ? getInvalidFieldsWithin(owner.registry, form.getRootNode()) : []

function createSaveBarRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
}): SaveBarApi & { stop(): void } {
  const { instance } = context
  const view = context.state as SaveBarView
  const options = context.options as SaveBarOptions
  let state: SaveBarState = SAVE_BAR_INITIAL_STATE
  let bar: HTMLElement | null = null
  let saveButton: HTMLElement | null = null
  let statusElement: HTMLElement | null = null
  let layer: StickyLayer | undefined
  let parts = 0
  let anchor: HTMLElement | null = null
  let stops: (() => void)[] | null = null
  const tracked = new Map<HTMLFormElement, Tracked>()
  // A form of this list that comes back (StrictMode, a kept tree) keeps what it was compared with.
  const baselines = new WeakMap<HTMLFormElement, FormBaseline>()
  let missing = false
  let lastFocused: HTMLElement | null = null
  let run: Run | null = null
  let controller: AbortController | null = null
  let unreported = false
  let discarding: Discard | null = null
  let leaving: { form: HTMLFormElement; event: Event } | null = null
  let guardStop: (() => void) | undefined
  let hotkeyStop: (() => void) | undefined
  let hotkeyKey: unknown[] = []
  const status = new LiveStatus()
  const speech = new Timeout()
  const recheck = new Timeout()
  const answered = new Timeout()
  const checks = new Timeout()
  const errorsWait = new Timeout()
  const frame = new Frame()

  const trackedForms = () => Array.from(tracked.values())
  const dirtyForms = () =>
    trackedForms()
      .filter(({ baseline }) => baseline.isDirty())
      .sort((a, b) => (comesBeforeInSameTree(a.form, b.form) ? -1 : 1))

  const say = (key: Exclude<keyof SaveBarLabels, 'bar'>) => {
    const text = getSaveBarLabels(options.labels)[key]
    status.clear()
    if (text === '') return
    status.announce(text)
    speech.start(LIVE_ANNOUNCER_CLEAR_DELAY, () => status.clear())
  }
  let waitsToSay = false
  const sayDirtySoon = () => {
    waitsToSay = true
    speech.start(SAVE_BAR_DIRTY_DELAY, () => {
      waitsToSay = false
      say('dirty')
    })
  }

  const canFocus = (element: HTMLElement | null) => {
    if (!element?.isConnected || contains(bar, element)) return false
    element.focus()
    return isFocused(element)
  }

  const leaveBar = () => {
    if (!bar || !contains(bar, activeElement(ownerDocument(bar)))) return
    if (canFocus(lastFocused)) return
    const form = trackedForms()[0]?.form
    if (!form) return
    const first = getFirstTabbableElement(form) as HTMLElement
    if (first === form || !canFocus(first)) focusWithTabIndex(form)
  }

  const revealFocused = () => {
    if (!bar || !layer || !isSaveBarShown(state)) return
    layer.refresh()
    const active = activeElement(ownerDocument(bar))
    if (!active || contains(bar, active) || active === ownerDocument(bar).body) return
    const a = active.getBoundingClientRect()
    const b = bar.getBoundingClientRect()
    const isCovered = a.bottom > b.top && a.top < b.bottom && a.right > b.left && a.left < b.right
    if (isCovered) active.scrollIntoView({ block: 'nearest' })
  }

  // The navigation a submit starts asks once; the page can stay after it (a download).
  const isLeaving = () => {
    if (!leaving) return false
    const { form, event } = leaving
    leaving = null
    if (event.defaultPrevented || options.dirty) return false
    return trackedForms().every((each) => each.form === form || !each.baseline.isDirty())
  }

  const syncGuard = () => {
    const isGuarded = stops !== null && options.guard && state.dirty
    if (!isGuarded) {
      guardStop?.()
      guardStop = undefined
    } else if (!guardStop && anchor) {
      // Only while there is something to lose: the listener can keep a page out of the back cache.
      guardStop = addEventListener(ownerWindow(anchor), 'beforeunload', (event) => {
        if (isLeaving()) return
        event.preventDefault()
        event.returnValue = true
      })
    }
  }

  const syncHotkey = () => {
    const hotkey = stops === null ? false : options.hotkey
    // With nothing to save it is still taken, so the browser does not offer to save the page.
    const control = state.dirty && !state.pending ? saveButton : null
    const key = [hotkey, control]
    if (key.every((item, index) => item === hotkeyKey[index])) return
    hotkeyStop?.()
    hotkeyKey = key
    hotkeyStop =
      hotkey === false || hotkey === ''
        ? undefined
        : registerHotkey(hotkey, (event) => void save(REASONS.keyboard, event), {
            target: anchor ? ownerDocument(anchor) : undefined,
            control: control ?? undefined,
          })
  }

  const dispatch = (events: readonly SaveBarEvent[], reason: SaveBarReason, event?: Event) => {
    const previous = state
    const next = events.reduce(reduceSaveBar, previous)
    if (next === previous) return
    const wasShown = isSaveBarShown(previous)
    const isShown = isSaveBarShown(next)
    state = next
    if (wasShown && !isShown) leaveBar()
    instance.batch(() => {
      for (const key of ['dirty', 'pending', 'failed'] as const) {
        if (view[key] !== next[key]) context.set(key, next[key])
      }
    })
    layer?.update({ covers: isShown })
    if (isShown && !wasShown) frame.request(revealFocused)
    syncGuard()
    syncHotkey()

    const isSaved = events.some((each) => each.type === 'settle' && !each.failed)
    // A value changed while the save ran is still unsaved.
    const text =
      isSaved && dirtyForms().length > 0 ? 'dirty' : getSaveBarStatus(previous, next, isSaved)
    if (text === 'dirty') sayDirtySoon()
    else if (text) {
      waitsToSay = false
      speech.clear()
      say(text)
    } else if (waitsToSay && !next.dirty) {
      waitsToSay = false
      speech.clear()
    }
    if (next.dirty !== previous.dirty) {
      options.onDirtyChange?.(
        next.dirty,
        createChangeEventDetails(reason, event) as SaveBarDirtyChangeEventDetails,
      )
    }
  }

  const readDirty = () => options.dirty || trackedForms().some(({ baseline }) => baseline.isDirty())

  const check = (reason: SaveBarReason, event?: Event) =>
    dispatch([{ type: 'check', dirty: readDirty() }], reason, event)

  const changed = (event?: Event) => {
    leaving = null
    if (waitsToSay) sayDirtySoon()
    dispatch(
      [{ type: 'change' }, { type: 'check', dirty: readDirty() }],
      REASONS.inputChange,
      event,
    )
    // Again after the renderer: a component writes its hidden input when it renders.
    recheck.start(0, () => check(REASONS.inputChange, event))
  }

  const settleIfDone = (event?: Event) => {
    if (!run || run.submitting) return
    const current = run
    const submissions = Array.from(current.submissions.values())
    if (submissions.some(({ outcome }) => outcome === 'running')) return
    if (current.own && submissions.some((each) => each.hasErrors && !each.errorsShown)) {
      if (!errorsWait.isStarted()) {
        errorsWait.start(ERRORS_TIMEOUT, () => {
          for (const each of submissions) each.errorsShown = true
          settleIfDone(event)
        })
      }
      return
    }
    errorsWait.clear()
    run = null
    const isFailed = submissions.some(({ outcome }) => outcome === 'failure')
    if (submissions.length === 0) {
      // The forms went away while they were saved: there is nothing to say of them.
      state = { ...state, pending: false }
      context.set('pending', false)
      check(REASONS.none, event)
      if (!isSaveBarShown(state)) layer?.update({ covers: false })
      syncHotkey()
    } else {
      dispatch(
        [
          { type: 'settle', failed: isFailed },
          { type: 'check', dirty: readDirty() },
        ],
        REASONS.submitPress,
        event,
      )
      if (isFailed && current.own) focusInvalid(Array.from(current.submissions.keys()))
    }
    for (const release of current.releases) release()
    current.resolve(!isFailed && submissions.length > 0 && dirtyForms().length === 0)
  }

  const focusInvalid = (forms: readonly Tracked[]) => {
    const first = firstOf(forms.flatMap(invalidFields))
    if (first) focusField(first)
  }

  const createRun = (own: boolean): Run => {
    let resolve!: (saved: boolean) => void
    const promise = new Promise<boolean>((done) => {
      resolve = done
    })
    return { own, submitting: false, submissions: new Map(), releases: [], promise, resolve }
  }

  const onPhase = (entry: Tracked, phase: FormPhase, hasErrors: boolean) => {
    if (phase === 'start') {
      // A form of a save this component runs in one call reports to that call.
      if (controller) return
      run ??= createRun(false)
      run.submissions.set(entry, {
        commit: entry.baseline.capture(new Set(Object.keys(entry.owner!.values()))),
        outcome: 'running',
        hasErrors: false,
        errorsShown: false,
      })
      dispatch([{ type: 'save' }], REASONS.formSubmit)
      return
    }
    const submission = run?.submissions.get(entry)
    if (!submission) return
    if (phase === 'abort') run!.submissions.delete(entry)
    else if (phase === 'errors') submission.errorsShown = true
    else {
      submission.outcome = phase
      submission.hasErrors = hasErrors
      if (phase === 'success') submission.commit()
    }
    settleIfDone()
  }

  const syncOwner = (entry: Tracked) => {
    const owner = getFormOwner(entry.form)
    if (!owner || owner === entry.owner) return
    entry.owner = owner
    entry.stops.push(owner.subscribe((phase, hasErrors) => onPhase(entry, phase, hasErrors)))
  }

  const finishDiscard = () => {
    if (!discarding || discarding.forms.size > 0) return
    const { reason, event, isRefused } = discarding
    discarding = null
    if (isRefused) return
    options.onDiscard?.(createGenericEventDetails(reason, event) as SaveBarActionEventDetails)
  }

  const track = (form: HTMLFormElement) => {
    let baseline = baselines.get(form)
    if (!baseline) {
      baseline = new FormBaseline(form, options.hydrating)
      baselines.set(form, baseline)
    }
    const entry: Tracked = { form, baseline, owner: undefined, stops: [] }
    tracked.set(form, entry)
    syncOwner(entry)
    const root = form.getRootNode()
    const isOwn = (event: Event) => getOwnerForm(getTarget(event) as Element | null) === form
    const onInput = (event: Event) => {
      if (isOwn(event)) changed(event)
    }
    entry.stops.push(
      addEventListener(root as Document, 'input', onInput),
      addEventListener(root as Document, 'change', onInput),
      addEventListener(root as Document, 'submit', () => syncOwner(entry), { capture: true }),
      addEventListener(root as Document, 'submit', (event) => {
        if (getTarget(event) !== form) return
        if (event.defaultPrevented) return
        if (options.saveAction) {
          event.preventDefault()
          void save(REASONS.formSubmit, event)
          return
        }
        const { submitter } = event as SubmitEvent
        const target = submitter?.getAttribute('formtarget') ?? form.target
        const method = submitter?.getAttribute('formmethod') ?? form.getAttribute('method')
        if (method !== 'dialog' && (target === '' || target === '_self')) {
          leaving = { form, event }
        }
      }),
      baseline.watchReset((event) => {
        const own = discarding?.forms.delete(form)
          ? discarding
          : { reason: REASONS.formReset, event }
        dispatch([{ type: 'change' }, { type: 'check', dirty: readDirty() }], own.reason, own.event)
        finishDiscard()
        // After the app has answered the reset and rendered.
        answered.start(0, () => {
          for (const each of trackedForms()) each.baseline.settle()
          check(own.reason, own.event)
        })
      }),
    )
  }

  const untrack = (entry: Tracked) => {
    tracked.delete(entry.form)
    for (const stop of entry.stops.splice(0)) stop()
    if (discarding?.forms.delete(entry.form)) finishDiscard()
    if (run?.submissions.delete(entry)) settleIfDone()
  }

  const findForm = (given: SaveBarForm) => {
    if (typeof given !== 'string') return given ?? null
    if (!anchor) return null
    const root = anchor.getRootNode() as Document | ShadowRoot
    const element = root.getElementById?.(given) ?? ownerDocument(anchor).getElementById(given)
    return element?.localName === 'form' ? (element as HTMLFormElement) : null
  }

  const syncForms = () => {
    const found = new Set<HTMLFormElement>()
    missing = false
    for (const given of options.forms ?? []) {
      const form = findForm(given)
      if (form?.isConnected) found.add(form)
      else missing = true
    }
    for (const entry of trackedForms()) {
      if (!found.has(entry.form)) untrack(entry)
    }
    for (const form of found) {
      const entry = tracked.get(form)
      if (entry) syncOwner(entry)
      else track(form)
    }
  }

  const sync = () => {
    if (!stops) return
    syncForms()
    check(REASONS.none)
    syncGuard()
    syncHotkey()
  }

  const warnings = () => {
    if (process.env.NODE_ENV === 'production') return
    checks.start(0, () => {
      if (!stops) return
      if (bar && !statusElement) warn(SAVE_BAR_STATUS_WARNING)
      if (contains(bar, statusElement)) warn(SAVE_BAR_NESTED_STATUS_WARNING)
      for (const given of options.forms ?? []) {
        if (typeof given === 'string' && !findForm(given)) warn(getSaveBarFormWarning(given))
      }
    })
  }

  const isPlainInvalid = ({ form, owner }: Tracked) =>
    !owner && !form.noValidate && !form.checkValidity()

  const validate = (forms: readonly Tracked[]) => {
    const invalid: HTMLElement[] = []
    const plain = new Set<Element>()
    for (const entry of forms) {
      entry.owner?.validate()
      invalid.push(...invalidFields(entry))
      if (!isPlainInvalid(entry)) continue
      const element = (Array.from(entry.form.elements) as HTMLInputElement[]).find(
        ({ validity, willValidate }) => willValidate && validity?.valid === false,
      )
      if (element) {
        plain.add(element)
        invalid.push(element)
      }
    }
    const first = firstOf(invalid)
    if (!first) return true
    // The browser's own message comes with the focus it gives.
    if (plain.has(first)) (first as HTMLInputElement).reportValidity()
    else focusField(first)
    return false
  }

  const captureFields = ({ form, owner }: Tracked) => {
    if (!owner) return
    const names = new Set(Array.from(owner.registry.fields.values(), ({ name }) => name))
    const follow = errorFollowers.get(form)?.()
    return (errors: FormErrors) => {
      const own = Object.fromEntries(Object.entries(errors).filter(([name]) => names.has(name)))
      return follow ? follow(own) : own
    }
  }

  const applyErrors = (
    errors: FormErrors,
    fields: Map<Tracked, ReturnType<typeof captureFields>>,
  ) => {
    const current = createRun(true)
    for (const entry of trackedForms()) {
      const { owner } = entry
      const own = fields.get(entry)?.(errors)
      if (!owner || !own || !Object.keys(own).length) continue
      current.releases.push(owner.holdFocus())
      current.submissions.set(entry, {
        commit: () => {},
        outcome: 'failure',
        hasErrors: true,
        errorsShown: false,
      })
      owner.applyErrors(own)
    }
    return current
  }

  const report = (error: unknown, details: SaveBarSaveEventDetails) => {
    if (options.onActionError) options.onActionError(error, details)
    else if (typeof reportError === 'function') reportError(error)
    else console.error(error)
  }

  const saveTogether = (
    forms: Tracked[],
    reason: SaveBarReason,
    event: Event,
  ): Promise<boolean> => {
    const current = createRun(true)
    const abort = new AbortController()
    const fields = new Map(forms.map((entry) => [entry, captureFields(entry)] as const))
    const commits = forms.map(({ baseline }) => baseline.capture())
    const values = mergeSaveBarValues(forms.map(({ baseline }) => baseline.getValues()))
    const details: SaveBarSaveEventDetails = {
      ...createGenericEventDetails(reason, event),
      reason,
      signal: abort.signal,
    }
    run = current
    controller = abort
    dispatch([{ type: 'save' }], reason, event)

    const settle = (saved: boolean) => {
      controller = null
      run = null
      if (saved) for (const commit of commits) commit()
      dispatch(
        [
          { type: 'settle', failed: !saved },
          { type: 'check', dirty: readDirty() },
        ],
        reason,
        event,
      )
      current.resolve(saved && dirtyForms().length === 0)
    }
    const succeed = (result: unknown) => {
      if (abort.signal.aborted) return
      const errors = (result as SaveBarSaveResult | null | undefined)?.errors
      if (!errors || Object.keys(errors).length === 0) {
        settle(true)
        return
      }
      const failure = applyErrors(errors, fields)
      if (failure.submissions.size === 0) {
        settle(false)
        return
      }
      // The errors are rendered first, so the focus finds the first field that has one.
      controller = null
      run = failure
      void failure.promise.then(current.resolve)
      settleIfDone(event)
    }
    const fail = (error: unknown) => {
      if (abort.signal.aborted) return
      settle(false)
      report(error, details)
    }
    let result: unknown
    try {
      result = options.saveAction!(values, details)
    } catch (error) {
      fail(error)
      return current.promise
    }
    if (isThenable(result)) void Promise.resolve(result).then(succeed, fail)
    else succeed(result)
    return current.promise
  }

  const submitForms = (forms: readonly Tracked[], event: Event): Promise<boolean> => {
    const current = createRun(true)
    run = current
    for (const { owner } of forms) if (owner) current.releases.push(owner.holdFocus())
    current.submitting = true
    for (const { form } of forms) form.requestSubmit()
    current.submitting = false
    if (current.submissions.size < forms.length) unreported = true
    if (current.submissions.size > 0) {
      const isAll = current.submissions.size === forms.length
      settleIfDone(event)
      return current.promise.then((saved) => saved && isAll)
    }
    run = null
    for (const release of current.releases) release()
    check(REASONS.submitPress, event)
    return Promise.resolve(!state.dirty)
  }

  const save = (
    reason: SaveBarReason = REASONS.imperativeAction,
    event: Event = new Event('base-ui'),
  ): Promise<boolean> => {
    if (run) return run.promise
    if (!stops) return Promise.resolve(false)
    syncForms()
    check(reason, event)
    if (!state.dirty) return Promise.resolve(true)
    const forms = options.saveAction ? trackedForms() : dirtyForms()
    if (!validate(forms)) {
      dispatch([{ type: 'invalid' }], reason, event)
      return Promise.resolve(false)
    }
    return options.saveAction ? saveTogether(forms, reason, event) : submitForms(forms, event)
  }

  const discard = (
    reason: SaveBarReason = REASONS.imperativeAction,
    event: Event = new Event('base-ui'),
  ) => {
    if (!stops || state.pending || discarding) return
    const forms = dirtyForms().map(({ form }) => form)
    dispatch([{ type: 'discard' }], reason, event)
    recheck.clear()
    const current: Discard = { reason, event, forms: new Set(forms), isRefused: false }
    discarding = current
    for (const form of forms) {
      const resets: Event[] = []
      const stop = addEventListener(form, 'reset', (reset) => void resets.push(reset))
      form.reset()
      stop()
      if (resets.some((reset) => getTarget(reset) === form && !reset.defaultPrevented)) continue
      current.forms.delete(form)
      current.isRefused = true
    }
    finishDiscard()
  }

  const commit = (given?: string | HTMLFormElement) => {
    if (!stops) return
    syncForms()
    const only = given === undefined ? undefined : findForm(given)
    for (const { form, baseline } of trackedForms()) {
      if (only === undefined || form === only) baseline.capture()()
    }
    const isDirty = readDirty()
    const isSaved = unreported && !isDirty
    if (isSaved) unreported = false
    dispatch(
      [
        ...(isSaved ? ([{ type: 'change' }, { type: 'settle', failed: false }] as const) : []),
        { type: 'check', dirty: isDirty },
      ],
      REASONS.imperativeAction,
    )
  }

  const start = (element: HTMLElement) => {
    anchor = element
    const doc = ownerDocument(element)
    stops = [
      addEventListener(doc, 'focusin', (event) => {
        if (missing) sync()
        const target = getTarget(event) as HTMLElement | null
        if (!target || contains(bar, target)) return
        if (tracked.size === 0 || tracked.has(getOwnerForm(target)!)) lastFocused = target
      }),
      watchFormControls((form) => {
        if (tracked.has(form)) changed()
      }),
      instance.watch((tracker) => {
        const given = instance.view(tracker).options as SaveBarOptions
        void [given.forms, given.dirty, given.guard, given.hotkey]
        // After the other parts and the forms of the same render are in the page.
        queueMicrotask(sync)
      }),
    ]
    warnings()
  }

  const stop = () => {
    if (!stops) return
    for (const each of stops) each()
    stops = null
    for (const entry of trackedForms()) {
      for (const each of entry.stops.splice(0)) each()
    }
    tracked.clear()
    for (const timer of [speech, recheck, answered, checks, errorsWait]) timer.clear()
    discarding = null
    waitsToSay = false
    frame.cancel()
    syncGuard()
    syncHotkey()
    const abort = controller
    const current = run
    controller = null
    run = null
    if (!current) return
    for (const release of current.releases) release()
    abort?.abort()
    state = { ...state, pending: false }
    if (!instance.destroyed) context.set('pending', false)
    current.resolve(false)
  }

  const attach = (element: HTMLElement, detach: () => void) => {
    parts += 1
    if (parts === 1 && !stops) start(element)
    else if (parts === 1) anchor = element
    warnings()
    return () => {
      detach()
      parts -= 1
      // A renderer that remounts (StrictMode) or swaps the parts attaches one in the same task.
      queueMicrotask(() => {
        if (parts === 0) stop()
      })
    }
  }

  return {
    stop,
    save: () => save(),
    discard: () => discard(),
    check() {
      if (!stops) return
      syncForms()
      check(REASONS.imperativeAction)
    },
    commit,
    isDirty: readDirty,
    pressSave(event) {
      if (!state.pending) void save(REASONS.submitPress, event)
    },
    pressDiscard(event) {
      discard(REASONS.cancelPress, event)
    },
    attachBar(element) {
      bar = element
      let height: number | undefined
      layer = addStickyLayer(
        element,
        { side: 'bottom', covers: isSaveBarShown(state) },
        (facts) => {
          instance.batch(() => {
            for (const key of ['stuck', 'offset', 'availableHeight'] as const) {
              if (view[key] !== facts[key]) context.set(key, facts[key])
            }
          })
          const hasGrown = height !== undefined && element.offsetHeight > height
          height = element.offsetHeight
          if (hasGrown) frame.request(revealFocused)
        },
      )
      const own = layer
      const stops = [
        addEventListener(element, 'transitionend', ({ target, propertyName }) => {
          if (target === element && MOVES.test(propertyName)) revealFocused()
        }),
        addEventListener(element, 'animationend', ({ target }) => {
          if (target === element) revealFocused()
        }),
      ]
      return attach(element, () => {
        for (const each of stops) each()
        own.dispose()
        if (layer === own) layer = undefined
        if (bar === element) bar = null
      })
    },
    attachStatus(element) {
      statusElement = element
      status.setStatusElement(element)
      return attach(element, () => {
        if (statusElement !== element) return
        statusElement = null
        status.setStatusElement(null)
      })
    },
    attachSave(element) {
      saveButton = element
      syncHotkey()
      return attach(element, () => {
        if (saveButton !== element) return
        saveButton = null
        syncHotkey()
      })
    },
    attachDiscard: (element) => attach(element, () => {}),
  }
}

type SaveBarRuntime = ReturnType<typeof createSaveBarRuntime>

// A renderer that keeps a destroyed instance (StrictMode) builds the api again: the baseline stays.
const runtimes = new WeakMap<AnyInstance, SaveBarRuntime>()

const on = (flag: unknown) => (flag ? '' : undefined)
const px = (value: number) => `${Math.round(value * 100) / 100}px`

const styleOf = ({ offset, availableHeight }: SaveBarView) =>
  offset === null || availableHeight === null
    ? undefined
    : `${STICKY_OFFSET}: ${px(offset)}; ${STICKY_AVAILABLE_HEIGHT}: ${px(availableHeight)};`

const stateAttrs = {
  'data-dirty': (state: SaveBarView) => on(state.dirty),
  'data-pending': (state: SaveBarView) => on(state.pending),
}
const failedAttr = { 'data-failed': (state: SaveBarView) => on(state.failed) }

const saveBarState = ({ dirty, pending, failed }: SaveBarView): SaveBarState => ({
  dirty,
  pending,
  failed,
})

const buttonProps = {
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render`\nprop.',
  }),
}

const button = (slot: string) =>
  pressable({
    slot,
    native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    disabled: () => false,
    busy: (state: SaveBarView) => state.pending,
  })

export const saveBarPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'save-bar',
  options: saveBarOptions,
  uses: [/* @__PURE__ */ button('save'), /* @__PURE__ */ button('discard')],
  state: () => ({
    ...SAVE_BAR_INITIAL_STATE,
    stuck: false,
    offset: null as number | null,
    availableHeight: null as number | null,
  }),
  api: (context): SaveBarApi => {
    let runtime = runtimes.get(context.instance)
    if (!runtime) {
      runtime = createSaveBarRuntime(context as never)
      runtimes.set(context.instance, runtime)
    }
    return runtime
  },
  slots: (slot) => ({
    bar: slot({
      attrs: {
        role: 'region',
        'aria-label': (_, options) => getSaveBarLabels(options.labels).bar || undefined,
        inert: (state) => on(!isSaveBarShown(state)),
        'data-hidden': (state) => on(!isSaveBarShown(state)),
        ...stateAttrs,
        ...failedAttr,
        'data-side': 'bottom',
        'data-stuck': (state) => on(state.stuck),
        style: (state) => styleOf(state),
      },
      bind: (el, part) => part.api.attachBar(el as HTMLElement),
      state: (state) => ({
        ...saveBarState(state),
        hidden: !isSaveBarShown(state),
        stuck: state.stuck,
      }),
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>),
      },
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
    }),
    save: slot({
      props: buttonProps,
      attrs: { ...stateAttrs, ...failedAttr },
      press: (part, event) => part.api.pressSave(event),
      bind: (el, part) => part.api.attachSave(el as HTMLElement),
      state: saveBarState,
    }),
    discard: slot({
      props: buttonProps,
      attrs: stateAttrs,
      press: (part, event) => part.api.pressDiscard(event),
      bind: (el, part) => part.api.attachDiscard(el as HTMLElement),
      state: ({ dirty, pending }) => ({ dirty, pending }),
    }),
  }),
})

export const saveBarTags = {
  bar: 'div',
  status: 'div',
  save: 'button',
  discard: 'button',
} as const

const DIRTY = 'Present while there are unsaved changes.'
const PENDING = 'Present while a save is running.'
const FAILED = 'Present after a save failed, until the next save, discard or change.'
const length = (description: string) => ({ description, type: 'length' })

const createSaveBarDocs = () => ({
  component: 'SaveBar',
  source: 'packages/ui-dom/src/save-bar.ts',
  parts: {
    Root: {
      export: 'SaveBarRoot',
      description:
        'Tracks the forms and provides the state to all parts.\nDoes not render its own HTML element.',
      options: true,
      bare: true,
      props: {
        forms: { type: 'readonly (string | HTMLFormElement | null | undefined)[]' },
        saveAction: {
          type: '((values: Record<string, any>, eventDetails: SaveBarSaveEventDetails) => void | SaveBarSaveResult | Promise<void | SaveBarSaveResult>)',
        },
        onActionError: {
          type: '((error: unknown, eventDetails: SaveBarSaveEventDetails) => void)',
        },
        onDiscard: { type: '((eventDetails: SaveBarActionEventDetails) => void)' },
        onDirtyChange: {
          type: '((dirty: boolean, eventDetails: SaveBarDirtyChangeEventDetails) => void)',
        },
        hotkey: { type: 'string | false' },
        labels: { type: 'Partial<SaveBarLabels>' },
        actionsRef: {
          type: 'React.RefObject<SaveBarActions | null>',
          default: null,
          required: false,
          description:
            'A ref to imperative actions.\n- `save`: Validates and saves; resolves with whether everything was saved.\n- `discard`: Resets the forms.\n- `check`: Compares the values again, after a script wrote one.\n- `commit`: Makes the current values the saved ones, of one form when its `id` or element is passed.\n- `isDirty`: Whether there are unsaved changes.',
        },
      },
    },
    Bar: {
      slot: 'bar',
      export: 'SaveBarBar',
      description:
        'The region with the message and the buttons, `inert` while there is nothing to save.\nRenders a `<div>` element.',
      attributes: {
        'data-hidden': 'Present while there is nothing to save.',
        'data-dirty': DIRTY,
        'data-pending': PENDING,
        'data-failed': FAILED,
        'data-side': 'The edge the bar holds: `bottom`.',
        'data-stuck': 'Present while the bar is shifted from its place to hold its edge.',
      },
      cssVariables: {
        [STICKY_OFFSET]: length('The height the other bars at the bottom cover.'),
        [STICKY_AVAILABLE_HEIGHT]: length("The scroll container's height without the other bars."),
      },
    },
    Status: {
      slot: 'status',
      export: 'SaveBarStatus',
      description:
        'The visually hidden region that announces unsaved changes and the result of a save. Render it\nbeside the Bar.\nRenders a `<div>` element.',
    },
    Save: {
      slot: 'save',
      export: 'SaveBarSave',
      description: 'Validates and saves the changes.\nRenders a `<button>` element.',
      attributes: { 'data-dirty': DIRTY, 'data-pending': PENDING, 'data-failed': FAILED },
    },
    Discard: {
      slot: 'discard',
      export: 'SaveBarDiscard',
      description: 'Puts the last saved values back.\nRenders a `<button>` element.',
      attributes: { 'data-dirty': DIRTY, 'data-pending': PENDING },
    },
  },
})

export const saveBarDocs = /* @__PURE__ */ createSaveBarDocs()

export const saveBarTree: PartTree = {
  component: 'SaveBar',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'Bar',
        children: [
          'Unsaved changes',
          { part: 'Discard', children: ['Discard'] },
          { part: 'Save', children: ['Save'] },
        ],
      },
      { part: 'Status' },
    ],
  },
}

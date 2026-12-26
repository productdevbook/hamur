import {
  isComposingKeyEvent,
  REASONS,
  VOICE_RECORDER_DEFAULTS,
  VOICE_RECORDER_IDLE,
  VOICE_RECORDER_INTERRUPTIONS,
  VOICE_RECORDER_STATUS_WARNING,
  VoiceRecorderPeaks,
  createFieldFocusTracker,
  createVoiceRecorderChangeDetails,
  createVoiceRecorderReportDetails,
  getVoiceRecorderAnnouncement,
  getVoiceRecorderBarCount,
  getVoiceRecorderBars,
  getVoiceRecorderButtonName,
  getVoiceRecorderElapsed,
  getVoiceRecorderError,
  getVoiceRecorderErrorLabel,
  getVoiceRecorderFileName,
  getVoiceRecorderLabels,
  getVoiceRecorderLevel,
  getVoiceRecorderLimit,
  getVoiceRecorderMimeType,
  getVoiceRecorderRequestError,
  getVoiceRecorderSlide,
  getVoiceRecorderStatus,
  getVoiceRecorderSteppedLevel,
  getVoiceRecorderSupport,
  getVoiceRecorderTimeText,
  getVoiceRecorderViewBox,
  isVoiceRecorderBusy,
  isVoiceRecorderButtonUnavailable,
  isVoiceRecorderCapturing,
  pauseVoiceRecorderClock,
  pushVoiceRecorderLevel,
  reduceVoiceRecorder,
  resampleVoiceRecorderPeaks,
  resumeVoiceRecorderClock,
  startVoiceRecorderClock,
} from '@hamur/ui-core'
import type {
  DeviceErrorCode,
  HoldEndAction,
  HoldEndCause,
  VoiceRecorderActions,
  VoiceRecorderAnnouncement,
  VoiceRecorderBar,
  VoiceRecorderButton,
  VoiceRecorderChangeEventDetails,
  VoiceRecorderChangeReason,
  VoiceRecorderClock,
  VoiceRecorderError,
  VoiceRecorderEvent,
  VoiceRecorderLabels,
  VoiceRecorderMachine,
  VoiceRecorderStatus,
  VoiceRecorderTimeText,
  VoiceRecorderTimeType,
  VoiceRecording,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldState,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import {
  visuallyHidden,
  visuallyHiddenInput,
  visuallyHiddenInputPinned,
} from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { linkFileUpload } from './file-upload-link'
import { FormReset } from './form-reset'
import { getControlById, isLabelPress } from './label'
import { HoldOrLatchController } from './hold-or-latch'
import { writeInputFiles } from './input-files'
import { LiveStatus } from './live-status'
import { Timeout } from './popups/timeout'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

const SAMPLE_INTERVAL = 100
/** The samples of one reading, longer than the interval at the usual rates, so no sound is missed. */
const SAMPLE_SIZE = 8192
/** The ms a controlled value has to arrive after its change before the change counts as refused. */
const CONTROLLED_WAIT = 100
const MAX_DELAY = 2147483647

const CANCEL_PROGRESS = '--voice-recorder-cancel-progress'
const LOCK_PROGRESS = '--voice-recorder-lock-progress'
const LEVEL = '--voice-recorder-level'

const voiceRecorderOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<VoiceRecording | null, VoiceRecorderChangeReason>({
    controlled: true,
    default: null,
    reasons: [
      REASONS.triggerPress,
      REASONS.release,
      REASONS.limit,
      REASONS.deviceEnded,
      REASONS.cancelPress,
      REASONS.swipe,
      REASONS.escapeKey,
      REASONS.formReset,
      REASONS.imperativeAction,
      REASONS.disabled,
      REASONS.none,
    ],
  }),
  onStatusChange: /* @__PURE__ */ opt.callback<
    (status: VoiceRecorderStatus, eventDetails: VoiceRecorderChangeEventDetails) => void
  >({ doc: 'Event handler called when recording starts, pauses, goes on, stops or is discarded.' }),
  onError: /* @__PURE__ */ opt.callback<
    (error: VoiceRecorderError, eventDetails: VoiceRecorderChangeEventDetails) => void
  >({ doc: 'Event handler called when the microphone or the recording fails.' }),
  mode: /* @__PURE__ */ opt.enum(['toggle', 'hold'] as const, {
    default: VOICE_RECORDER_DEFAULTS.mode,
    doc: 'What a press of the Trigger does. With `hold`, recording lasts while it is held, and a short\npress leaves it on, as in `toggle`.',
  }),
  cancelDistance: /* @__PURE__ */ opt.number({
    default: VOICE_RECORDER_DEFAULTS.cancelDistance,
    doc: 'The pixels to slide a held press toward the inline start to discard on release.',
  }),
  lockDistance: /* @__PURE__ */ opt.number({
    default: VOICE_RECORDER_DEFAULTS.lockDistance,
    doc: 'The pixels to slide a held press up to go on recording without holding.',
  }),
  minDuration: /* @__PURE__ */ opt.number({
    default: VOICE_RECORDER_DEFAULTS.minDuration,
    doc: 'The seconds under which a recording is dropped as a slip.',
  }),
  maxDuration: /* @__PURE__ */ opt.number({
    doc: 'The seconds after which recording stops and is kept. No limit by default.',
  }),
  warningTime: /* @__PURE__ */ opt.number({
    default: VOICE_RECORDER_DEFAULTS.warningTime,
    doc: 'The seconds before `maxDuration` at which the time left is announced.',
  }),
  mimeType: /* @__PURE__ */ opt.value<string | readonly string[]>({
    doc: "The format, or formats in order of preference: the first one the browser records is used.\nDefaults to the browser's own.",
  }),
  constraints: /* @__PURE__ */ opt.value<true | MediaTrackConstraints>({
    default: true,
    doc: 'The audio constraints of the microphone request: the device, noise suppression and so on.',
  }),
  bitsPerSecond: /* @__PURE__ */ opt.number({
    doc: "The audio bit rate. Defaults to the browser's own.",
  }),
  bars: /* @__PURE__ */ opt.number({
    default: VOICE_RECORDER_DEFAULTS.bars,
    doc: 'The count of bars the Waveform draws and of `peaks` a recording has.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction. A recording in progress stops and is kept.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether a recording is required before submitting a form.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({
    doc: "The locale of the times. Defaults to the user's runtime locale.",
  }),
  labels: /* @__PURE__ */ opt.value<Partial<VoiceRecorderLabels>>({
    doc: "The buttons' names, the spoken times, the announcements and the error texts, in English by\ndefault. An empty announcement is not made.",
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: VoiceRecorderActions | null }>({
    doc: 'A ref to imperative actions: `start()`, `pause()`, `resume()`, `stop()` and `cancel()`.',
  }),
})

export type VoiceRecorderOptions = ResolvedOptions<typeof voiceRecorderOptions> & {
  readonly defaultValue?: VoiceRecording | null | undefined
}

export interface VoiceRecorderView {
  readonly value: VoiceRecording | null
  readonly machine: VoiceRecorderMachine
  /** Why the browser cannot record; `null` until the Root is bound and when it can. */
  readonly unsupported: DeviceErrorCode | null
  /** The whole seconds of the take in progress. */
  readonly elapsed: number
  /** The live levels of the take in progress. */
  readonly levels: readonly number[]
  /** The object URL of the recording's file, in the browser only. */
  readonly url: string | undefined
  /** Set by the `client` stage: the runtime locale applies from here on. */
  readonly hydrated: boolean
  readonly field: FieldState
}

const factsOf = (state: VoiceRecorderView) => ({
  machine: state.machine,
  recorded: state.value !== null,
  unsupported: state.unsupported,
})

export const getVoiceRecorderViewStatus = (state: VoiceRecorderView): VoiceRecorderStatus =>
  getVoiceRecorderStatus(factsOf(state))

const statusOf = getVoiceRecorderViewStatus
const errorOf = (state: VoiceRecorderView) => getVoiceRecorderError(factsOf(state))
const isDisabled = (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
  Boolean(state.field.disabled || options.disabled)

const labelsCache = new WeakMap<object, VoiceRecorderLabels>()
const DEFAULT_LABELS = /* @__PURE__ */ getVoiceRecorderLabels(undefined)

/** The texts, the defaults merged in once per `labels` object. */
export function getVoiceRecorderOptionLabels(labels: Partial<VoiceRecorderLabels> | undefined) {
  if (!labels) return DEFAULT_LABELS
  let merged = labelsCache.get(labels)
  if (!merged) labelsCache.set(labels, (merged = getVoiceRecorderLabels(labels)))
  return merged
}

/** The locale of the times: `en-US` until hydration, as the server renders. */
export const getVoiceRecorderLocale = (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
  options.locale ?? (state.hydrated ? undefined : 'en-US')

/** The Time's texts: the hidden long form and the drawn digits. */
export const getVoiceRecorderPartTime = (
  state: VoiceRecorderView,
  options: VoiceRecorderOptions,
  type: VoiceRecorderTimeType = 'elapsed',
): VoiceRecorderTimeText =>
  getVoiceRecorderTimeText({
    type,
    elapsed: isVoiceRecorderBusy(statusOf(state)) ? state.elapsed : (state.value?.duration ?? 0),
    maxDuration: options.maxDuration,
    labels: getVoiceRecorderOptionLabels(options.labels),
    locale: getVoiceRecorderLocale(state, options),
  })

/** The Error's default text; `null` without an error. */
export const getVoiceRecorderErrorText = (
  state: VoiceRecorderView,
  options: VoiceRecorderOptions,
) => {
  const error = errorOf(state)
  return error
    ? getVoiceRecorderErrorLabel(error, getVoiceRecorderOptionLabels(options.labels))
    : null
}

/** The `rect`s the Waveform renders: the live levels, the recording's peaks, or silence. */
export const getVoiceRecorderWaveform = (
  state: VoiceRecorderView,
  options: VoiceRecorderOptions,
): VoiceRecorderBar[] => {
  const levels = isVoiceRecorderBusy(statusOf(state)) ? state.levels : (state.value?.peaks ?? [])
  return getVoiceRecorderBars(
    resampleVoiceRecorderPeaks(levels, getVoiceRecorderBarCount(options.bars)),
  )
}

type RootContext = {
  readonly state: VoiceRecorderView
  readonly options: VoiceRecorderOptions
  readonly instance: AnyInstance
  change(key: 'value', value: VoiceRecording | null, init: object): unknown
  set(key: string, value: unknown): void
}

/** One take: what it holds of the browser, released together on every way out. */
type Limit = Pick<VoiceRecorderOptions, 'maxDuration' | 'warningTime'>

interface Take {
  stream: MediaStream | null
  recorder: MediaRecorder | null
  readonly chunks: Blob[]
  audio: AudioContext | null
  analyser: AnalyserNode | null
  samples: Float32Array<ArrayBuffer> | null
  clock: VoiceRecorderClock
  readonly peaks: VoiceRecorderPeaks
  readonly stops: (() => void)[]
  /** Why it stopped; `null` while it runs. */
  reason: VoiceRecorderChangeReason | null
  event: Event | undefined
  failed: boolean
}

interface Change {
  readonly value: VoiceRecording | null
  readonly details: VoiceRecorderChangeEventDetails
  /** Runs once the value is the new one, or the change was refused. */
  readonly settle: () => void
  /** Whether `onValueChange` has returned. */
  called: boolean
}

/** The recording a file is of, for one that Prompt Input puts back. */
const recordings = new WeakMap<File, VoiceRecording>()

const stopTracks = (stream: MediaStream) => {
  for (const track of stream.getTracks()) track.stop()
}

/**
 * The runtime of one Voice Recorder: the microphone, the recorder and the meter of a take, its clock
 * and limit, the hold of the Trigger, the file input and its form, the focus, the object URL, the
 * link to a Prompt Input and the status region. Every way out of a take ends in `release`, which
 * stops the microphone.
 */
export class VoiceRecorderController {
  private root: HTMLElement | null = null
  private input: HTMLInputElement | null = null
  private label: HTMLElement | null = null
  private statusElement: HTMLElement | null = null
  private readonly buttons: Partial<Record<VoiceRecorderButton, HTMLElement>> = {}
  private take: Take | null = null
  private pending: Change | null = null
  private lastStatus: VoiceRecorderStatus = 'idle'
  private written: File | null = null
  /** The input's message during a take and the one it covers: any other is the Field's. */
  private unfinished: { message: string; covered: string } | null = null
  private url: { file: File; href: string } | null = null
  private rtl = false
  private readonly watchers = new Set<() => void>()
  private readonly status = new LiveStatus()
  private readonly sampler = new Timeout()
  private readonly limit = new Timeout()
  private readonly warning = new Timeout()
  private readonly arrival = new Timeout()
  private readonly formReset = new FormReset((event) => this.reset(event))
  private readonly hold = new HoldOrLatchController(() => ({
    enabled: this.options.mode === 'hold',
    canStart: this.canStart(),
    active: isVoiceRecorderCapturing(this.phase),
    interruptions: VOICE_RECORDER_INTERRUPTIONS,
    onStart: (event) => this.start(REASONS.triggerPress, event, true),
    onMove: (dx, dy) => this.slide(dx, dy),
    onEnd: (action, cause, event) => this.endHold(action, cause, event),
  }))

  constructor(private readonly context: RootContext) {}

  readonly actions: VoiceRecorderActions = {
    start: () => this.start(REASONS.imperativeAction),
    pause: () => this.pause(REASONS.imperativeAction),
    resume: () => this.resume(REASONS.imperativeAction),
    stop: () => this.stop(REASONS.imperativeAction),
    cancel: () => this.discard(REASONS.imperativeAction),
  }

  private get state() {
    return this.context.state
  }

  private get options() {
    return this.context.options
  }

  private get phase() {
    return this.state.machine.phase
  }

  private get labels() {
    return getVoiceRecorderOptionLabels(this.options.labels)
  }

  /** The recording, with a change whose callback runs or whose value is on its way. */
  currentValue(): VoiceRecording | null {
    return this.pending ? this.pending.value : this.state.value
  }

  private canStart() {
    return !isDisabled(this.state, this.options) && statusOf(this.state) === 'idle' && !this.pending
  }

  // Elements

  attachRoot(root: HTMLElement) {
    this.root = root
    const win = ownerWindow(root)
    const { instance } = this.context
    this.context.set(
      'unsupported',
      getVoiceRecorderSupport({
        secure: win.isSecureContext !== false,
        microphone: typeof win.navigator.mediaDevices?.getUserMedia === 'function',
        recorder: typeof win.MediaRecorder === 'function',
      }),
    )
    this.lastStatus = statusOf(this.state)
    let actionsRef: VoiceRecorderOptions['actionsRef']
    let limit: Limit | undefined
    const stops = [
      addEventListener(win, 'pagehide', () => this.drop()),
      linkFileUpload({
        element: root,
        kind: 'voice-recorder',
        files: () => {
          const value = this.currentValue()
          if (!value) return []
          recordings.set(value.file, value)
          return [value.file]
        },
        pending: () => this.take !== null,
        isTaken: () => this.take !== null,
        write: (files, event) => this.writeFiles(files, event),
        watch: (fn) => {
          this.watchers.add(fn)
          fn()
          return () => this.watchers.delete(fn)
        },
      }),
      instance.watch((tracker) => {
        this.valueChanged((instance.view(tracker).state as unknown as VoiceRecorderView).value)
      }),
      instance.watch((tracker) => {
        const view = instance.view(tracker)
        const state = view.state as unknown as VoiceRecorderView
        if (isDisabled(state, view.options as VoiceRecorderOptions)) this.stop(REASONS.disabled)
      }),
      instance.watch((tracker) => {
        const next = instance.view(tracker).options.actionsRef as VoiceRecorderOptions['actionsRef']
        if (next === actionsRef) return
        if (actionsRef) actionsRef.current = null
        actionsRef = next
        if (actionsRef) actionsRef.current = this.actions
      }),
      instance.watch((tracker) => {
        const { maxDuration, warningTime } = instance.view(tracker).options as VoiceRecorderOptions
        if (maxDuration === limit?.maxDuration && warningTime === limit?.warningTime) return
        limit = { maxDuration, warningTime }
        if (this.take && this.phase === 'recording') this.runLimit(this.take, limit)
      }),
    ]
    return () => {
      for (const stop of stops) stop()
      if (actionsRef) actionsRef.current = null
      this.dispose()
      this.root = null
    }
  }

  attachButton(button: VoiceRecorderButton, element: HTMLElement) {
    this.buttons[button] = element
    return () => {
      if (this.buttons[button] === element) delete this.buttons[button]
    }
  }

  attachInput(input: HTMLInputElement) {
    this.input = input
    this.written = null
    this.unfinished = null
    this.syncInput()
    return () => {
      if (this.input === input) this.input = null
      this.formReset.sync(null)
    }
  }

  attachStatus(element: HTMLElement) {
    this.statusElement = element
    this.status.setStatusElement(element)
    return () => {
      this.statusElement = null
      this.status.setStatusElement(null)
    }
  }

  getTriggerElement() {
    return this.buttons.trigger ?? null
  }

  focusTrigger() {
    this.buttons.trigger?.focus({ preventScroll: true })
  }

  /** Follows the Field label: a press on it focuses the Trigger. */
  syncLabel(id: string | undefined) {
    const label = id && this.root ? getControlById(this.root, id) : null
    if (label === this.label) return
    this.label?.removeEventListener('click', this.handleLabelClick)
    this.label = label
    label?.addEventListener('click', this.handleLabelClick)
  }

  private readonly handleLabelClick = (event: MouseEvent) => {
    if (isLabelPress(event)) this.focusTrigger()
  }

  // The form

  /** After each commit and each change: the input's form, its files and its validity. */
  syncInput(force = false) {
    const { input } = this
    if (!input) return
    this.formReset.sync(input)
    const file = this.currentValue()?.file ?? null
    if ((force || file !== this.written) && writeInputFiles(input, file ? [file] : [])) {
      this.written = file
    }
    const { unfinished } = this
    if (this.take) {
      const message = this.labels.unfinished
      const covered = input.validity.customError ? input.validationMessage : ''
      this.unfinished = { message, covered: unfinished?.covered ?? covered }
      input.setCustomValidity(message)
    } else if (
      unfinished &&
      // A disabled input hides its message.
      (!input.willValidate || input.validationMessage === unfinished.message)
    ) {
      this.unfinished = null
      input.setCustomValidity(file ? '' : unfinished.covered)
    }
  }

  private reset(event: Event) {
    this.abort()
    this.dispatch({ type: 'cancel' }, REASONS.formReset, event)
    const next = this.options.defaultValue ?? null
    if (this.currentValue() !== next) {
      this.change(next, REASONS.formReset, event, () => this.report(REASONS.formReset, event))
    }
    // The browser emptied the input after the event.
    this.syncInput(true)
  }

  private writeFiles(files: readonly File[], event: Event | undefined) {
    const file = files[0]
    const value = file ? recordings.get(file) : null
    if (value === undefined || this.take) return
    this.change(value, REASONS.none, event, () => this.report(REASONS.none, event))
  }

  // Changes

  /**
   * Asks for another value. The input and a Prompt Input have it before `onValueChange` runs, so
   * the callback can submit the form; `settle` runs once it is known whether the value was taken.
   */
  private change(
    value: VoiceRecording | null,
    reason: VoiceRecorderChangeReason,
    event: Event | undefined,
    settle: () => void,
  ) {
    if (this.pending?.called) this.settleChange()
    // Another change from inside `onValueChange` (a form that sent the recording and clears it)
    // takes the place of the one being reported.
    else this.pending?.details.cancel()
    const details = createVoiceRecorderChangeDetails(reason, event)
    const change: Change = { value, details, settle, called: false }
    this.pending = change
    this.filesChanged()
    try {
      this.context.change('value', value, { reason, event, shared: details })
    } catch (error) {
      if (this.pending === change) this.settleChange()
      throw error
    }
    change.called = true
    if (this.pending !== change) {
      settle()
      return true
    }
    if (details.isCanceled || this.state.value === value) this.settleChange()
    else this.arrival.start(CONTROLLED_WAIT, () => this.settleChange())
    return !details.isCanceled
  }

  private settleChange() {
    const change = this.pending
    if (!change) return
    this.arrival.clear()
    this.pending = null
    change.settle()
    this.filesChanged()
  }

  private valueChanged(value: VoiceRecording | null) {
    this.syncUrl(value?.file)
    if (this.pending) {
      if (this.pending.called) this.settleChange()
      return
    }
    this.lastStatus = statusOf(this.state)
    this.filesChanged()
  }

  private filesChanged() {
    this.syncInput()
    for (const watcher of this.watchers) watcher()
  }

  private syncUrl(file: File | undefined) {
    if (this.url?.file === file) return
    const last = this.url
    this.url = null
    const View = this.root ? (ownerWindow(this.root) as Window & typeof globalThis) : null
    if (file && typeof View?.URL.createObjectURL === 'function') {
      this.url = { file, href: View.URL.createObjectURL(file) }
    }
    this.context.set('url', this.url?.href)
    if (last) View?.URL.revokeObjectURL(last.href)
  }

  private dispatch(
    event: VoiceRecorderEvent,
    reason: VoiceRecorderChangeReason,
    native?: Event | undefined,
  ) {
    const { machine } = this.state
    const next = reduceVoiceRecorder(machine, event)
    if (next === machine) return
    this.context.set('machine', next)
    if (next.phase !== machine.phase) this.filesChanged()
    this.report(reason, native)
  }

  private report(reason: VoiceRecorderChangeReason, event: Event | undefined) {
    const status = statusOf(this.state)
    if (status === this.lastStatus) return
    this.lastStatus = status
    this.keepFocus(status)
    this.options.onStatusChange?.(status, createVoiceRecorderReportDetails(reason, event))
  }

  /** Focus on a button that can do nothing now goes to the Trigger. */
  private keepFocus(status: VoiceRecorderStatus) {
    if (!this.root) return
    const active = activeElement(ownerDocument(this.root))
    for (const button of ['pause', 'cancel'] as const) {
      if (
        active &&
        active === this.buttons[button] &&
        isVoiceRecorderButtonUnavailable(button, status)
      ) {
        this.focusTrigger()
      }
    }
  }

  private announce(kind: VoiceRecorderAnnouncement, seconds = 0) {
    this.status.announce(
      getVoiceRecorderAnnouncement(
        kind,
        seconds,
        this.labels,
        getVoiceRecorderLocale(this.state, this.options),
      ),
    )
  }

  private fail(error: VoiceRecorderError, reason: VoiceRecorderChangeReason, event?: Event) {
    this.dispatch({ type: 'fail', error }, reason, event)
    this.options.onError?.(error, createVoiceRecorderReportDetails(reason, event))
  }

  // The take

  start(reason: VoiceRecorderChangeReason, event?: Event, holding = false) {
    const { root } = this
    if (!root || !this.canStart()) return
    const take: Take = {
      stream: null,
      recorder: null,
      chunks: [],
      audio: null,
      analyser: null,
      samples: null,
      clock: { elapsed: 0, startedAt: null },
      peaks: new VoiceRecorderPeaks(getVoiceRecorderBarCount(this.options.bars)),
      stops: [],
      reason: null,
      event: undefined,
      failed: false,
    }
    this.take = take
    this.context.set('elapsed', 0)
    this.context.set('levels', [])
    try {
      this.dispatch({ type: 'request', holding }, reason, event)
    } catch (error) {
      this.drop()
      throw error
    }
    if (this.take !== take) return
    const refused = (error: unknown) => {
      if (this.take !== take) return
      this.abort()
      this.fail(getVoiceRecorderRequestError(error), reason, event)
    }
    let request: Promise<MediaStream>
    try {
      const { mediaDevices } = ownerWindow(root).navigator
      request = mediaDevices.getUserMedia({ audio: this.options.constraints })
    } catch (error) {
      refused(error)
      return
    }
    request.then((stream) => {
      // Given up while the prompt was open: the microphone must not stay on.
      if (this.take !== take) stopTracks(stream)
      else this.record(take, stream, reason, event)
    }, refused)
  }

  private record(
    take: Take,
    stream: MediaStream,
    reason: VoiceRecorderChangeReason,
    event: Event | undefined,
  ) {
    const { root, options } = this
    if (!root) return
    const View = ownerWindow(root) as Window & typeof globalThis
    take.stream = stream
    const own = (fn: (event: Event) => void) => (next: Event) => {
      if (this.take === take) fn(next)
    }
    try {
      const mimeType = getVoiceRecorderMimeType(options.mimeType, (type) =>
        View.MediaRecorder.isTypeSupported(type),
      )
      const recorder = new View.MediaRecorder(stream, {
        ...(mimeType !== undefined && { mimeType }),
        ...(options.bitsPerSecond !== undefined && { audioBitsPerSecond: options.bitsPerSecond }),
      })
      take.recorder = recorder
      take.stops.push(
        addEventListener(
          recorder,
          'dataavailable',
          own((next) => take.chunks.push((next as BlobEvent).data)),
        ),
        addEventListener(
          recorder,
          'error',
          own((next) => {
            take.failed = true
            this.stop(REASONS.none, next)
          }),
        ),
        addEventListener(
          recorder,
          'stop',
          own((next) => this.finish(take, next)),
        ),
      )
      // Without a time slice the browser writes the duration into the file where it can.
      recorder.start()
    } catch {
      this.abort()
      this.fail('recorder', reason, event)
      return
    }
    const track = stream.getAudioTracks()[0]
    if (track) {
      const mute = own(() => this.dispatch({ type: 'mute', muted: track.muted }, REASONS.none))
      take.stops.push(
        addEventListener(track, 'mute', mute),
        addEventListener(track, 'unmute', mute),
        addEventListener(
          track,
          'ended',
          own((next) => this.stop(REASONS.deviceEnded, next)),
        ),
      )
    }
    this.listen(take, View)
    take.clock = startVoiceRecorderClock(performance.now())
    this.runClock(take)
    if (process.env.NODE_ENV !== 'production' && !this.statusElement) {
      warn(VOICE_RECORDER_STATUS_WARNING)
    }
    const { trigger } = this.buttons
    if (!trigger || activeElement(ownerDocument(root)) !== trigger) this.announce('recording')
    this.dispatch({ type: 'grant', muted: track?.muted ?? false }, reason, event)
  }

  /** The meter. A browser that refuses it still records, with a flat waveform. */
  private listen(take: Take, View: Window & typeof globalThis) {
    if (typeof View.AudioContext !== 'function') return
    try {
      const audio = new View.AudioContext()
      take.audio = audio
      const analyser = audio.createAnalyser()
      analyser.fftSize = SAMPLE_SIZE
      audio.createMediaStreamSource(take.stream!).connect(analyser)
      take.analyser = analyser
      take.samples = new Float32Array(SAMPLE_SIZE)
    } catch {
      take.analyser = null
    }
  }

  private runClock(take: Take) {
    this.runLimit(take, this.options)
    this.sampler.start(SAMPLE_INTERVAL, this.sample)
  }

  private runLimit(take: Take, { maxDuration, warningTime }: Limit) {
    this.limit.clear()
    this.warning.clear()
    const elapsed = getVoiceRecorderElapsed(take.clock, performance.now())
    const { end, warning } = getVoiceRecorderLimit({ elapsed, maxDuration, warningTime })
    if (end !== null) this.limit.start(Math.min(end, MAX_DELAY), () => this.stop(REASONS.limit))
    if (warning !== null) {
      this.warning.start(Math.min(warning, MAX_DELAY), () => this.announce('timeLeft', warningTime))
    }
  }

  private stopClock() {
    for (const timeout of [this.limit, this.warning, this.sampler]) timeout.clear()
  }

  private readonly sample = () => {
    const { take, root } = this
    if (!take || !root) return
    this.sampler.start(SAMPLE_INTERVAL, this.sample)
    const { audio, analyser, samples } = take
    // A page that was not pressed yet may not play sound, and a held touch is not a press yet.
    if (audio?.state === 'suspended') audio.resume().catch(() => {})
    let level = 0
    if (analyser && samples) {
      analyser.getFloatTimeDomainData(samples)
      level = getVoiceRecorderLevel(samples)
    }
    take.peaks.add(level)
    const count = getVoiceRecorderBarCount(this.options.bars)
    const calm = ownerWindow(root).matchMedia?.('(prefers-reduced-motion: reduce)').matches
    const shown = calm ? getVoiceRecorderSteppedLevel(level) : level
    const { levels } = this.state
    if (!calm) this.context.set('levels', pushVoiceRecorderLevel(levels, level, count))
    else if (levels.length !== count || levels[0] !== shown || levels[count - 1] !== shown) {
      this.context.set(
        'levels',
        Array.from({ length: count }, () => shown),
      )
    }
    root.style.setProperty(LEVEL, String(Math.round(shown * 100) / 100))
    this.readElapsed(take)
  }

  private readElapsed(take: Take) {
    const seconds = Math.floor(getVoiceRecorderElapsed(take.clock, performance.now()) / 1000)
    if (seconds !== this.state.elapsed) this.context.set('elapsed', seconds)
  }

  pause(reason: VoiceRecorderChangeReason, event?: Event) {
    const { take } = this
    if (!take || this.phase !== 'recording' || take.recorder!.state !== 'recording') return
    take.recorder!.pause()
    take.clock = pauseVoiceRecorderClock(take.clock, performance.now())
    this.stopClock()
    this.readElapsed(take)
    this.root?.style.removeProperty(LEVEL)
    this.announce('paused')
    this.dispatch({ type: 'pause' }, reason, event)
  }

  resume(reason: VoiceRecorderChangeReason, event?: Event) {
    const { take } = this
    if (!take || this.phase !== 'paused' || take.recorder!.state !== 'paused') return
    take.recorder!.resume()
    take.clock = resumeVoiceRecorderClock(take.clock, performance.now())
    this.runClock(take)
    this.announce('resumed')
    this.dispatch({ type: 'resume' }, reason, event)
  }

  /** Stops the take; the recorder then delivers it (`finish`). A request is given up. */
  stop(reason: VoiceRecorderChangeReason, event?: Event) {
    const { take } = this
    if (this.phase === 'requesting') this.discard(reason, event)
    if (!take || !isVoiceRecorderCapturing(this.phase)) return
    take.reason = reason
    take.event = event
    take.clock = pauseVoiceRecorderClock(take.clock, performance.now())
    this.stopClock()
    this.readElapsed(take)
    this.dropHold()
    this.root?.style.removeProperty(LEVEL)
    // A recorder whose tracks all ended stopped by itself, and its events are on the way.
    if (take.recorder!.state !== 'inactive') take.recorder!.stop()
    this.dispatch({ type: 'stop' }, reason, event)
  }

  private finish(take: Take, event: Event) {
    if (take.reason === null) this.stop(REASONS.deviceEnded, event)
    if (this.take !== take) return
    const reason = take.reason ?? REASONS.deviceEnded
    const native = take.event
    const { root, options } = this
    this.abort()
    const type = take.recorder!.mimeType || take.chunks[0]?.type || ''
    const View = ownerWindow(root) as Window & typeof globalThis
    const file = new View.File(take.chunks, getVoiceRecorderFileName(type), { type })
    const duration = Math.round(take.clock.elapsed / 10) / 100
    const short = duration < options.minDuration
    if (file.size === 0 || short) {
      if (take.failed) this.fail('recorder', reason, native)
      else if (!short) this.fail('empty', reason, native)
      else if (reason === REASONS.deviceEnded) this.fail('not-found', reason, native)
      else {
        this.announce('discarded')
        this.dispatch({ type: 'settle' }, reason, native)
      }
      return
    }
    const peaks = take.peaks.read(getVoiceRecorderBarCount(options.bars))
    const recording: VoiceRecording = { file, duration, peaks }
    recordings.set(file, recording)
    const kept = this.change(recording, reason, native, () => {
      if (take.failed) this.fail('recorder', reason, native)
      else this.dispatch({ type: 'settle' }, reason, native)
    })
    if (!kept) this.announce('discarded')
    else if (reason === REASONS.limit) this.announce('limitReached')
    else if (reason === REASONS.deviceEnded) this.announce('deviceEnded', duration)
    else this.announce('stopped', duration)
  }

  /** Discards the take in progress, or the recording; whether there was one and it is gone. */
  discard(reason: VoiceRecorderChangeReason, event?: Event): boolean {
    if (this.take) {
      this.abort()
      this.announce('discarded')
      this.dispatch({ type: 'cancel' }, reason, event)
      return true
    }
    if (this.currentValue() === null) return false
    if (!this.change(null, reason, event, () => this.report(reason, event))) return false
    this.announce('discarded')
    if (this.state.machine.error) this.dispatch({ type: 'cancel' }, reason, event)
    return true
  }

  /** Gives up the take, without a word: the page or the component goes away. */
  private drop() {
    if (!this.take) return
    this.abort()
    this.dispatch({ type: 'cancel' }, REASONS.none)
  }

  /** Lets go of the take and everything it holds. */
  private abort() {
    const { take } = this
    this.take = null
    this.stopClock()
    this.dropHold()
    this.root?.style.removeProperty(LEVEL)
    if (!take) return
    for (const stop of take.stops) stop()
    if (take.recorder && take.recorder.state !== 'inactive') take.recorder.stop()
    if (take.stream) stopTracks(take.stream)
    if (take.audio && take.audio.state !== 'closed') take.audio.close().catch(() => {})
  }

  // The hold

  private slide(dx: number, dy: number) {
    const { root } = this
    if (!root) return
    const { cancelDistance, lockDistance } = this.options
    const slide = getVoiceRecorderSlide({ dx, dy, rtl: this.rtl, cancelDistance, lockDistance })
    if (slide.locked) {
      this.dropHold()
      this.dispatch({ type: 'latch' }, REASONS.swipe)
      return
    }
    root.style.setProperty(CANCEL_PROGRESS, String(slide.cancelProgress))
    root.style.setProperty(LOCK_PROGRESS, String(slide.lockProgress))
    this.dispatch({ type: 'slide', cancelArmed: slide.cancelArmed }, REASONS.swipe)
  }

  private dropHold() {
    this.hold.drop()
    this.root?.style.removeProperty(CANCEL_PROGRESS)
    this.root?.style.removeProperty(LOCK_PROGRESS)
  }

  private endHold(action: HoldEndAction, cause: HoldEndCause, event: Event | undefined) {
    const armed = this.state.machine.cancelArmed
    this.dropHold()
    if (cause === 'release' && armed) this.discard(REASONS.swipe, event)
    else if (action === 'stop') {
      this.stop(cause === 'escape' ? REASONS.escapeKey : REASONS.release, event)
    } else this.dispatch({ type: 'latch' }, REASONS.none, event)
  }

  // Presses and keys

  triggerPointerDown(event: PointerEvent, element: HTMLElement) {
    if (this.options.mode === 'hold') {
      this.rtl = ownerWindow(element).getComputedStyle(element).direction === 'rtl'
    }
    this.hold.pointerDown(event, element)
  }

  triggerKeyDown(event: KeyboardEvent, element: HTMLElement) {
    this.hold.keyDown(event, element)
  }

  pressTrigger(event: MouseEvent) {
    if (!this.hold.click(event) || isDisabled(this.state, this.options)) return
    if (isVoiceRecorderCapturing(this.phase)) this.stop(REASONS.triggerPress, event)
    else this.start(REASONS.triggerPress, event)
  }

  pressPause(event: Event) {
    if (isDisabled(this.state, this.options)) return
    if (this.phase === 'paused') this.resume(REASONS.triggerPress, event)
    else this.pause(REASONS.triggerPress, event)
  }

  pressCancel(event: Event) {
    if (isDisabled(this.state, this.options)) return
    if (this.discard(REASONS.cancelPress, event)) this.focusTrigger()
  }

  handleKeyDown(event: KeyboardEvent) {
    if (event.key !== 'Escape' || event.defaultPrevented || isComposingKeyEvent(event)) return
    if (this.phase !== 'requesting' && !isVoiceRecorderCapturing(this.phase)) return
    if (!this.hold.end('escape', event)) this.stop(REASONS.escapeKey, event)
    event.preventDefault()
    event.stopPropagation()
  }

  dispose() {
    this.abort()
    this.hold.dispose()
    this.arrival.clear()
    this.pending = null
    this.syncLabel(undefined)
    this.formReset.dispose()
    if (this.url && this.root) {
      const { URL } = ownerWindow(this.root) as Window & typeof globalThis
      URL.revokeObjectURL(this.url.href)
      this.url = null
      this.context.set('url', undefined)
    }
    if (this.phase !== 'idle') this.context.set('machine', VOICE_RECORDER_IDLE)
  }
}

export interface VoiceRecorderApi {
  readonly controller: VoiceRecorderController
  /** Focus entered the Root. */
  focus(): void
  /** Focus left an element of the Root. */
  blur(event: FocusEvent, root: Element): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const apis = new WeakMap<AnyInstance, Omit<VoiceRecorderApi, 'fieldScope'>>()
const apiOf = (part: { api: unknown }) => part.api as VoiceRecorderApi

function createApi(context: RootContext): Omit<VoiceRecorderApi, 'fieldScope'> {
  const controller = new VoiceRecorderController(context)
  const field = () =>
    (context.instance.api as unknown as VoiceRecorderApi).fieldScope() as FieldLike | undefined
  let focus: [unknown, (focused: boolean) => void] | undefined
  const track = (focused: boolean) => {
    const scope = field()
    if (!scope) return
    if (focus?.[0] !== scope.focusOwnerRef) {
      focus = [
        scope.focusOwnerRef,
        createFieldFocusTracker(
          () => isDisabled(context.state, context.options),
          scope.focusOwnerRef as never,
          (next) => field()?.setFocused(next),
        ),
      ]
    }
    focus[1](focused)
  }
  return {
    controller,
    focus: () => track(true),
    blur(event, root) {
      if (contains(root, event.relatedTarget as Element | null)) return
      const scope = field()
      scope?.setTouched(true)
      track(false)
      if (scope?.validationMode === 'onBlur') scope.validation.commit(controller.currentValue())
    },
  }
}

const VOICE_RECORDER_FIELD: GroupFieldKind = {
  value: (instance) => (instance.api as unknown as VoiceRecorderApi).controller.currentValue(),
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as VoiceRecorderOptions).name,
  }),
  formValue: (value) => value,
  filled: (value) => value != null,
  dirty: (value, initial) => (value ?? null) !== (initial ?? null),
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as VoiceRecorderOptions).name,
  beforeValidate: (instance) =>
    (instance.api as unknown as VoiceRecorderApi).controller.syncInput(),
  control: (instance) =>
    (instance.api as unknown as VoiceRecorderApi).controller.getTriggerElement(),
}

/**
 * A Voice Recorder's side of its Field (`GroupFieldLink`): the Root registers the recording and is
 * named by the Field's label, and the Trigger is the element a Form focuses.
 */
export class VoiceRecorderFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, VOICE_RECORDER_FIELD)
  }

  override sync(next: GroupFieldInput) {
    super.sync(next)
    const { controller } = this.instance.api as unknown as VoiceRecorderApi
    controller.syncLabel(next.labelable.labelId)
    controller.syncInput()
  }
}

const flag = (value: unknown) => (value ? '' : undefined)

const stateAttrs = {
  'data-status': (state: VoiceRecorderView) => statusOf(state),
  'data-error': (state: VoiceRecorderView) => errorOf(state) ?? undefined,
  'data-holding': (state: VoiceRecorderView) => flag(state.machine.holding),
  'data-cancel-armed': (state: VoiceRecorderView) => flag(state.machine.cancelArmed),
  'data-muted': (state: VoiceRecorderView) => flag(state.machine.muted),
  'data-disabled': (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
    flag(isDisabled(state, options)),
}

const partState = (state: VoiceRecorderView, options: VoiceRecorderOptions) => ({
  status: statusOf(state),
  error: errorOf(state),
  holding: state.machine.holding,
  cancelArmed: state.machine.cancelArmed,
  muted: state.machine.muted,
  disabled: isDisabled(state, options),
})

export interface VoiceRecorderButtonProps {
  nativeButton?: boolean | undefined
  focusableWhenDisabled?: boolean | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  text?: string | undefined
}

const isUnavailable = (
  button: VoiceRecorderButton,
  state: VoiceRecorderView,
  options: VoiceRecorderOptions,
) => isDisabled(state, options) || isVoiceRecorderButtonUnavailable(button, statusOf(state))

const buttonPressable = (button: VoiceRecorderButton) =>
  /* @__PURE__ */ pressable({
    slot: button,
    disabled: (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
      isUnavailable(button, state, options),
    native: (_: VoiceRecorderOptions, props: VoiceRecorderButtonProps) =>
      props.nativeButton ?? true,
    focusableWhenDisabled: (_: VoiceRecorderOptions, props: VoiceRecorderButtonProps) =>
      props.focusableWhenDisabled ?? true,
  })

function buttonSlot(button: VoiceRecorderButton) {
  return {
    props: {
      nativeButton: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
      }),
      focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
        default: true,
        doc: 'Whether the button stays focusable while a press of it does nothing.',
      }),
      'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      /** The text of the children outside `aria-hidden` elements, which names the button. */
      text: /* @__PURE__ */ opt.string({ internal: true }),
    },
    attrs: {
      'aria-label': (
        state: VoiceRecorderView,
        options: VoiceRecorderOptions,
        props: VoiceRecorderButtonProps,
      ) => {
        if (props['aria-label'] !== undefined) return props['aria-label']
        if (props['aria-labelledby'] !== undefined || (props.text ?? '').trim() !== '') {
          return undefined
        }
        return getVoiceRecorderButtonName(
          button,
          statusOf(state),
          getVoiceRecorderOptionLabels(options.labels),
        )
      },
      'aria-labelledby': (
        _: VoiceRecorderView,
        __: VoiceRecorderOptions,
        props: VoiceRecorderButtonProps,
      ) => props['aria-labelledby'],
      // `aria-disabled="false"` is left out.
      'aria-disabled': (
        state: VoiceRecorderView,
        options: VoiceRecorderOptions,
        props: VoiceRecorderButtonProps,
      ) =>
        isUnavailable(button, state, options) &&
        ((props.focusableWhenDisabled ?? true) || !(props.nativeButton ?? true))
          ? 'true'
          : undefined,
      ...stateAttrs,
      'data-disabled': (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
        flag(isUnavailable(button, state, options)),
    },
    bind: (el: Element, part: { api: unknown }) =>
      apiOf(part).controller.attachButton(button, el as HTMLElement),
    state: (state: VoiceRecorderView, options: VoiceRecorderOptions) => ({
      ...partState(state, options),
      disabled: isUnavailable(button, state, options),
    }),
  }
}

const HIDDEN_STYLE = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)
const INPUT_STYLE = /* @__PURE__ */ styleToString(visuallyHiddenInput as Record<string, unknown>)
const PINNED_STYLE = /* @__PURE__ */ styleToString(
  visuallyHiddenInputPinned as Record<string, unknown>,
)

const triggerSlot = /* @__PURE__ */ buttonSlot('trigger')
const pauseSlot = /* @__PURE__ */ buttonSlot('pause')
const cancelSlot = /* @__PURE__ */ buttonSlot('cancel')

/**
 * Voice Recorder as a primitive: a Root that holds one recording and records it with
 * `VoiceRecorderController`; the Trigger that starts and stops, or is held with `mode="hold"`;
 * Pause and Cancel; the Time with its hidden long form (`timeSpoken`) and its digits
 * (`timeDrawn`), whose texts are `getVoiceRecorderPartTime`'s; the Waveform, whose `rect`s are
 * `getVoiceRecorderWaveform`'s; the Audio, there while there is a recording; the Error, whose text
 * is `getVoiceRecorderErrorText`'s; and the Status the app places. The renderer renders `input` (the
 * file input, which the Field validates) as the Root's last child, and `VoiceRecorderFieldLink` is
 * the Root's Field side.
 */
export const voiceRecorderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'voice-recorder',
  options: voiceRecorderOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: (state: VoiceRecorderView) => state.value,
      disabled: isDisabled,
      parts: ['trigger', 'pause', 'cancel', 'time', 'waveform'],
    }),
    buttonPressable('trigger'),
    buttonPressable('pause'),
    buttonPressable('cancel'),
  ],
  state: () => ({
    machine: VOICE_RECORDER_IDLE,
    unsupported: null as DeviceErrorCode | null,
    elapsed: 0,
    levels: [] as readonly number[],
    url: undefined as string | undefined,
    hydrated: false,
  }),
  client: () => ({ hydrated: true }),
  api: (context) => {
    const { instance } = context
    // A renderer that keeps a destroyed instance (StrictMode) builds the api again.
    let api = apis.get(instance)
    if (!api) apis.set(instance, (api = createApi(context as unknown as RootContext)))
    const { controller } = api
    context.own(() => controller.dispose())
    return api
  },
  slots: (slot) => ({
    root: slot({
      props: {
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'group',
        id: (state) => state.field.id,
        'aria-label': (_, options, props) =>
          props['aria-label'] ?? getVoiceRecorderOptionLabels(options.labels).root,
        // The Trigger is what the Field describes; a group has no `aria-invalid`.
        'aria-describedby': () => undefined,
        'aria-invalid': () => undefined,
        ...stateAttrs,
      },
      on: {
        keydown: (event, part) => apiOf(part).controller.handleKeyDown(event),
        focusin: (_, part) => apiOf(part).focus(),
        focusout: (event, part) => apiOf(part).blur(event, part.el),
      },
      bind: (el, part) => apiOf(part).controller.attachRoot(el as HTMLElement),
      state: partState,
    }),
    trigger: slot({
      ...triggerSlot,
      attrs: {
        ...triggerSlot.attrs,
        'aria-pressed': (state) => (isVoiceRecorderCapturing(statusOf(state)) ? 'true' : 'false'),
        'aria-describedby': /* @__PURE__ */ ref('fieldDescription'),
        'data-mode': (_, options) => (options.mode === 'hold' ? 'hold' : undefined),
        // A slide would scroll the page.
        style: (_, options) => (options.mode === 'hold' ? 'touch-action:none' : undefined),
      },
      on: {
        pointerdown: (event, part) =>
          apiOf(part).controller.triggerPointerDown(event, part.el as HTMLElement),
        keydown: (event, part) =>
          apiOf(part).controller.triggerKeyDown(event, part.el as HTMLElement),
      },
      press: (part, event) => apiOf(part).controller.pressTrigger(event as MouseEvent),
    }),
    pause: slot({
      ...pauseSlot,
      press: (part, event) => apiOf(part).controller.pressPause(event),
    }),
    cancel: slot({
      ...cancelSlot,
      press: (part, event) => apiOf(part).controller.pressCancel(event),
    }),
    time: slot({
      props: {
        type: /* @__PURE__ */ opt.enum(['elapsed', 'remaining'] as const, {
          default: 'elapsed',
          doc: 'Which time to show: the time recorded, or the time left of `maxDuration`.',
        }),
      },
      attrs: { role: 'timer', 'data-type': (_, __, props) => props.type, ...stateAttrs },
      state: (state, options, props) => ({ ...partState(state, options), type: props.type }),
    }),
    timeSpoken: slot({ attrs: { style: HIDDEN_STYLE } }),
    timeDrawn: slot({ attrs: { 'aria-hidden': 'true' } }),
    waveform: slot({
      attrs: {
        'aria-hidden': 'true',
        focusable: 'false',
        fill: 'currentColor',
        viewBox: (_, options) => getVoiceRecorderViewBox(getVoiceRecorderBarCount(options.bars)),
        preserveAspectRatio: 'none',
        ...stateAttrs,
      },
      state: partState,
    }),
    audio: slot({
      attrs: { src: (state) => state.url, preload: 'metadata' },
      present: (state) => state.url !== undefined,
      instant: true,
    }),
    error: slot({
      attrs: { role: 'alert', 'data-error': (state) => errorOf(state) ?? undefined },
      present: (state) => errorOf(state) !== null,
      state: (state) => ({ error: errorOf(state) }),
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: HIDDEN_STYLE,
      },
      bind: (el, part) => apiOf(part).controller.attachStatus(el as HTMLElement),
    }),
    input: slot({
      attrs: {
        type: 'file',
        name: (state, options) => state.field.name ?? options.name,
        form: (_, options) => options.form,
        required: (_, options) => flag(options.required),
        disabled: (state, options) => flag(isDisabled(state, options)),
        tabindex: '-1',
        'aria-hidden': 'true',
        style: (state, options) =>
          (state.field.name ?? options.name) ? INPUT_STYLE : PINNED_STYLE,
      },
      on: {
        // It carries the recording and never picks a file.
        click: (event) => event.preventDefault(),
        focus: (_, part) => apiOf(part).controller.focusTrigger(),
        // Chrome shows no validation message for a zero-size input.
        invalid: (_, { el }) => {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
      },
      bind: (el, part) => apiOf(part).controller.attachInput(el as HTMLInputElement),
    }),
    // `fieldControl`'s references, named here so the parts' `ref` entries type-check.
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const voiceRecorderTags = {
  root: 'div',
  trigger: 'button',
  pause: 'button',
  cancel: 'button',
  time: 'span',
  timeSpoken: 'span',
  timeDrawn: 'span',
  waveform: 'svg',
  audio: 'audio',
  error: 'div',
  status: 'div',
  input: 'input',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const voiceRecorderSamples = {
  name: [undefined, 'message'],
  bars: [48, 3],
}

const STATE_ATTRIBUTES = {
  'data-status':
    'The status: `unsupported`, `idle`, `requesting`, `recording`, `paused`, `stopping` or\n`recorded`.',
  'data-error': 'The error, while there is one.',
  'data-holding': 'Present while the press that started the recording is held.',
  'data-cancel-armed': 'Present while letting go of the held press discards the recording.',
  'data-muted': 'Present while the browser or the device mutes the microphone.',
  'data-disabled': 'Present when the component is disabled.',
  'data-touched': 'Present when the field has been touched (when wrapped in Field.Root).',
  'data-dirty':
    'Present when the recording differs from the initial one (when wrapped in Field.Root).',
  'data-filled': 'Present when there is a recording (when wrapped in Field.Root).',
  'data-focused': 'Present when the recorder has focus (when wrapped in Field.Root).',
  'data-valid': 'Present when the field is valid (when wrapped in Field.Root).',
  'data-invalid': 'Present when the field is invalid (when wrapped in Field.Root).',
}
const BUTTON_ATTRIBUTES = {
  ...STATE_ATTRIBUTES,
  'data-disabled': 'Present while a press of the button does nothing.',
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const voiceRecorderDocs = {
  component: 'VoiceRecorder',
  source: 'packages/ui-dom/src/voice-recorder.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'VoiceRecorderRoot',
      description:
        'Groups all parts of the voice recorder and holds its recording.\nRenders a `<div>` element, with a hidden file input as its last child.',
      options: true,
      props: {
        value: {
          type: 'VoiceRecording | null',
          description: 'The recording. Use when controlled.',
        },
        defaultValue: {
          type: 'VoiceRecording | null',
          default: 'null',
          description:
            'The recording when the component is initially rendered. Use when uncontrolled.',
        },
        onValueChange: {
          type: '((value: VoiceRecording | null, eventDetails: VoiceRecorderRootChangeEventDetails) => void)',
          description:
            'Event handler called when a recording is made or discarded. The form already has the new\nrecording, so it can be submitted from here.',
        },
        onStatusChange: {
          type: '((status: VoiceRecorderStatus, eventDetails: VoiceRecorderRootChangeEventDetails) => void)',
        },
        onError: {
          type: '((error: VoiceRecorderError, eventDetails: VoiceRecorderRootChangeEventDetails) => void)',
        },
        mimeType: { type: 'string | readonly string[]' },
        constraints: { type: 'true | MediaTrackConstraints' },
        locale: { type: 'Intl.LocalesArgument' },
        labels: { type: 'Partial<VoiceRecorderLabels>' },
        actionsRef: { type: 'React.RefObject<VoiceRecorderActions | null>' },
      },
      attributes: STATE_ATTRIBUTES,
      cssVariables: {
        '--voice-recorder-level': {
          description: 'The level of the microphone, from 0 to 1. Set while recording.',
          type: 'number',
        },
        '--voice-recorder-cancel-progress': {
          description: 'How far a held press slid to discard, from 0 to 1. Set while it is held.',
          type: 'number',
        },
        '--voice-recorder-lock-progress': {
          description: 'How far a held press slid to lock, from 0 to 1. Set while it is held.',
          type: 'number',
        },
      },
    },
    Trigger: {
      slot: 'trigger',
      export: 'VoiceRecorderTrigger',
      description:
        'A toggle button that starts recording and stops it. Its name stays the same.\nRenders a `<button>` element.',
      attributes: { ...BUTTON_ATTRIBUTES, 'data-mode': 'Has the value `hold` with `mode="hold"`.' },
    },
    Pause: {
      slot: 'pause',
      export: 'VoiceRecorderPause',
      description: 'A button that pauses recording and resumes it.\nRenders a `<button>` element.',
      attributes: BUTTON_ATTRIBUTES,
    },
    Cancel: {
      slot: 'cancel',
      export: 'VoiceRecorderCancel',
      description:
        'A button that discards the recording, in progress or finished.\nRenders a `<button>` element.',
      attributes: BUTTON_ATTRIBUTES,
    },
    Time: {
      slot: 'time',
      export: 'VoiceRecorderTime',
      description:
        'The time recorded, or left: a hidden long form for screen readers and the drawn digits. It is\nnot announced as it changes.\nRenders a `<span>` element.',
      props: { type: { type: 'VoiceRecorderTimeType' } },
      attributes: { ...STATE_ATTRIBUTES, 'data-type': 'The time the part shows.' },
    },
    Waveform: {
      slot: 'waveform',
      export: 'VoiceRecorderWaveform',
      description:
        'The levels as bars in the current text color: live while recording, then those of the\nrecording. Hidden from screen readers.\nRenders an `<svg>` element.',
      attributes: STATE_ATTRIBUTES,
    },
    Audio: {
      slot: 'audio',
      export: 'VoiceRecorderAudio',
      description:
        'The recording to play. Rendered only while there is one. Use it as the `render` of a\nMediaPlayer.Media for the controls.\nRenders an `<audio>` element.',
    },
    Error: {
      slot: 'error',
      export: 'VoiceRecorderError',
      description:
        'What went wrong, announced at once. Rendered only while there is an error; its children\nreplace the text.\nRenders a `<div>` element.',
      attributes: { 'data-error': 'The error.' },
    },
    Status: {
      slot: 'status',
      export: 'VoiceRecorderStatus',
      description:
        'The visually hidden live region where a stop, a pause and the time limit are announced. Place\nit in the Root.\nRenders a `<div>` element.',
    },
  },
}

export const voiceRecorderTree: PartTree = {
  component: 'VoiceRecorder',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Message'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        children: [
          { part: 'Trigger' },
          { part: 'Pause' },
          { part: 'Cancel', children: ['Discard'] },
          { part: 'Time' },
          { part: 'Time', props: { type: 'remaining' } },
          { part: 'Waveform' },
          { part: 'Audio' },
          { part: 'Error' },
          { part: 'Status' },
        ],
      },
      { part: 'Field.Description', children: ['Up to two minutes'] },
    ],
  },
}

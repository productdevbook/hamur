import {
  PROMPT_INPUT_HISTORY_START,
  REASONS,
  canPromptInputSend,
  canPromptInputStop,
  createPromptInputStopDetails,
  createPromptInputSubmitDetails,
  getPromptInputEnterKeyHint,
  getPromptInputHistoryAnnouncement,
  getPromptInputKeyAction,
  getPromptInputKeyHint,
  getPromptInputLabels,
  getPromptInputStatus,
  getPromptInputSubmitState,
  isPromptInputBusy,
  isPromptInputComposing,
  isPromptInputEmpty,
  resolvePromptInputKeyMode,
  stepPromptInputHistory,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  PromptInputHistoryCursor,
  PromptInputLabels,
  PromptInputMessage,
  PromptInputStatus,
  PromptInputStopEventDetails,
  PromptInputStopReason,
  PromptInputSubmitAction,
  PromptInputSubmitEventDetails,
  PromptInputSubmitMode,
  PromptInputSubmitReason,
} from '@hamur/ui-core'
import { stateActionRunner } from '@hamur/ui-core/action'
import type { ActionRunner } from '@hamur/ui-core/action'
import { styleToString } from '@hamur/ui-core/props'
import { defineOptions, definePrimitive, linked, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Linked,
  PartContext,
  PartTree,
  Primitive,
  PrimitiveOptions,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { fileUploadLinks, onFileUploadLinks } from './file-upload-link'
import type { FileUploadLink } from './file-upload-link'
import { insertText } from './insert-text'
import { LiveStatus } from './live-status'
import { createMediaQuerySource } from './media-query'
import { getOrCreate } from './root-input'
import type { InlineCompletionApi, inlineCompletionPrimitive } from './inline-completion'
import { textareaAutosizePrimitive } from './textarea-autosize'
import type { TextareaAutosizeController } from './textarea-autosize'

/** A touch device with no fine pointer: Enter breaks the line there and Submit sends. */
export const PROMPT_INPUT_COARSE_QUERY = '(pointer: coarse) and (not (any-pointer: fine))'

export interface PromptInputActions {
  /** Sends the message as Enter does, when it can be sent. */
  submit(): void
  /** Stops the reply, when it can be stopped. */
  stop(): void
  /**
   * Inserts `text` at the caret, replacing the selection, as typing does (it can be undone); with
   * `replace`, the text before the caret that ends with it is replaced instead (a `/command`).
   */
  insertText(text: string, options?: { replace?: string | undefined }): void
}

const on = (flag: unknown) => (flag ? '' : undefined)

const promptInputOptions = /* @__PURE__ */ defineOptions({
  status: /* @__PURE__ */ opt.enum(['ready', 'submitted', 'streaming', 'error'] as const, {
    doc: 'The state of the reply: `submitted` and `streaming` turn the Submit into a stop button. Derived from `submitAction` when not given.',
  }),
  onSubmit: /* @__PURE__ */ opt.callback<
    (message: PromptInputMessage, details: PromptInputSubmitEventDetails) => void
  >({
    doc: 'Callback fired when a message is sent, with its text and files. Call `details.cancel()` to keep the draft.',
  }),
  submitAction: /* @__PURE__ */ opt.value<PromptInputSubmitAction>({
    doc: 'An async function run after `onSubmit` with the message and the details, which carry a `signal` a stop aborts. While its promise is pending, the status is `submitted`; when it rejects, the message is put back into an empty field.',
  }),
  onActionError: /* @__PURE__ */ opt.value<
    (error: unknown, details: PromptInputSubmitEventDetails) => void
  >({
    doc: 'Called with the reason when `submitAction` fails. Without it, the error is reported with `reportError`.',
  }),
  onStop: /* @__PURE__ */ opt.callback<(details: PromptInputStopEventDetails) => void>({
    doc: 'Callback fired when the reply is stopped: a press of the Submit while busy, Escape with `stopOnEscape`, or `actionsRef.current.stop()`.',
  }),
  submitMode: /* @__PURE__ */ opt.enum(['auto', 'enter', 'mod-enter', 'none'] as const, {
    default: 'auto',
    doc: 'Which keys send: `enter` (Shift+Enter breaks the line), `mod-enter` (Control or Command+Enter), `none` (only the Submit), or `auto`: `enter`, and on a touch device only the Submit.',
  }),
  stopOnEscape: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether Escape in the Input stops the reply.',
  }),
  history: /* @__PURE__ */ opt.value<readonly string[]>({
    doc: "The user's earlier messages, oldest first: ArrowUp at the start of the Input recalls them, ArrowDown at the end goes back.",
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<PromptInputLabels>>({
    doc: 'The texts the component adds: the Submit names, the key description and the announcements.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: PromptInputActions | null } | undefined>({
    doc: 'A ref to imperative actions: `submit()`, `stop()` and `insertText(text, { replace })`.',
  }),
})

type RootOptions = ResolvedOptions<typeof promptInputOptions>

export interface PromptInputRootView {
  /** The Input's text. */
  readonly text: string
  /** The count of files of the components inside the Root that have some. */
  readonly files: number
  readonly filesPending: boolean
  /** Whether the Submit has text of its own, which names it. */
  readonly submitText: boolean
  readonly coarse: boolean
  readonly apple: boolean
  readonly pending: boolean
  readonly actionError: unknown
}

interface SubmitProps {
  disabled?: boolean | undefined
  'aria-labelledby'?: string | undefined
}

const statusOf = (state: PromptInputRootView, options: RootOptions): PromptInputStatus =>
  getPromptInputStatus({
    status: options.status,
    pending: state.pending,
    failed: state.actionError !== undefined,
  })
const busyOf = (state: PromptInputRootView, options: RootOptions) =>
  isPromptInputBusy(statusOf(state, options))
const emptyOf = (state: PromptInputRootView) => isPromptInputEmpty(state.text, state.files)
const canSendOf = (state: PromptInputRootView, options: RootOptions, props?: SubmitProps) =>
  canPromptInputSend({
    disabled: options.disabled,
    submitDisabled: Boolean(props?.disabled),
    busy: busyOf(state, options),
    empty: emptyOf(state),
    filesPending: state.filesPending,
  })
const canStopOf = (state: PromptInputRootView, options: RootOptions) =>
  canPromptInputStop({
    disabled: options.disabled,
    busy: busyOf(state, options),
    onStop: options.onStop !== undefined,
    pending: state.pending,
  })
const submitStateOf = (state: PromptInputRootView, options: RootOptions, props?: SubmitProps) =>
  getPromptInputSubmitState(
    busyOf(state, options),
    canSendOf(state, options, props),
    canStopOf(state, options),
  )

/** The key description's text, `''` when there is none (the Input renders the `keyHint` part). */
export const promptInputKeyHint = (state: unknown, options: unknown) => {
  const view = state as PromptInputRootView
  const flags = options as RootOptions
  return getPromptInputKeyHint(flags.labels, flags.submitMode, view.coarse, view.apple)
}

const statusStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

const isThenable = (value: unknown): value is PromiseLike<unknown> =>
  typeof (value as { then?: unknown } | null)?.then === 'function'

type RootContext = {
  readonly state: PromptInputRootView
  readonly options: RootOptions
  readonly instance: AnyInstance
  set(key: string, value: unknown): void
  own(cleanup: () => void): void
}

/**
 * Writes `text` into the field as an edit (the field's `input` event follows), so a controlled
 * value and another component on the element (Mention Input) follow, with the caret at `caret`.
 */
function writeText(element: HTMLTextAreaElement, text: string, caret: 'start' | 'end') {
  if (element.value === text) {
    const at = caret === 'start' ? 0 : text.length
    element.setSelectionRange(at, at)
    return
  }
  element.setRangeText(text, 0, element.value.length, caret === 'start' ? 'start' : 'end')
  if (caret === 'start') element.setSelectionRange(0, 0)
  const EventConstructor = ownerWindow(element).InputEvent ?? InputEvent
  element.dispatchEvent(
    new EventConstructor('input', {
      bubbles: true,
      inputType: 'insertReplacementText',
      data: text,
    }),
  )
}

/**
 * The runtime of one Prompt Input: the send (the message, the clear at send, the action and the
 * restore after its failure), the stop, the keys of the Input, the recall of earlier messages, the
 * sources of files inside the form and the status region.
 */
export class PromptInputController {
  private form: HTMLFormElement | null = null
  private input: HTMLTextAreaElement | null = null
  private submitElement: HTMLButtonElement | null = null
  private submitProps: SubmitProps = {}
  /** The sources of files inside the form, with what stops watching each. */
  private readonly fileSources = new Map<FileUploadLink, () => void>()
  private readonly liveStatus = new LiveStatus()
  private cursor: PromptInputHistoryCursor = PROMPT_INPUT_HISTORY_START
  /** The message of the last send while its action may still fail, and whether it was replaced since. */
  private sent: {
    message: PromptInputMessage
    /** The files each source gave. */
    sources: readonly (readonly [FileUploadLink, readonly File[]])[]
    edited: boolean
  } | null = null
  /** A failed message the field could not take back: the newest entry to recall. */
  private kept: string | null = null
  private stopController: AbortController | null = null
  private writing = false
  private nextReason: PromptInputSubmitReason | null = null
  private runner: ActionRunner<PromptInputMessage> | null = null

  constructor(private readonly context: RootContext) {}

  private get options() {
    return this.context.options
  }

  private get state() {
    return this.context.state
  }

  readonly actions: PromptInputActions = {
    submit: () => this.requestSubmit(REASONS.imperativeAction),
    stop: () => this.stop(REASONS.imperativeAction),
    insertText: (text, options) => this.insertText(text, options?.replace),
  }

  attachRoot(form: HTMLFormElement) {
    this.form = form
    const win = ownerWindow(form)
    const source = createMediaQuerySource(PROMPT_INPUT_COARSE_QUERY, {
      matchMedia: typeof win.matchMedia === 'function' ? win.matchMedia.bind(win) : undefined,
    })
    const read = () => this.context.set('coarse', source.getSnapshot())
    read()
    const stops = [source.subscribe(read), onFileUploadLinks(() => this.findFileSources())]
    this.findFileSources()
    const { actionsRef } = this.options
    if (actionsRef) actionsRef.current = this.actions
    return () => {
      for (const stop of stops) stop()
      if (actionsRef?.current === this.actions) actionsRef.current = null
      this.setFileSources([])
      if (this.form === form) this.form = null
    }
  }

  private findFileSources() {
    const form = this.form
    this.setFileSources(
      form ? fileUploadLinks().filter((link) => contains(form, link.element)) : [],
    )
  }

  private setFileSources(links: readonly FileUploadLink[]) {
    const known = [...this.fileSources.keys()]
    if (known.length === links.length && links.every((link) => this.fileSources.has(link))) return
    for (const [link, stop] of this.fileSources) {
      if (links.includes(link)) continue
      stop()
      this.fileSources.delete(link)
    }
    for (const link of links) {
      if (this.fileSources.has(link)) continue
      this.fileSources.set(link, () => {})
      const stop = link.watch(() => {
        if (this.sent && (link.files().length > 0 || link.isTaken?.())) this.sent.edited = true
        this.readFiles()
      })
      this.fileSources.set(link, stop)
    }
    this.readFiles()
  }

  private readFiles() {
    const links = [...this.fileSources.keys()]
    this.context.set(
      'files',
      links.reduce((count, link) => count + link.files().length, 0),
    )
    this.context.set(
      'filesPending',
      links.some((link) => link.pending()),
    )
  }

  attachInput(element: HTMLTextAreaElement) {
    this.input = element
    const listener = () => {
      this.setText(element.value)
      if (this.writing) return
      this.cursor = PROMPT_INPUT_HISTORY_START
      if (this.sent && element.value !== '') this.sent.edited = true
    }
    element.addEventListener('input', listener)
    this.setText(element.value)
    return () => {
      element.removeEventListener('input', listener)
      if (this.input === element) this.input = null
    }
  }

  setText(text: string) {
    if (text !== this.state.text) this.context.set('text', text)
  }

  attachSubmit(element: HTMLElement, props: () => SubmitProps) {
    this.submitElement = element as HTMLButtonElement
    const read = () => {
      this.submitProps = props()
      this.context.set('submitText', (element.textContent ?? '').trim() !== '')
    }
    read()
    const MutationObserverConstructor = ownerWindow(element).MutationObserver
    const observer = MutationObserverConstructor ? new MutationObserverConstructor(read) : undefined
    observer?.observe(element, { childList: true, characterData: true, subtree: true })
    return {
      update: read,
      detach: () => {
        observer?.disconnect()
        if (this.submitElement === element) {
          this.submitElement = null
          this.submitProps = {}
        }
      },
    }
  }

  attachStatus(element: HTMLElement) {
    this.liveStatus.setStatusElement(element)
    return () => this.liveStatus.setStatusElement(null)
  }

  private announce(text: string) {
    this.liveStatus.announce(text)
  }

  private get labels() {
    return getPromptInputLabels(this.options.labels)
  }

  private canSend() {
    return canSendOf(this.state, this.options, this.submitProps)
  }

  private canStop() {
    return canStopOf(this.state, this.options)
  }

  /** The keys of the Input, after the other handlers on the element (Mention Input's). */
  keydown(event: KeyboardEvent, element: HTMLTextAreaElement) {
    const native = toNativeEvent(event) as KeyboardEvent
    const history = this.history()
    const action = getPromptInputKeyAction({
      key: native.key,
      shiftKey: native.shiftKey,
      ctrlKey: native.ctrlKey,
      metaKey: native.metaKey,
      altKey: native.altKey,
      composing: isPromptInputComposing(native),
      prevented: native.defaultPrevented,
      mode: resolvePromptInputKeyMode(this.options.submitMode, this.state.coarse),
      selectionStart: element.selectionStart ?? 0,
      selectionEnd: element.selectionEnd ?? 0,
      length: element.value.length,
      popupOpen: element.getAttribute('aria-expanded') === 'true',
      popupHighlighted: Boolean(element.getAttribute('aria-activedescendant')),
      historyCount: history.length,
      recalling: this.cursor.index !== null,
      busy: busyOf(this.state, this.options),
      canSend: this.canSend(),
      canStop: this.canStop(),
      stopOnEscape: this.options.stopOnEscape,
    })
    if (action === null) return
    native.preventDefault()
    if (action === 'send') {
      this.requestSubmit(REASONS.keyboard)
    } else if (action === 'previous' || action === 'next') {
      this.recall(action, element, history)
    } else if (action === 'stop') {
      this.stop(REASONS.escapeKey, native)
    }
  }

  private history() {
    const history = this.options.history ?? []
    return this.kept === null ? history : [...history, this.kept]
  }

  private recall(
    direction: 'previous' | 'next',
    element: HTMLTextAreaElement,
    history: readonly string[],
  ) {
    const step = stepPromptInputHistory(history, this.cursor, direction, element.value)
    if (!step) return
    this.cursor = step.cursor
    this.writing = true
    try {
      writeText(element, step.text, direction === 'previous' ? 'start' : 'end')
    } finally {
      this.writing = false
    }
    this.announce(getPromptInputHistoryAnnouncement(this.options.labels, step.position))
  }

  /** Submits the form with the Submit as its submitter, so the form's `submit` event sends. */
  private requestSubmit(reason: PromptInputSubmitReason) {
    const form = this.form
    if (!form || !this.canSend()) return
    const submitter = this.submitElement
    this.nextReason = reason
    try {
      if (
        submitter &&
        (submitter as HTMLButtonElement).form === form &&
        submitter.type === 'submit'
      ) {
        form.requestSubmit(submitter)
      } else {
        form.requestSubmit()
      }
    } finally {
      this.nextReason = null
    }
  }

  /** The form's `submit` event: the send. */
  submit(event: Event) {
    const reason = this.nextReason ?? REASONS.submitPress
    this.nextReason = null
    const { onSubmit, submitAction } = this.options
    if (!this.canSend()) {
      event.preventDefault()
      return
    }
    if (!onSubmit && !submitAction) return
    event.preventDefault()
    this.send(reason, event)
  }

  private send(reason: PromptInputSubmitReason, event: Event) {
    const input = this.input
    const text = input?.value ?? this.state.text
    const sources = [...this.fileSources.keys()].map((link) => [link, [...link.files()]] as const)
    const files = sources.flatMap(([, own]) => own)
    const message: PromptInputMessage = { text, files }
    const details = createPromptInputSubmitDetails(reason, event, this.submitElement ?? undefined)
    this.options.onSubmit?.(message, details)
    if (details.isCanceled) return
    this.cursor = PROMPT_INPUT_HISTORY_START
    this.kept = null
    this.sent = { message, sources, edited: false }
    this.writing = true
    try {
      if (input) writeText(input, '', 'end')
      else this.setText('')
    } finally {
      this.writing = false
    }
    for (const [link, own] of sources) if (own.length > 0) link.write([], event)
    this.announce(this.labels.sent)
    if (this.options.submitAction) {
      this.runner ??= stateActionRunner<PromptInputMessage>(
        this.context as never,
        'block',
        () => this.options.submitAction && this.runAction,
        true,
      )
      this.runner.request(message, details as never)
    }
  }

  private runAction = (message: PromptInputMessage, details: { signal: AbortSignal }) => {
    const action = this.options.submitAction!
    const controller = new AbortController()
    const run = details.signal
    if (run.aborted) controller.abort()
    else run.addEventListener('abort', () => controller.abort(), { once: true })
    ;(details as { signal: AbortSignal }).signal = controller.signal
    this.stopController = controller
    const settle = () => {
      if (this.stopController === controller) this.stopController = null
    }
    let result: unknown
    try {
      result = action(message, details as never)
    } catch (error) {
      settle()
      this.failed(message)
      throw error
    }
    if (!isThenable(result)) {
      settle()
      return result
    }
    const stopped = new Promise<void>((resolve) => {
      controller.signal.addEventListener('abort', () => resolve(), { once: true })
    })
    return Promise.race([
      Promise.resolve(result).then(
        () => settle(),
        (error: unknown) => {
          settle()
          if (controller.signal.aborted) return undefined
          this.failed(message)
          throw error
        },
      ),
      stopped,
    ])
  }

  /** Puts the message back into an empty field with no new files, else offers it to recall. */
  private failed(message: PromptInputMessage) {
    const sent = this.sent
    this.sent = null
    this.announce(this.labels.failed)
    const input = this.input
    const untouched =
      sent?.message === message &&
      !sent.edited &&
      (input?.value ?? '') === '' &&
      ![...this.fileSources.keys()].some((link) => link.files().length > 0 || link.isTaken?.())
    if (!untouched) {
      if (message.text !== '') this.kept = message.text
      return
    }
    if (input) {
      this.writing = true
      try {
        writeText(input, message.text, 'end')
      } finally {
        this.writing = false
      }
    }
    const mounted = new Set(this.fileSources.keys())
    for (const [link] of sent.sources) mounted.delete(link)
    for (const [link, own] of sent.sources) {
      // A source that was mounted again since is a new one of its kind.
      const target = this.fileSources.has(link)
        ? link
        : [...mounted].find((next) => next.kind === link.kind)
      if (!target) continue
      mounted.delete(target)
      if (own.length > 0) target.write(own)
    }
  }

  /** A press of the Submit: a stop while busy; a send is the form's own submission. */
  pressSubmit(event: Event) {
    if (!busyOf(this.state, this.options)) {
      if (!this.canSend()) event.preventDefault()
      return
    }
    event.preventDefault()
    this.stop(REASONS.cancelPress, toNativeEvent(event))
  }

  /** Keeps focus in the Input on a pointer press of the Submit. */
  keepFocus(event: Event) {
    const input = this.input
    if (input && activeElement(ownerDocument(input)) === input) event.preventDefault()
  }

  stop(reason: PromptInputStopReason, event?: Event) {
    if (!this.canStop()) return
    const details = createPromptInputStopDetails(reason, event, this.submitElement ?? undefined)
    this.options.onStop?.(details)
    if (details.isCanceled) return
    this.sent = null
    this.stopController?.abort()
    this.stopController = null
    this.announce(this.labels.stopped)
  }

  private insertText(text: string, replace: string | undefined) {
    const element = this.input
    if (!element || element.disabled || element.readOnly) return
    let start = element.selectionStart ?? element.value.length
    const end = element.selectionEnd ?? start
    if (replace) {
      const before = element.value.slice(0, start)
      if (!before.endsWith(replace)) return
      start -= replace.length
    }
    insertText(element, text, start, replace ? start + replace.length : end)
  }

  dispose() {
    this.stopController?.abort()
    this.stopController = null
    this.setFileSources([])
  }
}

export interface PromptInputApi {
  readonly controller: PromptInputController
}

const controllers = new WeakMap<object, PromptInputController>()
const apiOf = (part: PartContext) => part.api as PromptInputApi

/**
 * PromptInput as a primitive (01 · The primitive): the Root (`root`, a `form`) holds the status,
 * the text and the files of the message and sends it; `submit` is the one button that sends, or
 * stops while the reply is pending or streaming; `status` is the polite region the Root renders as
 * its last child, and `keyHint` the key description the Input renders after itself with the id it
 * also gives the Input's `aria-describedby`. The Input is `promptInputInputPrimitive`, linked to
 * the Root's instance. The runtime is `PromptInputController`.
 */
export const promptInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'prompt-input',
  options: promptInputOptions,
  state: () => ({
    text: '',
    files: 0,
    filesPending: false,
    submitText: false,
    coarse: false,
    apple: false,
    pending: false,
    actionError: undefined as unknown,
  }),
  client: () => ({ apple: platform.os.apple }),
  api: (context): PromptInputApi => {
    const controller = getOrCreate(
      controllers,
      context.instance,
      () => new PromptInputController(context as unknown as RootContext),
    )
    context.own(() => controller.dispose())
    return { controller }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-status': (state, options) => statusOf(state, options),
        'data-busy': (state, options) => on(busyOf(state, options)),
        'data-empty': (state) => on(emptyOf(state)),
        'data-disabled': (_, options) => on(options.disabled),
        'data-pending': (state) => on(state.pending),
      },
      on: {
        submit: (event, part) => apiOf(part).controller.submit(event),
      },
      bind: (el, part) => apiOf(part).controller.attachRoot(el as HTMLFormElement),
      state: (state, options) => ({
        status: statusOf(state, options),
        busy: busyOf(state, options),
        empty: emptyOf(state),
        disabled: options.disabled,
        pending: state.pending,
      }),
    }),
    submit: slot({
      props: {
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether sending is blocked, by Enter too: while files upload, for example.',
        }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        type: (state, options, props) =>
          submitStateOf(state, options, props).action === 'send' ? 'submit' : 'button',
        'aria-disabled': (state, options, props) =>
          submitStateOf(state, options, props).available ? undefined : 'true',
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-label': (state, options, props) => {
          if (props['aria-labelledby'] != null || state.submitText) return undefined
          const labels = getPromptInputLabels(options.labels)
          return submitStateOf(state, options, props).action === 'send' ? labels.send : labels.stop
        },
        'data-action': (state, options, props) => submitStateOf(state, options, props).action,
        'data-busy': (state, options) => on(busyOf(state, options)),
        'data-disabled': (state, options, props) =>
          on(!submitStateOf(state, options, props).available),
      },
      on: {
        click: (event, part) => apiOf(part).controller.pressSubmit(event),
        pointerdown: (event, part) => apiOf(part).controller.keepFocus(event),
        mousedown: (event, part) => apiOf(part).controller.keepFocus(event),
      },
      bind: (el, part) => {
        const link = apiOf(part).controller.attachSubmit(
          el as HTMLElement,
          () => part.props as SubmitProps,
        )
        const stop = part.watchProps?.(link.update)
        return () => {
          stop?.()
          link.detach()
        }
      },
      state: (state, options, props) => {
        const submit = submitStateOf(state, options, props)
        return {
          action: submit.action,
          busy: busyOf(state, options),
          disabled: !submit.available,
        }
      },
    }),
    keyHint: slot({
      present: (state, options) => promptInputKeyHint(state, options) !== '',
      attrs: { style: statusStyle },
    }),
    status: slot({
      attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', style: statusStyle },
      bind: (el, part) => apiOf(part).controller.attachStatus(el as HTMLElement),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const promptInputTags = {
  root: 'form',
  submit: 'button',
  keyHint: 'span',
  status: 'span',
} as const

// ---------------------------------------------------------------------------------------------
// The Input
// ---------------------------------------------------------------------------------------------

const base = textareaAutosizePrimitive.definition

const promptInputInputOptions = /* @__PURE__ */ defineOptions({
  ...base.options,
  /** The enclosing PromptInput.Root's instance. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
  completion: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
})

type RootLink = Linked<typeof promptInputPrimitive>
interface InputView {
  readonly root: RootLink | undefined
  readonly completion: Linked<typeof inlineCompletionPrimitive> | undefined
  readonly field: { readonly disabled: boolean; readonly name?: string | undefined }
  readonly value?: unknown
}
interface InputFlags {
  readonly disabled: boolean
  readonly name?: string | undefined
}

const rootState = (state: InputView) => state.root?.state as unknown as PromptInputRootView
const rootOptions = (state: InputView) => state.root?.options as unknown as RootOptions | undefined
const inputDisabled = (state: InputView, options: InputFlags) =>
  Boolean(options.disabled || state.field.disabled || rootOptions(state)?.disabled)
const inputBusy = (state: InputView) => {
  const flags = rootOptions(state)
  return flags ? busyOf(rootState(state), flags) : false
}
const completionOf = (state: InputView) =>
  (state.completion?.instance.api as InlineCompletionApi | undefined)?.controller
const inputEmpty = (state: InputView) => (state.root ? emptyOf(rootState(state)) : true)

type BaseSlot = {
  attrs: Record<string, unknown>
  bind: (el: Element, part: PartContext) => void | (() => void)
  state: (state: unknown, options: unknown, props: unknown) => object
}

/**
 * PromptInput.Input as a primitive: Textarea Autosize's (a native `<textarea>` that is its Field's
 * control, sized to its text between `minRows` and `maxRows`), named `message` by default, linked
 * to its Root's instance (`root`). Its keys are the Root controller's, after the element's other
 * handlers; its text is the message's.
 */
const promptInputInputDefinition = /* @__PURE__ */ definePrimitive({
  name: 'prompt-input-input',
  options: promptInputInputOptions,
  uses: base.uses as never,
  state: (options) => ({
    ...(base.state!(options as never) as { initialRows: number }),
    root: {
      ...linked<typeof promptInputPrimitive>(),
      initial: (options as { root?: AnyInstance }).root,
    } as unknown as ReturnType<typeof linked<typeof promptInputPrimitive>>,
    completion: {
      ...linked<typeof inlineCompletionPrimitive>(),
      initial: (options as { completion?: AnyInstance }).completion,
    } as unknown as ReturnType<typeof linked<typeof inlineCompletionPrimitive>>,
  }),
  api: base.api as never,
  slots: (slot) => {
    const own = (base.slots!(slot as never) as { root: BaseSlot }).root
    return {
      root: slot({
        attrs: {
          ...(own.attrs as Record<string, never>),
          name: (state: InputView, options: InputFlags) =>
            state.field.name ?? options.name ?? 'message',
          disabled: (state: InputView, options: InputFlags) => on(inputDisabled(state, options)),
          'data-disabled': (state: InputView, options: InputFlags) =>
            on(inputDisabled(state, options)),
          enterkeyhint: (state: InputView) => {
            const flags = rootOptions(state)
            return flags
              ? getPromptInputEnterKeyHint(flags.submitMode, rootState(state).coarse)
              : undefined
          },
          'data-busy': (state: InputView) => on(inputBusy(state)),
          'data-empty': (state: InputView) => on(inputEmpty(state)),
          writingsuggestions: (state: InputView) => (state.completion ? 'false' : undefined),
          'data-suggestion': (state: InputView) => on(state.completion?.state.shown),
        },
        on: {
          keydown: (event, part) => {
            completionOf(part.state as InputView)?.keydown(event, part.el)
            const api = (part.state as InputView).root?.instance.api as PromptInputApi | undefined
            api?.controller.keydown(event, part.el as HTMLTextAreaElement)
          },
        },
        bind: (el, part) => {
          const release = own.bind(el, part)
          const state = () => part.state as InputView
          const api = state().root?.instance.api as PromptInputApi | undefined
          const detach = api?.controller.attachInput(el as HTMLTextAreaElement)
          const { controller: sizing, instance } = part.api as {
            controller: TextareaAutosizeController
            instance: AnyInstance
          }
          const completion = completionOf(state())
          const detachCompletion = completion?.attachInput(el as HTMLTextAreaElement, sizing)
          const stop = instance.watch((tracker) => {
            const value = (instance.view(tracker).state as InputView).value
            if (value != null) api?.controller.setText(String(value))
            completion?.valueChanged()
          })
          return () => {
            stop()
            detachCompletion?.()
            detach?.()
            release?.()
          }
        },
        state: (state: InputView, options: InputFlags) => ({
          ...own.state(state, options, {}),
          disabled: inputDisabled(state, options),
          busy: inputBusy(state),
          empty: inputEmpty(state),
        }),
      }),
    }
  },
})

/** The cast to `never` of `uses` leaves the definition's types `never`; the options are the element's and the Root link. */
export const promptInputInputPrimitive = promptInputInputDefinition as Primitive<
  typeof promptInputInputOptions & PrimitiveOptions<typeof textareaAutosizePrimitive>,
  never,
  never,
  never
>

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const promptInputInputTags = { root: 'textarea' } as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const promptInputSamples = {}

export const promptInputTree: PartTree = {
  component: 'PromptInput',
  root: {
    part: 'Root',
    keep: true,
    options: true,
    handlers: { onSubmit: true },
    children: [
      { part: 'Input', props: { 'aria-label': 'Message', placeholder: 'Ask anything' } },
      { part: 'Submit', children: ['Send'] },
    ],
  },
}

export type { PromptInputSubmitMode }

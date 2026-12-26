import {
  REASONS,
  createGenericEventDetails,
  getClipboardAnnouncement,
  getClipboardFailure,
  getClipboardTimeoutDelay,
} from '@hamur/ui-core'
import type {
  ClipboardFailure,
  ClipboardLabels,
  ClipboardState,
  ClipboardStatus,
  ClipboardStatusChangeEventDetails,
  ClipboardValue,
  Props,
} from '@hamur/ui-core'
import {
  getClipboardInputValue,
  getClipboardLabels,
  isClipboardTriggerNamed,
} from '@hamur/ui-core/clipboard'
import { definePrimitive, defineOptions, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type { Context, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { LiveStatus } from './live-status'
import { Timeout } from './popups/timeout'
import type { PartTree } from '@hamur/ui-core/primitive/index'

interface ClipboardLike {
  writeText(text: string): Promise<void>
  write?(items: unknown[]): Promise<void>
}

type ClipboardWindow = Window & {
  ClipboardItem?: new (items: Record<string, Promise<Blob>>) => unknown
  Blob?: typeof Blob
}

/** A failure of the value itself, told apart from the write's own rejection. */
class ClipboardValueError {
  constructor(readonly error: unknown) {}
}

function getClipboard(win: Window | null | undefined): ClipboardLike | null {
  const clipboard = win?.navigator?.clipboard as ClipboardLike | undefined
  return clipboard && typeof clipboard.writeText === 'function' ? clipboard : null
}

/** Whether the window can write text to the clipboard. `false` without a window. */
export function isClipboardWriteSupported(win: Window | null | undefined) {
  return getClipboard(win) !== null
}

/**
 * Writes `value` to the clipboard of `win`, synchronously up to the browser's call: a string with
 * `writeText`; a function is called once, its promise written as a `ClipboardItem` where the
 * window has one and `write`, otherwise awaited and then written with `writeText`. A value that
 * throws or rejects rejects with a `ClipboardValueError`; `getClipboardWriteFailure` reads both.
 */
export function writeClipboardValue(win: Window, value: ClipboardValue): Promise<void> {
  const clipboard = getClipboard(win)!
  let result: string | PromiseLike<string>
  try {
    result = typeof value === 'function' ? value() : value
  } catch (error) {
    return Promise.reject(new ClipboardValueError(error))
  }
  try {
    if (typeof result === 'string') {
      return Promise.resolve(clipboard.writeText(result))
    }
    const text = Promise.resolve(result)
    const { ClipboardItem, Blob: BlobType = Blob } = win as ClipboardWindow
    if (typeof ClipboardItem === 'function' && typeof clipboard.write === 'function') {
      let valueError: ClipboardValueError | null = null
      const data = text.then(
        (resolved) => new BlobType([resolved], { type: 'text/plain' }),
        (error) => {
          valueError = new ClipboardValueError(error)
          throw error
        },
      )
      data.catch(() => {})
      return Promise.resolve(clipboard.write([new ClipboardItem({ 'text/plain': data })])).catch(
        (error) => {
          throw valueError ?? error
        },
      )
    }
    return text.then(
      (resolved) => clipboard.writeText(resolved),
      (error) => {
        throw new ClipboardValueError(error)
      },
    )
  } catch (error) {
    return Promise.reject(error)
  }
}

/** The failure code and the error of a rejection of `writeClipboardValue`. */
export function getClipboardWriteFailure(rejection: unknown): {
  failure: ClipboardFailure
  error: unknown
} {
  if (rejection instanceof ClipboardValueError) {
    return { failure: 'value-error', error: rejection.error }
  }
  return { failure: getClipboardFailure(rejection), error: rejection }
}

/** The Trigger's text outside its `aria-hidden` descendants (the Indicator). */
export function getClipboardTriggerText(element: Element) {
  const clone = element.cloneNode(true) as Element
  for (const hidden of Array.from(clone.querySelectorAll('[aria-hidden="true"]'))) {
    hidden.remove()
  }
  return clone.textContent ?? ''
}

export interface ClipboardControllerParams {
  value: ClipboardValue
  timeout: number
  disabled: boolean
  labels: ClipboardLabels
  /** Stores the new status and reports it (`onStatusChange`); called once per change. */
  setStatus(status: ClipboardStatus, eventDetails: ClipboardStatusChangeEventDetails): void
}

/**
 * The status machine of `Clipboard.Root` (decision 57): a Trigger press writes the value and goes
 * `copying`, then `copied` or `failed`; a copy from the Input goes `copied`; `timeout` returns to
 * `idle`. It owns the timer and the status region, ignores a press while `copying` and drops a
 * pending result after `dispose()`.
 */
export class ClipboardController {
  private status: ClipboardStatus = 'idle'
  private token = 0
  private interrupted = false
  private readonly timeout = new Timeout()
  private readonly liveStatus = new LiveStatus()

  constructor(private readonly getParams: () => ClipboardControllerParams) {}

  getStatus() {
    return this.status
  }

  /** The Trigger's `click`: writes the value, synchronously in the click. */
  press(event: Event, trigger: Element | null) {
    const { disabled, value } = this.getParams()
    if (disabled || this.status === 'copying') {
      return
    }
    this.timeout.clear()
    const token = ++this.token
    this.change('copying', createGenericEventDetails(REASONS.triggerPress, event))
    const win = trigger ? ownerWindow(trigger) : null
    if (!win || !isClipboardWriteSupported(win)) {
      this.fail(event, 'unsupported', undefined)
      return
    }
    writeClipboardValue(win, value).then(
      () => {
        if (token === this.token) {
          this.change('copied', createGenericEventDetails(REASONS.triggerPress, event))
        }
      },
      (rejection) => {
        if (token === this.token) {
          const { failure, error } = getClipboardWriteFailure(rejection)
          this.fail(event, failure, error)
        }
      },
    )
  }

  /** The Input's native `copy`: `copied` when it copies a selection; the browser wrote it. */
  handleInputCopy(event: Event, input: HTMLInputElement) {
    if (this.getParams().disabled || this.status === 'copying') {
      return
    }
    if ((input.selectionStart ?? 0) === (input.selectionEnd ?? 0)) {
      return
    }
    this.timeout.clear()
    this.token += 1
    this.change('copied', createGenericEventDetails(REASONS.inputCopy, event))
  }

  /** The Input's `focus`: selects its whole value. */
  handleInputFocus(input: HTMLInputElement) {
    input.select()
  }

  /** Registers the status region the Root renders as its last child. */
  setStatusElement(element: HTMLElement | null) {
    this.liveStatus.setStatusElement(element)
    if (element && this.interrupted) {
      this.interrupted = false
      this.change('idle', createGenericEventDetails(REASONS.none))
    }
  }

  getStatusProps(): Props {
    return this.liveStatus.getStatusProps()
  }

  /** Clears the timer and drops a pending result; `setStatusElement` then returns to `idle`. */
  dispose() {
    this.interrupted ||= this.status === 'copying' || this.timeout.isStarted()
    this.timeout.clear()
    this.token += 1
  }

  private fail(event: Event, failure: ClipboardFailure, error: unknown) {
    this.change(
      'failed',
      createGenericEventDetails(REASONS.triggerPress, event, { failure, error }),
    )
  }

  private change(status: ClipboardStatus, details: object) {
    this.status = status
    const params = this.getParams()
    params.setStatus(status, details as ClipboardStatusChangeEventDetails)
    if (status === 'idle') {
      this.liveStatus.clear()
      return
    }
    if (status === 'copying') {
      return
    }
    this.liveStatus.announce(getClipboardAnnouncement(status, params.labels))
    const delay = getClipboardTimeoutDelay(params.timeout)
    if (delay !== null) {
      this.timeout.start(delay, () => {
        this.change('idle', createGenericEventDetails(REASONS.none))
      })
    }
  }
}

/**
 * Reports the Trigger's text (`getClipboardTriggerText`) now and again each time its content
 * changes, since the children change without a prop of the Trigger changing. Returns the stop.
 */
export function observeTriggerText(element: Element, onText: (text: string) => void) {
  onText(getClipboardTriggerText(element))
  const observer = new (ownerWindow(element).MutationObserver)(() =>
    onText(getClipboardTriggerText(element)),
  )
  // A part inside that hides its text writes `aria-hidden` after the trigger bound (web's Indicator).
  observer.observe(element, {
    childList: true,
    subtree: true,
    characterData: true,
    attributeFilter: ['aria-hidden'],
  })
  return () => observer.disconnect()
}

const controllers = new WeakMap<object, ClipboardController>()

/**
 * The instance's controller, made once: a renderer that keeps a destroyed instance (StrictMode)
 * builds the api again, while the status region stays bound to the controller it was given.
 */
function controllerOf(context: Context<any, any>) {
  let controller = controllers.get(context.instance)
  if (!controller) {
    const options = () => context.options as ClipboardOptions
    controller = new ClipboardController(() => ({
      value: options().value,
      timeout: options().timeout,
      disabled: options().disabled,
      labels: getClipboardLabels(options().labels),
      setStatus(status, eventDetails) {
        context.set('status', status)
        options().onStatusChange?.(status, eventDetails)
      },
    }))
    controllers.set(context.instance, controller)
  }
  return controller
}

const statusRegionStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)

const clipboardOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<ClipboardValue>({
    required: true,
    doc: 'The text written on a press, or a function called once per press that returns it or a\npromise of it.',
  }),
  timeout: /* @__PURE__ */ opt.number({
    default: 2000,
    doc: 'The milliseconds `copied` and `failed` last before the status returns to `idle`;\n`Infinity` keeps the result until the next press.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  onStatusChange: /* @__PURE__ */ opt.callback<
    (status: ClipboardStatus, eventDetails: ClipboardStatusChangeEventDetails) => void
  >({ doc: 'Event handler called on every status change, `copying` and `idle` included.' }),
  labels: /* @__PURE__ */ opt.value<Partial<ClipboardLabels>>({
    doc: "The texts, in English by default: the Trigger's name and the announcements.",
  }),
})

type ClipboardOptions = ResolvedOptions<typeof clipboardOptions>

export interface ClipboardView {
  readonly status: ClipboardStatus
  /** The Trigger's rendered text once bound; `null` before, when its `text` prop counts. */
  readonly triggerText: string | null
  readonly labels: number
  readonly inputs: number
}

const on = (value: boolean) => (value ? '' : undefined)

const stateAttrs = {
  'data-copying': (state: ClipboardView) => on(state.status === 'copying'),
  'data-copied': (state: ClipboardView) => on(state.status === 'copied'),
  'data-failed': (state: ClipboardView) => on(state.status === 'failed'),
  'data-disabled': (_: ClipboardView, options: ClipboardOptions) => on(options.disabled),
}

const partState = (state: ClipboardView, options: ClipboardOptions): ClipboardState => ({
  status: state.status,
  disabled: options.disabled,
})

interface TriggerProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  text?: string | undefined
}

const isTriggerNamed = (state: ClipboardView, props: TriggerProps) =>
  isClipboardTriggerNamed({
    label: props['aria-label'],
    labelledBy: props['aria-labelledby'],
    text: state.triggerText ?? props.text ?? '',
  })

export interface ClipboardApi {
  /** A Trigger press: writes the value, synchronously in the click. */
  press(event: Event, trigger: Element): void
  /** The Input's native `copy`. */
  inputCopy(event: Event, input: HTMLInputElement): void
  /** Counts a mounted part the others name (a Label, an Input); returns its removal. */
  count(key: 'labels' | 'inputs'): () => void
  /** The Trigger's element (its `bind`): its text is observed; returns the stop. */
  attachTrigger(element: Element): () => void
  /** The status region's element (its `bind`); returns the detach. */
  attachStatus(element: HTMLElement): () => void
}

/**
 * Clipboard as a primitive (01 · The primitive, decision 57): a root holding the status of
 * `ClipboardController` (a Trigger press writes the value, an Input copy counts, `timeout` returns
 * to `idle`), a Label naming the Input (`for`, once an Input is in the page) and the Trigger
 * (`aria-labelledby` of the Trigger and the Label, once a Label is in the page), a Trigger
 * (`pressable`) named by its text or `labels.copy`, a Value, an `aria-hidden` Indicator, and the
 * `status` region the renderer renders as the root's last child. Every part writes the status
 * attributes and `data-disabled`.
 */
export const clipboardPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'clipboard',
  options: clipboardOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: (_: unknown, options: ClipboardOptions) => options.disabled,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        Boolean(props.focusableWhenDisabled),
    }),
  ],
  state: () => ({
    status: 'idle' as ClipboardStatus,
    triggerText: null as string | null,
    labels: 0,
    inputs: 0,
  }),
  api: (context): ClipboardApi => {
    const controller = controllerOf(context)
    context.own(() => controller.dispose())
    return {
      press: (event, trigger) => controller.press(event, trigger),
      inputCopy: (event, input) => controller.handleInputCopy(event, input),
      count(key) {
        context.set(key, context.state[key] + 1)
        return () => context.set(key, context.state[key] - 1)
      },
      attachTrigger(element) {
        const stop = observeTriggerText(element, (text) => context.set('triggerText', text))
        return () => {
          stop()
          context.set('triggerText', null)
        }
      },
      attachStatus(element) {
        controller.setStatusElement(element)
        return () => controller.setStatusElement(null)
      },
    }
  },
  slots: (slot) => ({
    root: slot({ attrs: stateAttrs, state: partState }),
    label: slot({
      attrs: {
        for: /* @__PURE__ */ ref('input', undefined, (state) => state.inputs > 0),
        ...stateAttrs,
      },
      bind: (_, part) => part.api.count('labels'),
      state: partState,
    }),
    input: slot({
      attrs: {
        type: 'text',
        readonly: '',
        value: (_, options) => getClipboardInputValue(options.value),
        ...stateAttrs,
      },
      on: {
        focus: (_, { el }) => (el as HTMLInputElement).select(),
        copy: (event, { el, api }) => api.inputCopy(event, el as HTMLInputElement),
      },
      bind: (_, part) => part.api.count('inputs'),
      state: partState,
    }),
    value: slot({
      attrs: stateAttrs,
      // It shows the value's text, so the part renders again when the value changes.
      state: (state, options) => {
        getClipboardInputValue(options.value)
        return partState(state, options)
      },
    }),
    trigger: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the button stays focusable when disabled.',
        }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        /** The text of the children, which names the Trigger until it is bound. */
        text: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          (isTriggerNamed(state, props) ? undefined : getClipboardLabels(options.labels).copy),
        'aria-labelledby': /* @__PURE__ */ ref(
          ['trigger', 'label'],
          undefined,
          (state, _, props: TriggerProps) =>
            props['aria-labelledby'] === undefined && state.labels > 0,
          (_, __, props: TriggerProps) => props['aria-labelledby'],
        ),
        ...stateAttrs,
      },
      press: ({ el, api }, event) => api.press(event, el),
      bind: (el, part) => part.api.attachTrigger(el),
      state: partState,
    }),
    indicator: slot({ attrs: { 'aria-hidden': 'true', ...stateAttrs }, state: partState }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: statusRegionStyle,
      },
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
      state: partState,
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const clipboardTags = {
  root: 'div',
  label: 'label',
  input: 'input',
  value: 'span',
  trigger: 'button',
  indicator: 'span',
  status: 'div',
} as const

const STATUS_ATTRIBUTES = {
  'data-copying': 'Present while the value is being written.',
  'data-copied': 'Present after the copy succeeded, until the timeout.',
  'data-failed': 'Present after the copy failed, until the timeout.',
  'data-disabled': 'Present when the component is disabled.',
}

const part = (slot: string, name: string, description: string, accepted?: string[]) => ({
  slot,
  export: `Clipboard${name}`,
  description,
  attributes: STATUS_ATTRIBUTES,
  accepted,
})

const createClipboardDocs = () => ({
  component: 'Clipboard',
  source: 'packages/ui-dom/src/clipboard.ts',
  parts: {
    Indicator: part(
      'indicator',
      'Indicator',
      "The Trigger's icon or text for each status, hidden from assistive technology: the status region\nsays the result. Pick its content from the state with `render` or `className`, or with CSS on\nthe data attributes.\nRenders a `<span>` element.",
    ),
    Input: part(
      'input',
      'Input',
      'A read-only text field holding the value, selected on focus so it can be copied by hand.\nA copy from it counts as `copied`. Stays focusable while the component is disabled.\nRenders an `<input>` element.',
      ['id'],
    ),
    Label: part(
      'label',
      'Label',
      'Names the Input and, with its own text, the Trigger.\nRenders a `<label>` element.',
      ['id'],
    ),
    Root: {
      ...part(
        'root',
        'Root',
        'Groups all parts of the clipboard: a button that copies a text, with an optional label, field\nand display of the text. Renders a `<div>` element, with the status region as its last child.',
      ),
      options: true,
      props: {
        value: { type: 'ClipboardValue' },
        labels: { type: 'Partial<ClipboardLabels>' },
        onStatusChange: {
          type: '((status: ClipboardStatus, eventDetails: ClipboardStatusChangeEventDetails) => void)',
        },
      },
    },
    Trigger: part(
      'trigger',
      'Trigger',
      'A button that copies the value. Its name stays the same in every status: its text, or "Copy"\nwhen it has none, followed by the Label.\nRenders a `<button>` element.',
      ['id', 'aria-label', 'aria-labelledby'],
    ),
    Value: part(
      'value',
      'Value',
      'Shows the value as text; its children replace it.\nRenders a `<span>` element.',
    ),
  },
})

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const clipboardDocs = /* @__PURE__ */ createClipboardDocs()

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const clipboardSamples = {
  value: ['https://example.com', ''],
  labels: [undefined, { copy: 'Kopieren' }],
}

export const clipboardTree: PartTree = {
  component: 'Clipboard',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Label', when: 'label', children: ['Share link'] },
      { part: 'Input' },
      { part: 'Value' },
      {
        part: 'Trigger',
        children: [
          { part: 'Indicator', children: ['Copy'] },
          { text: 'Copy link', when: 'text' },
        ],
      },
    ],
  },
}

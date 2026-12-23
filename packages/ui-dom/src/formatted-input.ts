import {
  MASKED_INPUT_DELETE_TYPES,
  MASKED_INPUT_INSERT_TYPES,
  MaskedInputHistory,
  REASONS,
  getMaskedInputHistoryAction,
  isTypedInput,
} from '@hamur/ui-core'
import type { MaskedInputHistorySnapshot } from '@hamur/ui-core'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { FormReset } from './form-reset'
import { Timeout } from './popups/timeout'

export type FormattedInputChangeReason =
  | typeof REASONS.inputChange
  | typeof REASONS.inputClear
  | typeof REASONS.inputPaste
  | typeof REASONS.formReset
  | typeof REASONS.none

export type FormattedInputInvalidReason = typeof REASONS.inputChange | typeof REASONS.inputPaste

export interface FormattedInputSnapshot<Value> {
  value: Value
  text: string
  selectionStart: number
  selectionEnd: number
}

export interface FormattedInputResult<Value, Context> extends FormattedInputSnapshot<Value> {
  invalid: string | null
  context: Context
}

export interface FormattedInputFallbackResult<Value, Context> extends FormattedInputResult<
  Value,
  Context
> {
  reason: FormattedInputChangeReason
}

export interface FormattedInputFallbackOptions<Value> {
  value: Value
  previousText: string
  previousSelectionStart: number
  previousSelectionEnd: number
  text: string
  /** The caret the browser left in `text`. */
  caret: number
  /** The type of the `input` event, `''` for one without (autofill). */
  inputType: string
  typed: boolean
  registration: boolean
}

export interface FormattedInputView<Value> {
  value: Value
  text: string
  formValue: string
}

export interface FormattedInputParams<Value, ChangeDetails, InvalidDetails> {
  value: unknown
  disabled: boolean
  readOnly: boolean
  controlled: boolean
  hasValueChangeHandler: boolean
  request(value: Value, details: ChangeDetails): void
  onInvalid(attempted: string, details: InvalidDetails): void
  setFocused(focused: boolean): void
}

export interface FormattedInputModel<Value, Context, ChangeDetails, InvalidDetails> {
  controlledWarning: string
  noInputWarning: string
  view(): FormattedInputView<Value>
  edit(
    base: FormattedInputSnapshot<Value>,
    inputType: string,
    data: string | null,
  ): FormattedInputResult<Value, Context>
  fallback(
    options: FormattedInputFallbackOptions<Value>,
  ): FormattedInputFallbackResult<Value, Context>
  focusText(
    snapshot: FormattedInputSnapshot<Value>,
  ): { text: string; selectionStart: number; selectionEnd: number } | null
  blurText(snapshot: FormattedInputSnapshot<Value>, event: FocusEvent): string | null
  historyKey(snapshot: FormattedInputSnapshot<Value>): string
  fromHistory(snapshot: MaskedInputHistorySnapshot): FormattedInputResult<Value, Context>
  outside(view: FormattedInputView<Value>): ChangeDetails
  reset(event: Event): { value: Value; details: ChangeDetails } | null
  changeDetails(
    reason: FormattedInputChangeReason,
    event: Event | undefined,
    result: FormattedInputResult<Value, Context>,
  ): ChangeDetails
  invalidDetails(reason: FormattedInputInvalidReason, event: Event | undefined): InvalidDetails
  applied?(
    result: FormattedInputResult<Value, Context>,
    before: FormattedInputSnapshot<Value>,
    reason: FormattedInputChangeReason,
    event: Event | undefined,
    changed: boolean,
  ): void
  writtenBack?(): void
}

type ApplyKind = 'edit' | 'history'
type ApplyResult = 'kept' | 'canceled' | 'unchanged'

/** An edit whose `beforeinput` could not be cancelled: made at the `input`, from where it started. */
interface Uncanceled<Value> {
  base: FormattedInputSnapshot<Value>
  inputType: string
  data: string | null
  reason: FormattedInputChangeReason
}

interface Expected<Value> {
  value: Value
  kind: ApplyKind
  before: FormattedInputSnapshot<Value>
  action?: 'undo' | 'redo'
}

export class FormattedInputController<
  Value,
  Context,
  ChangeDetails extends { isCanceled: boolean },
  InvalidDetails,
> {
  private input: HTMLInputElement | null = null
  private hidden: HTMLInputElement | null = null
  private boundInput: HTMLInputElement | null = null
  private inputListeners: AbortController | null = null
  private connected = false
  private focusedState = false
  /** The input a composition runs in: a removed one ends without `compositionend` in Chromium. */
  private composingInput: HTMLInputElement | null = null
  private compositionBase: FormattedInputSnapshot<Value> | null = null
  private pending: { inputType: string; selectionStart: number; selectionEnd: number } | null = null
  private uncanceled: Uncanceled<Value> | null = null
  private written: { text: string; selectionStart: number; selectionEnd: number } | null = null
  private current: { value: Value } | null = null
  private expected: Expected<Value> | null = null
  private flushedValue: { value: Value } | null = null
  private reportedOutside: { value: unknown } | null = null
  private history = new MaskedInputHistory()
  private versionCount = 0
  private readonly formReset = new FormReset((event) => this.handleReset(event))
  private writeBackTimeout = new Timeout()
  private noInputTimeout = new Timeout()

  constructor(
    private readonly getParams: () => FormattedInputParams<Value, ChangeDetails, InvalidDetails>,
    private readonly model: FormattedInputModel<Value, Context, ChangeDetails, InvalidDetails>,
  ) {}

  private get composing() {
    return this.composingInput !== null && this.composingInput === this.input
  }

  get focused() {
    return this.focusedState
  }

  get version() {
    return this.versionCount
  }

  get element() {
    return this.input
  }

  get historySize() {
    return this.history.size
  }

  clearHistory() {
    this.history.clear()
  }

  currentValue(): Value {
    return this.current ? this.current.value : this.model.view().value
  }

  connect() {
    if (this.connected) {
      return
    }
    this.connected = true
    this.bindInput()
    this.formReset.sync(this.hidden)
    if (process.env.NODE_ENV !== 'production') {
      const params = this.getParams()
      if (params.controlled && !params.hasValueChangeHandler && !params.readOnly) {
        warn(this.model.controlledWarning)
      }
      this.noInputTimeout.start(0, () => {
        if (this.connected && !this.input) {
          warn(this.model.noInputWarning)
        }
      })
    }
  }

  registerInput = (element: HTMLInputElement | null) => {
    if (element === this.input) {
      return
    }
    this.input = element
    if (this.connected) {
      this.bindInput()
    }
  }

  registerHidden = (element: HTMLInputElement | null) => {
    if (element === this.hidden) {
      return
    }
    this.hidden = element
    if (this.connected) {
      this.formReset.sync(element)
    }
  }

  dispose() {
    this.connected = false
    this.inputListeners?.abort()
    this.inputListeners = null
    this.boundInput = null
    this.formReset.dispose()
    this.composingInput = null
    this.compositionBase = null
    this.pending = null
    this.uncanceled = null
    this.expected = null
    this.current = null
    this.history.clear()
    this.writeBackTimeout.clear()
    this.noInputTimeout.clear()
  }

  private changed() {
    this.versionCount += 1
  }

  private canEdit() {
    const params = this.getParams()
    return !params.disabled && !params.readOnly
  }

  flush() {
    if (!this.connected) {
      return
    }
    this.formReset.sync(this.hidden)
    const params = this.getParams()
    const view = this.model.view()
    const expected = this.expected
    this.expected = null
    this.current = null
    const valueChanged = this.flushedValue !== null && view.value !== this.flushedValue.value
    this.flushedValue = { value: view.value }

    if (
      params.value !== view.value &&
      (!this.reportedOutside || params.value !== this.reportedOutside.value) &&
      !expected
    ) {
      this.reportedOutside = { value: params.value }
      params.request(view.value, this.model.outside(view))
    } else if (params.value === view.value) {
      this.reportedOutside = null
    }

    if (expected) {
      if (view.value !== expected.value && expected.kind === 'edit') {
        this.history.drop()
      } else if (view.value === expected.before.value && expected.action === 'undo') {
        this.history.redo()
      } else if (view.value === expected.before.value && expected.action === 'redo') {
        this.history.undo()
      }
    } else if (valueChanged) {
      this.history.clear()
    }

    const input = this.input
    if (!input || this.composing) {
      return
    }
    if (input.value === view.text) {
      this.written = {
        text: input.value,
        selectionStart: input.selectionStart ?? 0,
        selectionEnd: input.selectionEnd ?? 0,
      }
      return
    }
    if (expected && view.text === expected.before.text) {
      this.write(view.text, expected.before.selectionStart, expected.before.selectionEnd)
    } else if (expected || this.isFocused()) {
      this.write(view.text, view.text.length, view.text.length)
    } else {
      this.write(view.text)
    }
  }

  isFocused() {
    const { input } = this
    return input !== null && activeElement(ownerDocument(input)) === input
  }

  write(text: string, selectionStart?: number, selectionEnd?: number) {
    const { input } = this
    if (!input) {
      return
    }
    if (input.value !== text) {
      input.value = text
    }
    if (selectionStart !== undefined) {
      input.setSelectionRange(selectionStart, selectionEnd ?? selectionStart)
    }
    this.written = {
      text: input.value,
      selectionStart: input.selectionStart ?? 0,
      selectionEnd: input.selectionEnd ?? 0,
    }
  }

  private snapshot(): FormattedInputSnapshot<Value> {
    const input = this.input!
    return {
      value: this.currentValue(),
      text: input.value,
      selectionStart: input.selectionStart ?? 0,
      selectionEnd: input.selectionEnd ?? 0,
    }
  }

  private bindInput() {
    const { input } = this
    if (input === this.boundInput && this.inputListeners) {
      return
    }
    this.inputListeners?.abort()
    this.inputListeners = null
    this.boundInput = input
    if (!input) {
      return
    }
    const listeners = new AbortController()
    const { signal } = listeners
    this.inputListeners = listeners
    input.addEventListener('beforeinput', this.handleBeforeInput, { signal })
    input.addEventListener('input', this.handleInput, { signal })
    input.addEventListener('keydown', this.handleKeyDown, { signal })
    input.addEventListener('compositionstart', this.handleCompositionStart, { signal })
    input.addEventListener('compositionend', this.handleCompositionEnd, { signal })
    input.addEventListener('focus', this.handleFocus, { signal })
    input.addEventListener('blur', this.handleBlur, { signal })
    this.checkRegistrationText()
  }

  private checkRegistrationText() {
    const { input } = this
    if (!input) {
      return
    }
    const view = this.model.view()
    if (input.value === view.text) {
      this.written = {
        text: input.value,
        selectionStart: input.selectionStart ?? 0,
        selectionEnd: input.selectionEnd ?? 0,
      }
      return
    }
    if (!this.canEdit()) {
      this.write(view.text)
      return
    }
    this.written = { text: view.text, selectionStart: 0, selectionEnd: 0 }
    this.runFallback(undefined, false, true)
  }

  private handleBeforeInput = (event: InputEvent) => {
    const { input } = this
    if (!input || !this.connected) {
      return
    }
    this.uncanceled = null
    const type = event.inputType
    if (type === 'historyUndo' || type === 'historyRedo') {
      event.preventDefault()
      if (this.canEdit()) {
        this.runHistory(type === 'historyUndo' ? 'undo' : 'redo', event)
      }
      return
    }
    if (this.composing) {
      return
    }
    if (!MASKED_INPUT_INSERT_TYPES.has(type) && !MASKED_INPUT_DELETE_TYPES.has(type)) {
      return
    }
    if (!this.canEdit()) {
      return
    }
    this.pending = null
    const data = event.data ?? event.dataTransfer?.getData('text/plain') ?? null
    const reason: FormattedInputChangeReason = MASKED_INPUT_INSERT_TYPES.has(type)
      ? type === 'insertFromPaste'
        ? REASONS.inputPaste
        : REASONS.inputChange
      : REASONS.inputClear
    if (!event.cancelable) {
      // A replacement's range is not the selection: the `input` is read for it.
      if (reason === REASONS.inputClear || (data !== null && type !== 'insertReplacementText')) {
        this.uncanceled = { base: this.snapshot(), inputType: type, data, reason }
      }
      return
    }
    event.preventDefault()
    this.runEdit(this.snapshot(), type, data, reason, event)
    if (this.written) {
      this.pending = {
        inputType: type,
        selectionStart: this.written.selectionStart,
        selectionEnd: this.written.selectionEnd,
      }
    }
  }

  private handleInput = (event: Event) => {
    const { input } = this
    if (!input || !this.connected || this.composing) {
      return
    }
    const { pending, uncanceled } = this
    this.pending = null
    this.uncanceled = null
    const written = this.written
    if (written && input.value === written.text) {
      return
    }
    if (!this.canEdit()) {
      if (written) {
        this.write(written.text, written.selectionStart, written.selectionEnd)
      }
      return
    }
    if (pending && pending.inputType === 'deleteContentBackward' && written) {
      this.write(written.text, pending.selectionStart, pending.selectionEnd)
      return
    }
    if (uncanceled) {
      const { base, inputType, data, reason } = uncanceled
      this.runEdit(base, inputType, data, reason, event)
      return
    }
    const { inputType } = event as InputEvent
    this.runFallback(event, pending !== null || isTypedInput(event.type, inputType), false)
  }

  private handleKeyDown = (event: KeyboardEvent) => {
    this.pending = null
    this.uncanceled = null
    const action = getMaskedInputHistoryAction({
      code: event.code,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      apple: platform.os.mac || platform.os.ios,
    })
    if (!action || !this.canEdit() || this.composing) {
      return
    }
    event.preventDefault()
    this.runHistory(action, event)
  }

  private handleCompositionStart = () => {
    const { input } = this
    if (!input || platform.os.android) {
      return
    }
    this.pending = null
    this.composingInput = input
    this.compositionBase = this.snapshot()
  }

  private handleCompositionEnd = (event: CompositionEvent) => {
    const { input } = this
    const base = this.compositionBase
    if (!this.composing || !input || !base) {
      return
    }
    this.composingInput = null
    this.compositionBase = null
    const data = event.data ?? ''
    if (data === '' || !this.canEdit()) {
      this.write(base.text, base.selectionStart, base.selectionEnd)
      return
    }
    this.runEdit(base, 'insertText', data, REASONS.inputChange, event)
  }

  private handleFocus = () => {
    const { input } = this
    if (!input) {
      return
    }
    this.focusedState = true
    this.changed()
    const params = this.getParams()
    if (!this.composing) {
      const next = this.model.focusText(this.snapshot())
      if (next) {
        this.write(next.text, next.selectionStart, next.selectionEnd)
      }
    }
    params.setFocused(true)
  }

  private handleBlur = (event: FocusEvent) => {
    this.focusedState = false
    this.pending = null
    this.changed()
    const params = this.getParams()
    if (!this.composing && this.input) {
      const text = this.model.blurText(this.snapshot(), event)
      if (text !== null) {
        this.write(text)
      }
    }
    params.setFocused(false)
  }

  private handleReset(event: Event) {
    const reset = this.model.reset(event)
    if (reset) {
      this.getParams().request(reset.value, reset.details)
    }
    this.history.clear()
    if (!this.connected) return
    // The write-back reads the value the adapter renders, which can come after this task.
    this.writeBackTimeout.start(0, () => this.writeBack())
  }

  private writeBack() {
    this.model.writtenBack?.()
    const view = this.model.view()
    if (this.input && !this.composing) {
      this.write(view.text)
    }
    if (this.hidden && this.hidden.value !== view.formValue) {
      this.hidden.value = view.formValue
    }
    this.history.clear()
  }

  private runEdit(
    base: FormattedInputSnapshot<Value>,
    inputType: string,
    data: string | null,
    reason: FormattedInputChangeReason,
    event: Event,
  ) {
    const result = this.model.edit(base, inputType, data)
    this.apply(result, reason, event, 'edit', base)
  }

  private runFallback(event: Event | undefined, typed: boolean, registration: boolean) {
    const { input } = this
    if (!input) {
      return
    }
    const written = this.written
    const current = this.currentValue()
    const previousText = written?.text ?? this.model.view().text
    const base: FormattedInputSnapshot<Value> = {
      value: current,
      text: previousText,
      selectionStart: written?.selectionStart ?? previousText.length,
      selectionEnd: written?.selectionEnd ?? previousText.length,
    }
    const result = this.model.fallback({
      value: current,
      previousText,
      previousSelectionStart: base.selectionStart,
      previousSelectionEnd: base.selectionEnd,
      text: input.value,
      caret: input.selectionStart ?? input.value.length,
      inputType: (event as InputEvent | undefined)?.inputType ?? '',
      typed,
      registration,
    })
    this.apply(result, result.reason, event, 'edit', base)
  }

  private runHistory(action: 'undo' | 'redo', event: Event) {
    const entry = action === 'undo' ? this.history.peekUndo() : this.history.peekRedo()
    if (!entry || !this.input) {
      return
    }
    const result = this.apply(
      this.model.fromHistory(action === 'undo' ? entry.before : entry.after),
      REASONS.inputChange,
      event,
      'history',
      this.snapshot(),
    )
    if (result !== 'canceled') {
      if (this.expected) {
        this.expected.action = action
      }
      if (action === 'undo') {
        this.history.undo()
      } else {
        this.history.redo()
      }
    }
  }

  private apply(
    next: FormattedInputResult<Value, Context>,
    reason: FormattedInputChangeReason,
    event: Event | undefined,
    kind: ApplyKind,
    before: FormattedInputSnapshot<Value>,
  ): ApplyResult {
    const params = this.getParams()
    if (
      next.invalid !== null &&
      (reason === REASONS.inputChange || reason === REASONS.inputPaste)
    ) {
      params.onInvalid(next.invalid, this.model.invalidDetails(reason, event))
    }

    if (next.value === before.value) {
      this.write(next.text, next.selectionStart, next.selectionEnd)
      this.model.applied?.(next, before, reason, event, false)
      return 'unchanged'
    }

    const details = this.model.changeDetails(reason, event, next)
    params.request(next.value, details)
    if (details.isCanceled) {
      this.write(before.text, before.selectionStart, before.selectionEnd)
      return 'canceled'
    }
    this.write(next.text, next.selectionStart, next.selectionEnd)
    const input = this.input
    if (!input || input.value !== next.text) {
      return 'kept'
    }
    this.current = { value: next.value }
    this.expected = {
      value: next.value,
      kind,
      before: this.expected?.before ?? before,
    }
    this.changed()
    if (kind === 'edit') {
      this.history.push({
        before: {
          value: this.model.historyKey(before),
          selectionStart: before.selectionStart,
          selectionEnd: before.selectionEnd,
        },
        after: {
          value: this.model.historyKey(next),
          selectionStart: next.selectionStart,
          selectionEnd: next.selectionEnd,
        },
      })
    }
    this.model.applied?.(next, before, reason, event, true)
    return 'kept'
  }
}

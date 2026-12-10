import {
  MASKED_INPUT_CONTROLLED_WARNING,
  MASKED_INPUT_INSERT_TYPES,
  MASKED_INPUT_NO_INPUT_WARNING,
  MASKED_INPUT_UNSTABLE_MASK_WARNING,
  REASONS,
  createMaskedInputChangeDetails,
  createMaskedInputCompleteDetails,
  createMaskedInputInvalidDetails,
  fitMaskedInputValue,
  formatMaskedInputValue,
  getMaskedInputAutoCapitalize,
  getMaskedInputEdit,
  getMaskedInputFallback,
  getMaskedInputGuide,
  getMaskedInputMisplacedProps,
  getMaskedInputInputPropWarning,
  getMaskedInputMode,
  getMaskedInputPattern,
  getMaskedInputPlaceholderChar,
  getMaskedInputPlaceholderCharWarning,
  getMaskedInputSlotParts,
  getMaskedInputTypeWarning,
  isMaskedInputType,
  mapMaskedInputCaret,
  resolveMaskedInputComplete,
  resolveMaskedInputMask,
  settleMaskedInputMask,
} from '@hamur/ui-core'
import type {
  MaskedInputChangeEventDetails,
  MaskedInputCompleteEventDetails,
  MaskedInputFormValue,
  MaskedInputHistorySnapshot,
  MaskedInputInvalidEventDetails,
  MaskedInputMaskProp,
  MaskedInputParsedMask,
  MaskedInputPart,
  MaskedInputTokens,
} from '@hamur/ui-core'
import { warn } from '@hamur/ui-utils/warn'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInputStyle,
  opt,
} from '@hamur/ui-core/primitive/index'
import type {
  FieldControlApi,
  FieldState,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { FormattedInputController } from './formatted-input'
import { Timeout, commitOnEnter, hiddenInputHandlers, sameParams } from './formatted-input-parts'
import type {
  FormattedInputChangeReason,
  FormattedInputFallbackOptions,
  FormattedInputFallbackResult,
  FormattedInputResult,
  FormattedInputSnapshot,
} from './formatted-input'

export interface MaskedInputControllerParams {
  value: string
  defaultValue: string
  mask: MaskedInputMaskProp
  tokens: MaskedInputTokens | undefined
  normalizeValue: ((text: string) => string) | undefined
  overwrite: boolean
  formatOnBlur: boolean
  formValue: MaskedInputFormValue
  placeholderChar: string
  disabled: boolean
  readOnly: boolean
  controlled: boolean
  hasValueChangeHandler: boolean
  request(value: string, details: MaskedInputChangeEventDetails): void
  onComplete(value: string, details: MaskedInputCompleteEventDetails): void
  onInvalid(attempted: string, details: MaskedInputInvalidEventDetails): void
  setFocused(focused: boolean): void
}

export interface MaskedInputModel {
  value: string
  text: string
  formattedValue: string
  complete: boolean
  filled: boolean
  focused: boolean
  formValue: string
  pattern: string | undefined
  inputMode: 'numeric' | 'text'
  autoCapitalize: 'characters' | 'off'
  guide: { typed: string; remaining: string }
  mask: MaskedInputParsedMask
}

const RESOLUTION_LIMIT = 64

function tokensSignature(tokens: MaskedInputTokens | undefined) {
  if (!tokens) {
    return ''
  }
  return Object.keys(tokens)
    .map((key) => `${key}:${tokens[key] ? String(tokens[key]!.pattern) : '-'}`)
    .join('|')
}

export function warnMaskedInputInputProps(props: Record<string, unknown>) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (props.type !== undefined && !isMaskedInputType(props.type)) {
    warn(getMaskedInputTypeWarning(props.type))
  }
  for (const name of getMaskedInputMisplacedProps(props)) {
    warn(getMaskedInputInputPropWarning([name]))
  }
}

export class MaskedInputController {
  private resolutions = new Map<string, MaskedInputParsedMask>()
  private resolutionSource: { mask: MaskedInputMaskProp; tokens: string } | null = null
  private configSignature: string | null = null
  private placeholderSignature: string | null = null
  private fitted: { source: string; params: MaskedInputControllerParams; value: string } | null =
    null
  private cache: {
    params: MaskedInputControllerParams
    version: number
    model: MaskedInputModel
  } | null = null
  private readonly engine: FormattedInputController<
    string,
    MaskedInputParsedMask,
    MaskedInputChangeEventDetails,
    MaskedInputInvalidEventDetails
  >

  constructor(private readonly getParams: () => MaskedInputControllerParams) {
    this.engine = new FormattedInputController(getParams, {
      controlledWarning: MASKED_INPUT_CONTROLLED_WARNING,
      noInputWarning: MASKED_INPUT_NO_INPUT_WARNING,
      view: () => this.model(),
      edit: (base, inputType, data) => this.edit(base, inputType, data),
      fallback: (options) => this.fallback(options),
      focusText: (snapshot) => this.focusText(snapshot),
      blurText: (snapshot) => this.blurText(snapshot),
      historyKey: (snapshot) => snapshot.value,
      fromHistory: (snapshot) => this.fromHistory(snapshot),
      outside: () => {
        const model = this.model()
        return createMaskedInputChangeDetails(
          REASONS.none,
          undefined,
          model.formattedValue,
          model.complete,
        )
      },
      reset: (event) => this.reset(event),
      changeDetails: (reason, event, result) => {
        const formatted = formatMaskedInputValue(result.value, result.context.parts)
        return createMaskedInputChangeDetails(reason, event, formatted.text, formatted.complete)
      },
      invalidDetails: (reason, event) => createMaskedInputInvalidDetails(reason, event),
      applied: (result, before, reason, event, changed) =>
        this.applied(result, before, reason, event, changed),
    })
  }

  connect() {
    this.engine.connect()
  }

  registerInput = (element: HTMLInputElement | null) => {
    this.engine.registerInput(element)
  }

  registerHidden = (element: HTMLInputElement | null) => {
    this.engine.registerHidden(element)
  }

  dispose() {
    this.engine.dispose()
  }

  flush() {
    this.engine.flush()
  }

  model(): MaskedInputModel {
    const params = this.getParams()
    const version = this.engine.version
    if (this.cache && this.cache.params === params && this.cache.version === version) {
      return this.cache.model
    }
    this.syncConfig(params)
    const value = this.fit(params)
    const mask = this.resolve(value)
    const formatted = formatMaskedInputValue(value, mask.parts)
    const focused = this.engine.focused
    const showRaw = params.formatOnBlur && focused
    const keyboardMask = typeof params.mask === 'function' ? this.resolve('') : mask
    const placeholderChar = getMaskedInputPlaceholderChar(params.placeholderChar)
    const model: MaskedInputModel = {
      value,
      text: showRaw ? value : formatted.text,
      formattedValue: formatted.text,
      complete: formatted.complete,
      filled: value !== '',
      focused,
      formValue: params.formValue === 'formatted' ? formatted.text : value,
      pattern: getMaskedInputPattern(mask.parts, params.formValue),
      inputMode: getMaskedInputMode(keyboardMask.parts),
      autoCapitalize: getMaskedInputAutoCapitalize(keyboardMask.parts),
      guide: getMaskedInputGuide(value, mask.parts, placeholderChar, showRaw),
      mask,
    }
    this.cache = { params, version, model }
    return model
  }

  private syncConfig(params: MaskedInputControllerParams) {
    const tokens = tokensSignature(params.tokens)
    const source = this.resolutionSource
    if (!source || source.mask !== params.mask || source.tokens !== tokens) {
      this.resolutionSource = { mask: params.mask, tokens }
      this.resolutions.clear()
      this.fitted = null
    }
    const maskSignature = typeof params.mask === 'function' ? 'function' : this.resolve('').key
    const signature = `${maskSignature}\u0000${tokens}`
    if (signature !== this.configSignature) {
      if (this.configSignature !== null) {
        this.engine.clearHistory()
      }
      this.configSignature = signature
      if (process.env.NODE_ENV !== 'production') {
        for (const message of this.resolve('').warnings) {
          warn(message)
        }
      }
    }
    if (
      process.env.NODE_ENV !== 'production' &&
      params.placeholderChar !== this.placeholderSignature
    ) {
      this.placeholderSignature = params.placeholderChar
      if (Array.from(params.placeholderChar ?? '').length !== 1) {
        warn(getMaskedInputPlaceholderCharWarning(params.placeholderChar))
      }
    }
  }

  private resolve(value: string): MaskedInputParsedMask {
    const params = this.getParams()
    const key = typeof params.mask === 'function' ? value : ''
    let mask = this.resolutions.get(key)
    if (!mask) {
      mask = resolveMaskedInputMask(params.mask, params.tokens, value)
      if (this.resolutions.size >= RESOLUTION_LIMIT) {
        this.resolutions.clear()
      }
      this.resolutions.set(key, mask)
    }
    return mask
  }

  private settle<Result extends { value: string }>(
    current: string,
    run: (mask: MaskedInputParsedMask) => Result,
  ) {
    const params = this.getParams()
    const settled = settleMaskedInputMask(
      (candidate) =>
        candidate === current
          ? this.resolve(candidate)
          : resolveMaskedInputMask(params.mask, params.tokens, candidate),
      current,
      run,
    )
    if (settled.unstable && process.env.NODE_ENV !== 'production') {
      warn(MASKED_INPUT_UNSTABLE_MASK_WARNING)
    }
    this.remember(settled.result.value, settled.mask)
    return settled
  }

  private remember(value: string, mask: MaskedInputParsedMask) {
    if (typeof this.getParams().mask === 'function') {
      this.resolutions.set(value, mask)
    }
  }

  private fit(params: MaskedInputControllerParams) {
    const fitted = this.fitted
    if (
      fitted &&
      fitted.source === params.value &&
      fitted.params.normalizeValue === params.normalizeValue
    ) {
      return fitted.value
    }
    const settled = settleMaskedInputMask(
      (candidate) => this.resolve(candidate),
      params.value,
      (mask) => ({
        value: fitMaskedInputValue(params.value, mask.parts, {
          normalizeValue: params.normalizeValue,
        }),
      }),
    )
    this.remember(settled.result.value, settled.mask)
    this.fitted = { source: params.value, params, value: settled.result.value }
    return settled.result.value
  }

  private editParts(mask: MaskedInputParsedMask): readonly MaskedInputPart[] {
    const params = this.getParams()
    return params.formatOnBlur && this.engine.focused
      ? getMaskedInputSlotParts(mask.parts)
      : mask.parts
  }

  private edit(
    base: FormattedInputSnapshot<string>,
    inputType: string,
    data: string | null,
  ): FormattedInputResult<string, MaskedInputParsedMask> {
    const params = this.getParams()
    const current = base.value
    const first = this.resolve(current)
    const firstParts = this.editParts(first)
    const settled = this.settle(current, (mask) => {
      const parts = this.editParts(mask)
      let { text, selectionStart, selectionEnd } = base
      if (mask.key !== first.key) {
        const toRaw = (offset: number) => mapMaskedInputCaret(offset, current, firstParts, true)
        const fromRaw = (offset: number) => mapMaskedInputCaret(offset, current, parts, false)
        text = formatMaskedInputValue(current, parts).text
        selectionStart = fromRaw(toRaw(selectionStart))
        selectionEnd = fromRaw(toRaw(selectionEnd))
      }
      return (
        getMaskedInputEdit({
          text,
          selectionStart,
          selectionEnd,
          inputType,
          data,
          parts,
          overwrite: params.overwrite,
          normalizeValue: params.normalizeValue,
        }) ?? {
          value: current,
          text: base.text,
          selectionStart: base.selectionStart,
          selectionEnd: base.selectionEnd,
          rejected: false,
          attempted: base.text,
        }
      )
    })
    const edit = settled.result
    return {
      value: edit.value,
      text: edit.text,
      selectionStart: edit.selectionStart,
      selectionEnd: edit.selectionEnd,
      invalid: edit.rejected && MASKED_INPUT_INSERT_TYPES.has(inputType) ? edit.attempted : null,
      context: settled.mask,
    }
  }

  private fallback(
    options: FormattedInputFallbackOptions<string>,
  ): FormattedInputFallbackResult<string, MaskedInputParsedMask> {
    const params = this.getParams()
    const { value: current, previousText, text, typed } = options
    const settled = this.settle(current, (mask) => {
      const fallback = getMaskedInputFallback({
        previousText,
        text,
        typed,
        parts: this.editParts(mask),
        normalizeValue: params.normalizeValue,
      })
      return { ...fallback, selectionStart: fallback.caret, selectionEnd: fallback.caret }
    })
    const next = settled.result
    const shorter = Array.from(next.value).length < Array.from(current).length
    return {
      value: next.value,
      text: next.text,
      selectionStart: next.selectionStart,
      selectionEnd: next.selectionEnd,
      invalid: next.rejected && !shorter ? text : null,
      context: settled.mask,
      reason: shorter ? REASONS.inputClear : REASONS.inputChange,
    }
  }

  private focusText(snapshot: FormattedInputSnapshot<string>) {
    if (!this.getParams().formatOnBlur) {
      return null
    }
    const { value } = snapshot
    const { parts } = this.resolve(value)
    return {
      text: value,
      selectionStart: mapMaskedInputCaret(snapshot.selectionStart, value, parts, true),
      selectionEnd: mapMaskedInputCaret(snapshot.selectionEnd, value, parts, true),
    }
  }

  private blurText(snapshot: FormattedInputSnapshot<string>) {
    if (!this.getParams().formatOnBlur) {
      return null
    }
    const { value } = snapshot
    return formatMaskedInputValue(value, this.resolve(value).parts).text
  }

  private fromHistory(
    snapshot: MaskedInputHistorySnapshot,
  ): FormattedInputResult<string, MaskedInputParsedMask> {
    const mask = this.resolve(snapshot.value)
    const parts = this.editParts(mask)
    return {
      value: snapshot.value,
      text: formatMaskedInputValue(snapshot.value, parts).text,
      selectionStart: snapshot.selectionStart,
      selectionEnd: snapshot.selectionEnd,
      invalid: null,
      context: mask,
    }
  }

  private reset(event: Event) {
    const params = this.getParams()
    const model = this.model()
    const settled = settleMaskedInputMask(
      (candidate) => this.resolve(candidate),
      params.defaultValue,
      (mask) => ({
        value: fitMaskedInputValue(params.defaultValue, mask.parts, {
          normalizeValue: params.normalizeValue,
        }),
      }),
    )
    const value = settled.result.value
    if (value === model.value) {
      return null
    }
    this.remember(value, settled.mask)
    const formatted = formatMaskedInputValue(value, settled.mask.parts)
    return {
      value,
      details: createMaskedInputChangeDetails(
        REASONS.formReset,
        event,
        formatted.text,
        formatted.complete,
      ),
    }
  }

  private applied(
    result: FormattedInputResult<string, MaskedInputParsedMask>,
    before: FormattedInputSnapshot<string>,
    reason: FormattedInputChangeReason,
    event: Event | undefined,
    changed: boolean,
  ) {
    if (!changed && reason !== REASONS.inputPaste) {
      return
    }
    const formatted = formatMaskedInputValue(result.value, result.context.parts)
    const wasComplete = formatMaskedInputValue(
      before.value,
      this.resolve(before.value).parts,
    ).complete
    if (resolveMaskedInputComplete({ complete: formatted.complete, wasComplete, reason })) {
      this.getParams().onComplete(
        result.value,
        createMaskedInputCompleteDetails(
          reason === REASONS.inputPaste ? reason : REASONS.inputChange,
          event,
          formatted.text,
        ),
      )
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const on = (flag: unknown) => (flag ? '' : undefined)

const maskedInputOptions = /* @__PURE__ */ defineOptions({
  mask: /* @__PURE__ */ opt.value<MaskedInputMaskProp>({
    doc: 'The mask: a pattern string, an array of literals and RegExps, or a function of the raw value.',
  }),
  tokens: /* @__PURE__ */ opt.value<MaskedInputTokens | undefined>({
    doc: 'Slot characters to add or redefine, merged over `9`, `a` and `*`.',
  }),
  value: /* @__PURE__ */ opt.string({
    controlled: true,
    default: '',
    reasons: [
      REASONS.inputChange,
      REASONS.inputClear,
      REASONS.inputPaste,
      REASONS.formReset,
      REASONS.none,
    ],
    doc: 'The raw value, without literals.',
  }),
  onValueComplete: /* @__PURE__ */ opt.callback<
    (value: string, details: MaskedInputCompleteEventDetails) => void
  >({ doc: 'Callback fired after `onValueChange` when an edit fills the last slot.' }),
  onValueInvalid: /* @__PURE__ */ opt.callback<
    (value: string, details: MaskedInputInvalidEventDetails) => void
  >({ doc: 'Callback fired when typed, pasted or dropped text has characters the mask rejects.' }),
  normalizeValue: /* @__PURE__ */ opt.value<((text: string) => string) | undefined>({
    doc: 'Normalizes every incoming text before it is conformed to the mask.',
  }),
  overwrite: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether typing replaces the slot character at the caret.',
  }),
  formatOnBlur: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the input shows the raw value while focused.',
  }),
  placeholderChar: /* @__PURE__ */ opt.string({
    default: '_',
    doc: 'The character the guide draws in each empty slot.',
  }),
  formValue: /* @__PURE__ */ opt.enum(['raw', 'formatted'] as const, {
    default: 'raw',
    doc: 'What the form submits: the raw value or the formatted text.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({
    doc: 'The `id` of the `form` element the hidden input belongs to.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must enter a value before submitting a form.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the value.',
  }),
  /** Whether the renderer was given `onValueChange`, which the instance keeps out of its options. */
  hasValueChangeHandler: /* @__PURE__ */ opt.boolean({ internal: true }),
})

type MaskedFlags = ResolvedOptions<typeof maskedInputOptions> & {
  readonly defaultValue?: string | undefined
}

type MaskedHandlers = Pick<
  MaskedInputControllerParams,
  'request' | 'onComplete' | 'onInvalid' | 'setFocused'
>

export interface MaskedRuntime {
  controller?: MaskedInputController
  params?: MaskedInputControllerParams & { version?: number }
  /** The params from the instance's current state, for the controller's events. */
  fresh?: () => MaskedInputControllerParams
  handlers?: MaskedHandlers
  /** Stable functions that call `handlers`, so equal values keep the params object. */
  bridge?: MaskedHandlers
}

export interface MaskedView {
  readonly value: string
  readonly focused: boolean
  readonly version: number
  readonly runtime: MaskedRuntime
  readonly field: FieldState
}

const isMaskedDisabled = (state: MaskedView, options: MaskedFlags) =>
  Boolean(state.field.disabled || options.disabled)

const bridgeOf = (runtime: MaskedRuntime): MaskedHandlers =>
  (runtime.bridge ??= {
    request: (value, details) => runtime.handlers?.request(value, details),
    onComplete: (value, details) => runtime.handlers?.onComplete(value, details),
    onInvalid: (value, details) => runtime.handlers?.onInvalid(value, details),
    setFocused: (focused) => runtime.handlers?.setFocused(focused),
  })

const controllerOf = (runtime: MaskedRuntime) =>
  (runtime.controller ??= new MaskedInputController(() => runtime.fresh?.() ?? runtime.params!))

function maskedParams(state: MaskedView, options: MaskedFlags) {
  const { runtime } = state
  return (runtime.params = sameParams(runtime.params, {
    value: state.value,
    defaultValue: options.defaultValue ?? '',
    mask: options.mask as MaskedInputMaskProp,
    tokens: options.tokens,
    normalizeValue: options.normalizeValue,
    overwrite: options.overwrite,
    formatOnBlur: options.formatOnBlur,
    formValue: options.formValue,
    placeholderChar: options.placeholderChar,
    disabled: isMaskedDisabled(state, options),
    readOnly: options.readOnly,
    controlled: options.value !== undefined,
    hasValueChangeHandler: Boolean(options.hasValueChangeHandler),
    // Read so a focus or a canceled change, which change no value, renders again.
    version: state.version,
    ...bridgeOf(runtime),
  }))
}

/** The model of `state` and `options`: what the parts render. */
export function maskedInputModel(state: MaskedView, options: MaskedFlags): MaskedInputModel {
  maskedParams(state, options)
  return controllerOf(state.runtime).model()
}

const maskedRootState = (state: MaskedView, options: MaskedFlags) => {
  const model = maskedInputModel(state, options)
  return {
    disabled: isMaskedDisabled(state, options),
    touched: state.field.touched,
    dirty: state.field.dirty,
    valid: state.field.valid,
    filled: model.filled,
    focused: state.focused,
    value: model.value,
    formattedValue: model.formattedValue,
    complete: model.complete,
    readOnly: options.readOnly,
    required: options.required,
  }
}

const maskedDataAttrs = {
  'data-disabled': (state: MaskedView, options: MaskedFlags) =>
    on(isMaskedDisabled(state, options)),
  'data-filled': (state: MaskedView, options: MaskedFlags) =>
    on(maskedInputModel(state, options).filled),
  'data-focused': (state: MaskedView) => on(state.focused),
  'data-complete': (state: MaskedView, options: MaskedFlags) =>
    on(maskedInputModel(state, options).complete),
}
const maskedRootAttrs = {
  ...maskedDataAttrs,
  'data-readonly': (_: MaskedView, options: MaskedFlags) => on(options.readOnly),
  'data-required': (_: MaskedView, options: MaskedFlags) => on(options.required),
}

export interface MaskedInputProps {
  type?: string | undefined
  inputMode?: string | undefined
  autoCapitalize?: string | undefined
  autoCorrect?: string | undefined
  spellCheck?: boolean | 'true' | 'false' | undefined
}

export interface MaskedInputApi extends FieldControlApi {
  readonly controller: MaskedInputController
  /** The model as the last params give it. */
  model(): MaskedInputModel
  attachRoot(): () => void
  attachInput(element: HTMLInputElement): () => void
  attachHidden(element: HTMLInputElement): () => void
  keydown(event: KeyboardEvent): void
}

/**
 * MaskedInput as a primitive (01 · The primitive): the Root (`root`), the Input (`control`, the
 * Field's control), the Guide, and the hidden input the form submits (`input`), which a renderer
 * renders as the Root's last child. The runtime is `MaskedInputController`, which owns the Input's
 * text: a renderer writes only its first text (`api.model().text`) as the uncontrolled value.
 */
export const maskedInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'masked-input',
  options: maskedInputOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      slot: 'control',
      input: 'input',
      parts: ['root'],
      labelable: () => 'control',
      ariaLabelWins: false,
      value: (state: MaskedView, options: MaskedFlags) =>
        maskedInputModel(state, options).formValue,
      disabled: (state: MaskedView, options: MaskedFlags) => isMaskedDisabled(state, options),
      filled: (value) => value !== '',
    }),
  ],
  state: () => ({
    focused: false,
    version: 0,
    runtime: {} as MaskedRuntime,
    inputElement: undefined as HTMLInputElement | undefined,
    controlElement: undefined as HTMLElement | undefined,
  }),
  api: (context) => {
    const state = context.state as unknown as MaskedView
    const options = context.options as MaskedFlags
    const { runtime } = state
    const bump = () => context.set('version', (context.state as unknown as MaskedView).version + 1)
    runtime.fresh = () => maskedParams(context.state as unknown as MaskedView, options)
    runtime.handlers = {
      request(value, details) {
        context.change('value', value, { reason: details.reason, shared: details as never })
        bump()
      },
      onComplete: (value, details) => options.onValueComplete?.(value, details),
      onInvalid: (value, details) => options.onValueInvalid?.(value, details),
      setFocused(focused) {
        context.set('focused', focused)
        bump()
      },
    }
    const controller = controllerOf(runtime)
    const attach = (key: 'inputElement' | 'controlElement', element: HTMLElement) => {
      context.set(key, element as never)
      return () => {
        if ((context.state as Record<string, unknown>)[key] === element) context.set(key, undefined)
      }
    }
    const enter = new Timeout()
    context.own(() => enter.clear())
    const api = () => context.instance.api as unknown as MaskedInputApi
    return {
      controller,
      model: () => maskedInputModel(context.state as unknown as MaskedView, options),
      attachRoot() {
        controller.connect()
        controller.flush()
        return () => controller.dispose()
      },
      attachInput(element: HTMLInputElement) {
        controller.registerInput(element)
        const release = attach('controlElement', element)
        return () => {
          release()
          controller.registerInput(null)
        }
      },
      attachHidden(element: HTMLInputElement) {
        controller.registerHidden(element)
        const release = attach('inputElement', element)
        return () => {
          release()
          controller.registerHidden(null)
        }
      },
      keydown(event: KeyboardEvent) {
        const field = api().fieldScope() as never
        const form = api().fieldForm() as never
        commitOnEnter(
          enter,
          event,
          field && form ? { field, form } : undefined,
          () => maskedInputModel(context.state as unknown as MaskedView, options).formValue,
        )
      },
    } as unknown as MaskedInputApi
  },
  slots: (slot) => ({
    root: slot({
      attrs: maskedRootAttrs,
      bind: (_, part) => {
        const api = part.api as unknown as MaskedInputApi
        const detach = api.attachRoot()
        const stop = part.watchProps?.(() => api.controller.flush())
        return () => {
          stop?.()
          detach()
        }
      },
      state: maskedRootState,
    }),
    control: slot({
      props: {
        type: /* @__PURE__ */ opt.string({ default: 'text', doc: "The input's type." }),
        inputMode: /* @__PURE__ */ opt.string({ doc: 'The virtual keyboard to show.' }),
        autoCapitalize: /* @__PURE__ */ opt.string({
          doc: 'The `autocapitalize` hint for virtual keyboards.',
        }),
        autoCorrect: /* @__PURE__ */ opt.string({
          default: 'off',
          doc: 'The `autocorrect` hint for virtual keyboards.',
        }),
        spellCheck: /* @__PURE__ */ opt.value<boolean | 'true' | 'false'>({
          default: false,
          doc: 'Whether the browser checks the spelling of the value.',
        }),
      },
      attrs: {
        type: (_, __, props: MaskedInputProps) =>
          isMaskedInputType(props.type) ? props.type : 'text',
        inputmode: (state, options, props: MaskedInputProps) =>
          props.inputMode ?? maskedInputModel(state, options).inputMode,
        autocapitalize: (state, options, props: MaskedInputProps) =>
          props.autoCapitalize ?? maskedInputModel(state, options).autoCapitalize,
        autocorrect: (_, __, props: MaskedInputProps) => props.autoCorrect ?? 'off',
        spellcheck: (_, __, props: MaskedInputProps) => String(props.spellCheck ?? false),
        'aria-required': (_, options) => (options.required ? 'true' : undefined),
        disabled: (state, options) => on(isMaskedDisabled(state, options)),
        readonly: (_, options) => on(options.readOnly),
        ...maskedRootAttrs,
      },
      on: {
        keydown: (event, { api }) =>
          (api as unknown as MaskedInputApi).keydown(event as KeyboardEvent),
      },
      bind: (el, { api }) => (api as unknown as MaskedInputApi).attachInput(el as HTMLInputElement),
      state: maskedRootState,
    }),
    guide: slot({
      attrs: { 'aria-hidden': 'true', ...maskedDataAttrs },
      state: (state, options) => {
        const { guide } = maskedInputModel(state, options)
        return {
          ...maskedRootState(state, options),
          typed: guide.typed,
          remaining: guide.remaining,
        }
      },
    }),
    input: slot({
      attrs: {
        type: 'text',
        tabindex: '-1',
        'aria-hidden': 'true',
        name: (state, options) => state.field.name ?? options.name,
        value: (state, options) => maskedInputModel(state, options).formValue,
        style: (state, options) => hiddenInputStyle(Boolean(state.field.name ?? options.name)),
        id: (state, options) =>
          state.field.controlId && (state.field.name ?? options.name) == null
            ? `${state.field.controlId}-hidden-input`
            : undefined,
        form: (_, options) => options.form,
        required: (_, options) => on(options.required),
        pattern: (state, options) => maskedInputModel(state, options).pattern,
        disabled: (state, options) => on(isMaskedDisabled(state, options)),
        readonly: (_, options) => on(options.readOnly),
      },
      on: hiddenInputHandlers,
      bind: (el, { api }) =>
        (api as unknown as MaskedInputApi).attachHidden(el as HTMLInputElement),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const maskedInputTags = {
  root: 'div',
  control: 'input',
  guide: 'span',
  input: 'input',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const maskedInputSamples = {
  value: ['', '555123'],
  defaultValue: [undefined, '5551234567'],
}

export const maskedInputTree: PartTree = {
  component: 'MaskedInput',
  root: {
    part: 'Field.Root',
    when: 'field',
    props: { name: 'phone' },
    children: [
      { part: 'Field.Label', children: ['Phone'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        props: { mask: '(999) 999-9999' },
        handlers: { onValueChange: true },
        children: [
          { part: 'Input', bind: { 'aria-label': { when: '!field', value: 'Phone' } } },
          { part: 'Guide' },
        ],
      },
      { part: 'Field.Description', children: ['Ten digits'] },
    ],
  },
}

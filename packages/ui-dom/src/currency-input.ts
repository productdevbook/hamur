import {
  CURRENCY_INPUT_CONTROLLED_WARNING,
  CURRENCY_INPUT_INLINE_SYMBOL_WARNING,
  CURRENCY_INPUT_NO_INPUT_WARNING,
  MASKED_INPUT_INSERT_TYPES,
  REASONS,
  areCurrencyInputNegativesAllowed,
  createCurrencyInputChangeDetails,
  createCurrencyInputCommitDetails,
  createCurrencyInputInvalidDetails,
  fitCurrencyInputValue,
  formatCurrencyInputText,
  getCurrencyInputBlurState,
  getCurrencyInputBoundIssue,
  getCurrencyInputConfig,
  getCurrencyInputEdit,
  getCurrencyInputFallback,
  getCurrencyInputInputPropWarning,
  getCurrencyInputMisplacedProps,
  getCurrencyInputMode,
  getCurrencyInputRangeAttributes,
  getCurrencyInputState,
  getCurrencyInputTypeWarning,
  getCurrencyInputValue,
  getCurrencyInputValueIssue,
  getRangeLocale,
  isCurrencyInputType,
  mapCurrencyInputCaret,
  readCurrencyInputBound,
  readCurrencyInputText,
} from '@hamur/ui-core'
import type {
  CurrencyInputChangeEventDetails,
  CurrencyInputCommitEventDetails,
  CurrencyInputConfig,
  CurrencyInputFormat,
  CurrencyInputInvalidEventDetails,
  CurrencyInputMode,
  CurrencyInputPlacement,
  CurrencyInputSide,
  CurrencyInputState,
  CurrencyInputText,
  MaskedInputHistorySnapshot,
} from '@hamur/ui-core'
import { platform } from '@hamur/ui-utils/platform'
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

export interface CurrencyInputControllerParams {
  value: string | null
  defaultValue: string | null
  currency: string
  locale: Intl.LocalesArgument | undefined
  format: CurrencyInputFormat | undefined
  currencyPlacement: CurrencyInputPlacement
  min: string | number | undefined
  max: string | number | undefined
  formatOnBlur: boolean
  fixedDecimalEntry: boolean
  disabled: boolean
  readOnly: boolean
  controlled: boolean
  hasValueChangeHandler: boolean
  request(value: string | null, details: CurrencyInputChangeEventDetails): void
  onCommit(value: string | null, details: CurrencyInputCommitEventDetails): void
  onInvalid(attempted: string, details: CurrencyInputInvalidEventDetails): void
  setFocused(focused: boolean): void
}

export interface CurrencyInputModel {
  value: string | null
  text: string
  formattedValue: string
  currency: string
  negative: boolean
  filled: boolean
  focused: boolean
  formValue: string
  min: string | undefined
  max: string | undefined
  inputMode: CurrencyInputMode
  symbol: string
  side: CurrencyInputSide
  state: CurrencyInputState
  config: CurrencyInputConfig
}

type Result = FormattedInputResult<string | null, CurrencyInputState>

export function warnCurrencyInputInputProps(props: Record<string, unknown>) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (props.type !== undefined && !isCurrencyInputType(props.type)) {
    warn(getCurrencyInputTypeWarning(props.type))
  }
  for (const name of getCurrencyInputMisplacedProps(props)) {
    warn(getCurrencyInputInputPropWarning([name]))
  }
}

export function warnCurrencyInputSymbolPlacement(placement: CurrencyInputPlacement) {
  if (process.env.NODE_ENV !== 'production' && placement !== 'outside') {
    warn(CURRENCY_INPUT_INLINE_SYMBOL_WARNING)
  }
}

function report(name: string, value: unknown, issue: (n: string, v: unknown) => string | null) {
  const message = issue(name, value)
  if (message) {
    warn(message)
  }
}

export class CurrencyInputController {
  private connected = false
  private editState: { value: string | null; state: CurrencyInputState } | null = null
  private shown: { value: string | null; state: CurrencyInputState } | null = null
  private ownVersion = 0
  private edited = false
  private configSignature: string | null = null
  private caretFrom: CurrencyInputText | null = null
  private fitted: { source: unknown; config: CurrencyInputConfig; value: string | null } | null =
    null
  private checked: { value: unknown; defaultValue: unknown; min: unknown; max: unknown } | null =
    null
  private cache: {
    params: CurrencyInputControllerParams
    version: number
    connected: boolean
    model: CurrencyInputModel
  } | null = null
  private readonly engine: FormattedInputController<
    string | null,
    CurrencyInputState,
    CurrencyInputChangeEventDetails,
    CurrencyInputInvalidEventDetails
  >

  constructor(private readonly getParams: () => CurrencyInputControllerParams) {
    this.engine = new FormattedInputController(getParams, {
      controlledWarning: CURRENCY_INPUT_CONTROLLED_WARNING,
      noInputWarning: CURRENCY_INPUT_NO_INPUT_WARNING,
      view: () => this.model(),
      edit: (base, inputType, data) => this.edit(base, inputType, data),
      fallback: (options) => this.fallback(options),
      focusText: (snapshot) => this.focusText(snapshot),
      blurText: (snapshot, event) => this.blurText(snapshot, event),
      historyKey: (snapshot) => snapshot.text,
      fromHistory: (snapshot) => this.fromHistory(snapshot),
      outside: () =>
        createCurrencyInputChangeDetails(REASONS.none, undefined, this.model().formattedValue),
      reset: (event) => this.reset(event),
      changeDetails: (reason, event, result) =>
        createCurrencyInputChangeDetails(
          reason,
          event,
          formatCurrencyInputText(result.context, this.model().config, {
            focused: this.engine.focused,
          }).text,
        ),
      invalidDetails: (reason, event) => createCurrencyInputInvalidDetails(reason, event),
      applied: (result, _before, reason, _event, changed) => this.applied(result, reason, changed),
      writtenBack: () => {
        this.editState = null
        this.ownVersion += 1
      },
    })
  }

  connect() {
    this.engine.connect()
    this.connected = true
  }

  registerInput = (element: HTMLInputElement | null) => {
    this.engine.registerInput(element)
  }

  registerHidden = (element: HTMLInputElement | null) => {
    this.engine.registerHidden(element)
  }

  dispose() {
    this.connected = false
    this.edited = false
    this.caretFrom = null
    this.engine.dispose()
  }

  flush() {
    const from = this.caretFrom
    this.caretFrom = null
    const input = this.engine.element
    if (from && input && this.engine.isFocused()) {
      const model = this.model()
      if (input.value !== model.text) {
        const to = this.display(model.state, model.config)
        this.engine.write(
          model.text,
          mapCurrencyInputCaret(input.selectionStart ?? 0, from, to),
          mapCurrencyInputCaret(input.selectionEnd ?? 0, from, to),
        )
      }
    }
    this.engine.flush()
  }

  model(): CurrencyInputModel {
    const params = this.getParams()
    const version = this.engine.version * 65536 + this.ownVersion
    const cache = this.cache
    if (
      cache &&
      cache.params === params &&
      cache.version === version &&
      cache.connected === this.connected
    ) {
      return cache.model
    }
    const previous = cache?.model
    const config = this.syncConfig(params, previous)
    this.check(params)
    const value = this.fit(params.value, config)
    const state = this.stateFor(value, config)
    this.shown = { value, state }
    const focused = this.engine.focused
    const shown = this.display(state, config)
    const formatted = formatCurrencyInputText(state, config, { focused })
    const min = readCurrencyInputBound(params.min)
    const max = readCurrencyInputBound(params.max)
    const range = getCurrencyInputRangeAttributes(value, min, max)
    const model: CurrencyInputModel = {
      value,
      text: shown.text,
      formattedValue: formatted.text,
      currency: config.currency,
      negative: value !== null && value.startsWith('-'),
      filled: value !== null,
      focused,
      formValue: value ?? '',
      min: range.min,
      max: range.max,
      inputMode: getCurrencyInputMode({
        ios: platform.os.ios,
        android: platform.os.android,
        connected: this.connected,
        negativesAllowed: areCurrencyInputNegativesAllowed(min),
        maximumFractionDigits: config.maximumFractionDigits,
      }),
      symbol: config.valid ? formatted.symbol : '',
      side: formatted.side,
      state,
      config,
    }
    this.cache = { params, version, connected: this.connected, model }
    return model
  }

  private display(state: CurrencyInputState, config: CurrencyInputConfig) {
    const focused = this.engine.focused
    return formatCurrencyInputText(state, config, {
      focused,
      plain: this.getParams().formatOnBlur && focused,
    })
  }

  private syncConfig(
    params: CurrencyInputControllerParams,
    previous: CurrencyInputModel | undefined,
  ) {
    const config = getCurrencyInputConfig({
      currency: params.currency,
      locale: getRangeLocale(params.locale, this.connected),
      format: params.format,
      currencyPlacement: params.currencyPlacement,
    })
    const signature = JSON.stringify({
      currency: params.currency,
      locale: Array.isArray(params.locale)
        ? params.locale.map(String)
        : params.locale == null
          ? null
          : String(params.locale),
      format: params.format ?? {},
      placement: params.currencyPlacement,
      fixed: params.fixedDecimalEntry,
    })
    if (signature !== this.configSignature) {
      if (this.configSignature !== null) {
        this.engine.clearHistory()
        this.editState = null
        this.shown = null
        if (previous && this.engine.isFocused()) {
          this.caretFrom = this.display(previous.state, previous.config)
        }
      }
      this.configSignature = signature
      if (process.env.NODE_ENV !== 'production') {
        for (const message of config.warnings) {
          warn(message)
        }
      }
    }
    return config
  }

  private check(params: CurrencyInputControllerParams) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const checked = this.checked
    if (!checked || checked.value !== params.value) {
      report(params.controlled ? 'value' : 'defaultValue', params.value, getCurrencyInputValueIssue)
    }
    if (checked && checked.defaultValue !== params.defaultValue && !params.controlled) {
      report('defaultValue', params.defaultValue, getCurrencyInputValueIssue)
    }
    if (!checked || checked.min !== params.min) {
      report('min', params.min, getCurrencyInputBoundIssue)
    }
    if (!checked || checked.max !== params.max) {
      report('max', params.max, getCurrencyInputBoundIssue)
    }
    this.checked = {
      value: params.value,
      defaultValue: params.defaultValue,
      min: params.min,
      max: params.max,
    }
  }

  private fit(source: unknown, config: CurrencyInputConfig) {
    const fitted = this.fitted
    if (fitted && fitted.source === source && fitted.config === config) {
      return fitted.value
    }
    const value = fitCurrencyInputValue(source, config)
    this.fitted = { source, config, value }
    return value
  }

  private stateFor(value: string | null, config: CurrencyInputConfig) {
    const edit = this.editState
    if (edit && edit.value === value) {
      return edit.state
    }
    if (this.shown && this.shown.value === value) {
      return this.shown.state
    }
    return getCurrencyInputState(value, config, {
      fixedDecimalEntry: this.getParams().fixedDecimalEntry,
    })
  }

  private currentState(text: string) {
    const model = this.model()
    const edit = this.editState
    if (edit && this.display(edit.state, model.config).text === text) {
      return edit.state
    }
    return model.state
  }

  private options() {
    const params = this.getParams()
    const model = this.model()
    return {
      config: model.config,
      negativesAllowed: areCurrencyInputNegativesAllowed(readCurrencyInputBound(params.min)),
      fixedDecimalEntry: params.fixedDecimalEntry,
      plain: params.formatOnBlur && this.engine.focused,
    }
  }

  private edit(
    base: FormattedInputSnapshot<string | null>,
    inputType: string,
    data: string | null,
  ): Result {
    const state = this.currentState(base.text)
    const result = getCurrencyInputEdit({
      text: base.text,
      selectionStart: base.selectionStart,
      selectionEnd: base.selectionEnd,
      inputType,
      data,
      state,
      ...this.options(),
    })
    if (!result) {
      return { ...base, invalid: null, context: state }
    }
    return {
      value: result.rejected ? base.value : getCurrencyInputValue(result.state),
      text: result.text,
      selectionStart: result.selectionStart,
      selectionEnd: result.selectionEnd,
      invalid:
        result.rejected && MASKED_INPUT_INSERT_TYPES.has(inputType) ? result.attempted : null,
      context: result.rejected ? state : result.state,
    }
  }

  private fallback(
    options: FormattedInputFallbackOptions<string | null>,
  ): FormattedInputFallbackResult<string | null, CurrencyInputState> {
    const { value: current, previousText, text } = options
    const settings = this.options()
    const { config } = settings
    const state = this.currentState(previousText)
    const keep = (
      invalid: string | null,
      written: string,
    ): FormattedInputFallbackResult<string | null, CurrencyInputState> => ({
      value: current,
      text: written,
      selectionStart: options.previousSelectionStart,
      selectionEnd: options.previousSelectionEnd,
      invalid,
      context: state,
      reason: REASONS.inputChange,
    })
    if (options.registration) {
      const read = readCurrencyInputText(text, config)
      const model = this.model()
      if (!read.state || getCurrencyInputValue(read.state) === current) {
        return { ...keep(null, model.text), selectionStart: 0, selectionEnd: 0 }
      }
      const next = getCurrencyInputState(getCurrencyInputValue(read.state), config, {
        fixedDecimalEntry: settings.fixedDecimalEntry,
      })
      const shown = this.display(next, config).text
      return {
        value: getCurrencyInputValue(next),
        text: shown,
        selectionStart: shown.length,
        selectionEnd: shown.length,
        invalid: null,
        context: next,
        reason: REASONS.inputChange,
      }
    }
    const result = getCurrencyInputFallback({
      previousText,
      text,
      caret: options.caret,
      typed: options.typed,
      state,
      config,
      fixedDecimalEntry: settings.fixedDecimalEntry,
      plain: settings.plain,
    })
    if (result.rejected) {
      return keep(text, previousText)
    }
    const value = getCurrencyInputValue(result.state)
    return {
      value,
      text: result.text,
      selectionStart: result.caret,
      selectionEnd: result.caret,
      invalid: null,
      context: result.state,
      reason: value === null ? REASONS.inputClear : REASONS.inputChange,
    }
  }

  private focusText(snapshot: FormattedInputSnapshot<string | null>) {
    this.edited = false
    const params = this.getParams()
    const model = this.model()
    if (!params.formatOnBlur && !model.config.accounting) {
      return null
    }
    const from = formatCurrencyInputText(model.state, model.config)
    const to = this.display(model.state, model.config)
    if (to.text === snapshot.text) {
      return null
    }
    return {
      text: to.text,
      selectionStart: mapCurrencyInputCaret(snapshot.selectionStart, from, to),
      selectionEnd: mapCurrencyInputCaret(snapshot.selectionEnd, from, to),
    }
  }

  private blurText(snapshot: FormattedInputSnapshot<string | null>, event: FocusEvent) {
    const model = this.model()
    const state = getCurrencyInputBlurState(this.currentState(snapshot.text), model.config)
    this.editState = { value: snapshot.value, state }
    this.ownVersion += 1
    if (this.edited) {
      this.edited = false
      this.getParams().onCommit(
        snapshot.value,
        createCurrencyInputCommitDetails(
          snapshot.value === null ? REASONS.inputClear : REASONS.inputBlur,
          event,
        ),
      )
    }
    return formatCurrencyInputText(state, model.config).text
  }

  private fromHistory(snapshot: MaskedInputHistorySnapshot): Result {
    const { config, fixedDecimalEntry } = this.options()
    const read = readCurrencyInputText(snapshot.value, config)
    let state = read.state ?? this.model().state
    if (fixedDecimalEntry) {
      state = getCurrencyInputState(getCurrencyInputValue(state), config, {
        fixedDecimalEntry: true,
      })
    }
    return {
      value: getCurrencyInputValue(state),
      text: this.display(state, config).text,
      selectionStart: snapshot.selectionStart,
      selectionEnd: snapshot.selectionEnd,
      invalid: null,
      context: state,
    }
  }

  private reset(event: Event) {
    const params = this.getParams()
    const model = this.model()
    const value = fitCurrencyInputValue(params.defaultValue, model.config)
    if (value === model.value) {
      return null
    }
    const state = getCurrencyInputState(value, model.config, {
      fixedDecimalEntry: params.fixedDecimalEntry,
    })
    return {
      value,
      details: createCurrencyInputChangeDetails(
        REASONS.formReset,
        event,
        formatCurrencyInputText(state, model.config, { focused: this.engine.focused }).text,
      ),
    }
  }

  private applied(result: Result, reason: FormattedInputChangeReason, changed: boolean) {
    this.editState = { value: result.value, state: result.context }
    this.ownVersion += 1
    if (
      changed &&
      (reason === REASONS.inputChange ||
        reason === REASONS.inputClear ||
        reason === REASONS.inputPaste)
    ) {
      this.edited = true
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const on = (flag: unknown) => (flag ? '' : undefined)

const currencyInputOptions = /* @__PURE__ */ defineOptions({
  currency: /* @__PURE__ */ opt.string({ doc: 'The ISO 4217 currency code, such as `USD`.' }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: 'The locale the amount is formatted in.',
  }),
  format: /* @__PURE__ */ opt.value<CurrencyInputFormat | undefined>({
    doc: 'Options of `Intl.NumberFormat` for the amount.',
  }),
  currencyPlacement: /* @__PURE__ */ opt.enum(['inline', 'outside'] as const, {
    default: 'inline',
    doc: 'Where the currency is shown: in the input text, or in `CurrencyInput.Symbol`.',
  }),
  value: /* @__PURE__ */ opt.value<string | null>({
    controlled: true,
    default: null,
    reasons: [
      REASONS.inputChange,
      REASONS.inputClear,
      REASONS.inputPaste,
      REASONS.formReset,
      REASONS.none,
    ],
    doc: 'The amount as a canonical decimal string, `null` when empty.',
  }),
  onValueCommitted: /* @__PURE__ */ opt.callback<
    (value: string | null, details: CurrencyInputCommitEventDetails) => void
  >({ doc: 'Callback fired when the amount is committed: on blur, and when it is cleared.' }),
  onValueInvalid: /* @__PURE__ */ opt.callback<
    (value: string, details: CurrencyInputInvalidEventDetails) => void
  >({ doc: 'Callback fired when typed or pasted text has characters the field rejects.' }),
  min: /* @__PURE__ */ opt.value<string | number | undefined>({ doc: 'The minimum amount.' }),
  max: /* @__PURE__ */ opt.value<string | number | undefined>({ doc: 'The maximum amount.' }),
  formatOnBlur: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the input shows the amount unformatted while focused.',
  }),
  fixedDecimalEntry: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether typed digits fill the amount from the smallest unit.',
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

type CurrencyFlags = ResolvedOptions<typeof currencyInputOptions> & {
  readonly defaultValue?: string | null | undefined
}

type CurrencyHandlers = Pick<
  CurrencyInputControllerParams,
  'request' | 'onCommit' | 'onInvalid' | 'setFocused'
>

export interface CurrencyRuntime {
  controller?: CurrencyInputController
  params?: CurrencyInputControllerParams & { version?: number }
  /** The params from the instance's current state, for the controller's events. */
  fresh?: () => CurrencyInputControllerParams
  handlers?: CurrencyHandlers
  /** Stable functions that call `handlers`, so equal values keep the params object. */
  bridge?: CurrencyHandlers
}

export interface CurrencyView {
  readonly value: string | null
  readonly focused: boolean
  readonly version: number
  readonly runtime: CurrencyRuntime
  readonly field: FieldState
}

const isCurrencyDisabled = (state: CurrencyView, options: CurrencyFlags) =>
  Boolean(state.field.disabled || options.disabled)

const currencyBridgeOf = (runtime: CurrencyRuntime): CurrencyHandlers =>
  (runtime.bridge ??= {
    request: (value, details) => runtime.handlers?.request(value, details),
    onCommit: (value, details) => runtime.handlers?.onCommit(value, details),
    onInvalid: (value, details) => runtime.handlers?.onInvalid(value, details),
    setFocused: (focused) => runtime.handlers?.setFocused(focused),
  })

const currencyControllerOf = (runtime: CurrencyRuntime) =>
  (runtime.controller ??= new CurrencyInputController(() => runtime.fresh?.() ?? runtime.params!))

function currencyParams(state: CurrencyView, options: CurrencyFlags) {
  const { runtime } = state
  return (runtime.params = sameParams(runtime.params, {
    value: state.value ?? null,
    defaultValue: options.defaultValue ?? null,
    currency: options.currency as string,
    locale: options.locale,
    format: options.format,
    currencyPlacement: options.currencyPlacement,
    min: options.min,
    max: options.max,
    formatOnBlur: options.formatOnBlur,
    fixedDecimalEntry: options.fixedDecimalEntry,
    disabled: isCurrencyDisabled(state, options),
    readOnly: options.readOnly,
    controlled: options.value !== undefined,
    hasValueChangeHandler: Boolean(options.hasValueChangeHandler),
    // Read so a focus or a canceled change, which change no value, renders again.
    version: state.version,
    ...currencyBridgeOf(runtime),
  }))
}

/** The model of `state` and `options`: what the parts render. */
export function currencyInputModel(
  state: CurrencyView,
  options: CurrencyFlags,
): CurrencyInputModel {
  currencyParams(state, options)
  return currencyControllerOf(state.runtime).model()
}

const currencyRootState = (state: CurrencyView, options: CurrencyFlags) => {
  const model = currencyInputModel(state, options)
  return {
    disabled: isCurrencyDisabled(state, options),
    touched: state.field.touched,
    dirty: state.field.dirty,
    valid: state.field.valid,
    filled: model.filled,
    focused: state.focused,
    value: model.value,
    formattedValue: model.formattedValue,
    currency: model.currency,
    negative: model.negative,
    readOnly: options.readOnly,
    required: options.required,
  }
}

const currencySharedAttrs = {
  'data-disabled': (state: CurrencyView, options: CurrencyFlags) =>
    on(isCurrencyDisabled(state, options)),
  'data-focused': (state: CurrencyView) => on(state.focused),
  'data-negative': (state: CurrencyView, options: CurrencyFlags) =>
    on(currencyInputModel(state, options).negative),
}
const currencyRootAttrs = {
  ...currencySharedAttrs,
  'data-filled': (state: CurrencyView, options: CurrencyFlags) =>
    on(currencyInputModel(state, options).filled),
  'data-readonly': (_: CurrencyView, options: CurrencyFlags) => on(options.readOnly),
  'data-required': (_: CurrencyView, options: CurrencyFlags) => on(options.required),
}

export interface CurrencyInputProps {
  inputMode?: string | undefined
  autoComplete?: string | undefined
  autoCorrect?: string | undefined
  spellCheck?: boolean | 'true' | 'false' | undefined
}

export interface CurrencyInputApi extends FieldControlApi {
  readonly controller: CurrencyInputController
  /** The model as the last params give it. */
  model(): CurrencyInputModel
  attachRoot(): () => void
  attachInput(element: HTMLInputElement): () => void
  attachHidden(element: HTMLInputElement): () => void
  keydown(event: KeyboardEvent): void
}

/**
 * CurrencyInput as a primitive (01 · The primitive): the Root (`root`), the Input (`control`, the
 * Field's control), the Symbol (present with `currencyPlacement="outside"`), and the hidden
 * `type="number"` input the form submits (`input`), which a renderer renders as the Root's last
 * child. The runtime is `CurrencyInputController`, which owns the Input's text: a renderer writes
 * only its first text (`api.model().text`) as the uncontrolled value.
 */
export const currencyInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'currency-input',
  options: currencyInputOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      slot: 'control',
      input: 'input',
      parts: ['root'],
      labelable: () => 'control',
      ariaLabelWins: false,
      value: (state: CurrencyView, options: CurrencyFlags) =>
        currencyInputModel(state, options).value,
      disabled: (state: CurrencyView, options: CurrencyFlags) => isCurrencyDisabled(state, options),
      filled: (value) => value !== null,
    }),
  ],
  state: () => ({
    focused: false,
    version: 0,
    runtime: {} as CurrencyRuntime,
    inputElement: undefined as HTMLInputElement | undefined,
    controlElement: undefined as HTMLElement | undefined,
  }),
  api: (context) => {
    const options = context.options as CurrencyFlags
    const { runtime } = context.state as unknown as CurrencyView
    const view = () => context.state as unknown as CurrencyView
    const bump = () => context.set('version', view().version + 1)
    runtime.fresh = () => currencyParams(view(), options)
    runtime.handlers = {
      request(value, details) {
        context.change('value', value, { reason: details.reason, shared: details as never })
        bump()
      },
      onCommit: (value, details) => options.onValueCommitted?.(value, details),
      onInvalid: (value, details) => options.onValueInvalid?.(value, details),
      setFocused(focused) {
        context.set('focused', focused)
        bump()
      },
    }
    const controller = currencyControllerOf(runtime)
    const attach = (key: 'inputElement' | 'controlElement', element: HTMLElement) => {
      context.set(key, element as never)
      return () => {
        if ((context.state as Record<string, unknown>)[key] === element) context.set(key, undefined)
      }
    }
    const enter = new Timeout()
    context.own(() => enter.clear())
    const api = () => context.instance.api as unknown as CurrencyInputApi
    return {
      controller,
      model: () => currencyInputModel(view(), options),
      attachRoot() {
        controller.connect()
        // The model can change once connected (the client's locale and platform).
        bump()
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
          () => currencyInputModel(view(), options).value,
        )
      },
    } as unknown as CurrencyInputApi
  },
  slots: (slot) => ({
    root: slot({
      attrs: currencyRootAttrs,
      bind: (_, part) => {
        const api = part.api as unknown as CurrencyInputApi
        const detach = api.attachRoot()
        const stop = part.watchProps?.(() => api.controller.flush())
        return () => {
          stop?.()
          detach()
        }
      },
      state: currencyRootState,
    }),
    control: slot({
      props: {
        inputMode: /* @__PURE__ */ opt.string({ doc: 'The virtual keyboard to show.' }),
        autoComplete: /* @__PURE__ */ opt.string({
          default: 'off',
          doc: 'The `autocomplete` hint, such as `transaction-amount`.',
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
        type: 'text',
        inputmode: (state, options, props: CurrencyInputProps) =>
          props.inputMode ?? currencyInputModel(state, options).inputMode,
        autocomplete: (_, __, props: CurrencyInputProps) => props.autoComplete ?? 'off',
        autocorrect: (_, __, props: CurrencyInputProps) => props.autoCorrect ?? 'off',
        spellcheck: (_, __, props: CurrencyInputProps) => String(props.spellCheck ?? false),
        'aria-required': (_, options) => (options.required ? 'true' : undefined),
        disabled: (state, options) => on(isCurrencyDisabled(state, options)),
        readonly: (_, options) => on(options.readOnly),
        ...currencyRootAttrs,
      },
      on: {
        keydown: (event, { api }) =>
          (api as unknown as CurrencyInputApi).keydown(event as KeyboardEvent),
      },
      bind: (el, { api }) =>
        (api as unknown as CurrencyInputApi).attachInput(el as HTMLInputElement),
      state: currencyRootState,
    }),
    symbol: slot({
      present: (_, options) => options.currencyPlacement === 'outside',
      attrs: {
        'aria-hidden': 'true',
        'data-side': (state, options) => currencyInputModel(state, options).side,
        ...currencySharedAttrs,
      },
      state: (state, options) => {
        const model = currencyInputModel(state, options)
        return { ...currencyRootState(state, options), symbol: model.symbol, side: model.side }
      },
    }),
    input: slot({
      attrs: {
        type: 'number',
        tabindex: '-1',
        'aria-hidden': 'true',
        name: (state, options) => state.field.name ?? options.name,
        value: (state, options) => currencyInputModel(state, options).formValue,
        style: (state, options) => hiddenInputStyle(Boolean(state.field.name ?? options.name)),
        id: (state, options) =>
          state.field.controlId && (state.field.name ?? options.name) == null
            ? `${state.field.controlId}-hidden-input`
            : undefined,
        form: (_, options) => options.form,
        min: (state, options) => currencyInputModel(state, options).min,
        max: (state, options) => currencyInputModel(state, options).max,
        step: 'any',
        required: (_, options) => on(options.required),
        disabled: (state, options) => on(isCurrencyDisabled(state, options)),
        readonly: (_, options) => on(options.readOnly),
      },
      on: hiddenInputHandlers,
      bind: (el, { api }) =>
        (api as unknown as CurrencyInputApi).attachHidden(el as HTMLInputElement),
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const currencyInputTags = {
  root: 'div',
  control: 'input',
  symbol: 'span',
  input: 'input',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const currencyInputSamples = {
  value: [null, '-12.5'],
  defaultValue: [undefined, '1234.56'],
}

export const currencyInputTree: PartTree = {
  component: 'CurrencyInput',
  root: {
    part: 'Field.Root',
    when: 'field',
    props: { name: 'amount' },
    children: [
      { part: 'Field.Label', children: ['Amount'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        props: { currency: 'USD', locale: 'en-US' },
        bind: { currencyPlacement: 'currencyPlacement' },
        handlers: { onValueChange: true },
        children: [
          { part: 'Symbol', when: 'currencyPlacement=outside' },
          { part: 'Input', bind: { 'aria-label': { when: '!field', value: 'Amount' } } },
        ],
      },
      { part: 'Field.Description', children: ['In dollars'] },
    ],
  },
}

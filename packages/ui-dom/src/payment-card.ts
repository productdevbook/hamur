import {
  isComposingKeyEvent,
  PAYMENT_CARD_BRANDS,
  PAYMENT_CARD_CONTROLLED_WARNING,
  PAYMENT_CARD_DEFAULTS,
  REASONS,
  createChangeEventDetails,
  createGenericEventDetails,
  detectPaymentCardBrand,
  editPaymentCardCode,
  editPaymentCardExpiry,
  editPaymentCardNumber,
  fitPaymentCardDigits,
  fitPaymentCardExpiry,
  getPaymentCardBrandLabel,
  getPaymentCardCodeModel,
  getPaymentCardErrorMessage,
  getPaymentCardExpiryError,
  getPaymentCardExpiryModel,
  getPaymentCardInputEdit,
  getPaymentCardNumberModel,
  resolveMaskedInputComplete,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  PaymentCardBrandInfo,
  PaymentCardEdit,
  PaymentCardEditOptions,
  PaymentCardError,
  PaymentCardLabels,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInput,
  linked,
  opt,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldControlApi,
  FieldState,
  Linked,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { FormattedInputController } from './formatted-input'
import { Timeout, commitOnEnter } from './formatted-input-parts'
import type { FormattedInputChangeReason, FormattedInputResult } from './formatted-input'
import type { FieldLike } from './primitive/fieldControl'

export type PaymentCardChangeEventReason = FormattedInputChangeReason
export type PaymentCardInputEventReason = typeof REASONS.inputChange | typeof REASONS.inputPaste

export interface PaymentCardNumberChangeEventExtra {
  /** The brand's id, `null` while it is not certain. */
  brand: string | null
  /** The digits in the brand's groups. */
  formattedValue: string
  /** Whether the length is one of the brand's and the check digit is right. */
  complete: boolean
  error: PaymentCardError | null
}
export interface PaymentCardExpiryChangeEventExtra {
  /** 1 to 12, `null` until both of its digits are there. */
  month: number | null
  /** Four digits, `null` until the value has all of its four. */
  year: number | null
  complete: boolean
  error: PaymentCardError | null
}
export interface PaymentCardCvcChangeEventExtra {
  complete: boolean
  error: PaymentCardError | null
}
export type PaymentCardNumberChangeEventDetails = ChangeEventDetails<PaymentCardChangeEventReason> &
  PaymentCardNumberChangeEventExtra
export type PaymentCardExpiryChangeEventDetails = ChangeEventDetails<PaymentCardChangeEventReason> &
  PaymentCardExpiryChangeEventExtra
export type PaymentCardCvcChangeEventDetails = ChangeEventDetails<PaymentCardChangeEventReason> &
  PaymentCardCvcChangeEventExtra

export interface PaymentCardInputEventDetails {
  reason: PaymentCardInputEventReason
  event: Event
}
export interface PaymentCardBrandChangeEventDetails {
  reason: PaymentCardChangeEventReason
  event: Event
}

const on = (flag: unknown) => (flag ? '' : undefined)

// ---------------------------------------------------------------------------------------------
// The Root
// ---------------------------------------------------------------------------------------------

const paymentCardOptions = /* @__PURE__ */ defineOptions({
  brands: /* @__PURE__ */ opt.value<readonly PaymentCardBrandInfo[]>({
    default: PAYMENT_CARD_BRANDS,
    doc: 'The brands a number is recognized as: their name, prefixes, lengths, grouping and the length of\nthe security code. Replaces the built-in table.',
  }),
  acceptedBrands: /* @__PURE__ */ opt.value<readonly string[] | undefined>({
    doc: 'The ids of the brands that are accepted; a number of another one is invalid. Every brand by\ndefault.',
  }),
  onBrandChange: /* @__PURE__ */ opt.callback<
    (brand: string | null, details: PaymentCardBrandChangeEventDetails) => void
  >({
    doc: 'Callback fired when the number is recognized as another brand, with its id, or `null` while it is\nnot certain. Not fired for the initial value.',
  }),
  autoAdvance: /* @__PURE__ */ opt.boolean({
    default: PAYMENT_CARD_DEFAULTS.autoAdvance,
    doc: 'Whether focus moves to the next input of the card once a typed digit completes a value that\nnothing can follow, and back on Backspace in an empty one. Tell people so in visible text.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the values.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<PaymentCardLabels> | undefined>({
    doc: 'The names of the brands by id, and the messages of the errors.',
  }),
})

export type PaymentCardOptions = ResolvedOptions<typeof paymentCardOptions>

export interface PaymentCardView {
  /** The id of the number's brand, known once the Number is bound. */
  readonly brand: string | null
}

export interface PaymentCardApi {
  /** Writes the brand of the bound Number; `report` calls `onBrandChange`. */
  setBrand(
    brand: string | null,
    report?: { reason: PaymentCardChangeEventReason; event: Event | undefined },
  ): void
  /** Adds a bound input to the ones `autoAdvance` moves between. */
  attachInput(input: HTMLInputElement): () => void
  /** Focuses the next or previous enabled input in document order; whether there is one. */
  move(from: HTMLInputElement, direction: 1 | -1): boolean
}

const rootAttrs = {
  'data-brand': (state: PaymentCardView) => state.brand ?? undefined,
  'data-disabled': (_: unknown, options: PaymentCardOptions) => on(options.disabled),
  'data-readonly': (_: unknown, options: PaymentCardOptions) => on(options.readOnly),
}
const rootState = (state: PaymentCardView, options: PaymentCardOptions) => ({
  brand: state.brand,
  disabled: options.disabled,
  readOnly: options.readOnly,
})

const boundInputs = new WeakMap<object, Set<HTMLInputElement>>()

/**
 * PaymentCard as a primitive: the Root, which holds the brand table and the brand its Number is
 * recognized as, and the Brand, whose text a renderer writes from its slot state (`label`). The
 * inputs are primitives of their own, each a control of its own Field, given this instance as
 * their internal `root` option.
 */
export const paymentCardPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'payment-card',
  options: paymentCardOptions,
  state: () => ({ brand: null as string | null }),
  api: (context): PaymentCardApi => {
    const options = context.options as PaymentCardOptions
    // Outlives the api, which is built again after StrictMode destroys and keeps the instance.
    const inputs = boundInputs.get(context.instance) ?? new Set<HTMLInputElement>()
    boundInputs.set(context.instance, inputs)
    return {
      setBrand(brand, report) {
        if (brand === (context.state as PaymentCardView).brand) return
        context.set('brand', brand)
        if (report) {
          options.onBrandChange?.(
            brand,
            createGenericEventDetails(
              report.reason,
              report.event,
            ) as PaymentCardBrandChangeEventDetails,
          )
        }
      },
      attachInput(input) {
        inputs.add(input)
        return () => inputs.delete(input)
      },
      move(from, direction) {
        const side =
          direction > 0 ? from.DOCUMENT_POSITION_FOLLOWING : from.DOCUMENT_POSITION_PRECEDING
        let target: HTMLInputElement | undefined
        for (const input of inputs) {
          if (input === from || input.disabled) continue
          if (!(from.compareDocumentPosition(input) & side)) continue
          if (!target || !(target.compareDocumentPosition(input) & side)) target = input
        }
        if (!target) return false
        target.focus()
        if (direction < 0) target.setSelectionRange(target.value.length, target.value.length)
        return true
      },
    }
  },
  slots: (slot) => ({
    root: slot({ attrs: rootAttrs, state: rootState }),
    brand: slot({
      attrs: rootAttrs,
      state: (state, options) => ({
        ...rootState(state, options),
        label: getPaymentCardBrandLabel(state.brand, options.brands, options.labels),
      }),
    }),
  }),
})

// ---------------------------------------------------------------------------------------------
// The inputs
// ---------------------------------------------------------------------------------------------

type RootLink = Linked<typeof paymentCardPrimitive>

const inputOptions = /* @__PURE__ */ defineOptions({
  onValueComplete: /* @__PURE__ */ opt.callback<
    (value: string, details: PaymentCardInputEventDetails) => void
  >({
    doc: 'Callback fired after `onValueChange` when an edit completes the value.',
  }),
  onValueInvalid: /* @__PURE__ */ opt.callback<
    (value: string, details: PaymentCardInputEventDetails) => void
  >({
    doc: 'Callback fired when typed, pasted or dropped text has characters the input rejects.',
  }),
  name: /* @__PURE__ */ opt.string({
    doc: 'Identifies the field when a form is submitted. With a name, the card data is sent to your\nserver; leave it out to keep it in the page.',
  }),
  form: /* @__PURE__ */ opt.string({
    doc: 'The `id` of the `form` element the hidden input belongs to.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must enter a value before submitting a form.',
  }),
  /** The enclosing Root's instance. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
  /** Whether the renderer was given `onValueChange`, which the instance keeps out of its options. */
  hasValueChangeHandler: /* @__PURE__ */ opt.boolean({ internal: true }),
})

const REASON_LIST = [
  REASONS.inputChange,
  REASONS.inputClear,
  REASONS.inputPaste,
  REASONS.formReset,
  REASONS.none,
] as const

type InputOptions = ResolvedOptions<typeof inputOptions> & {
  readonly value?: string | undefined
  readonly defaultValue?: string | undefined
  readonly maxYears?: number | undefined
}

export interface PaymentCardInputView {
  readonly value: string
  readonly focused: boolean
  readonly version: number
  readonly root: RootLink | undefined
  readonly field: FieldState
  readonly inputElement: HTMLInputElement | undefined
  readonly controlElement: HTMLElement | undefined
}

export interface PaymentCardInputModel {
  /** The digits, which the hidden input submits. */
  readonly value: string
  /** The text of the visible input. */
  readonly text: string
  readonly complete: boolean
  readonly pattern: string | undefined
}

/** What one of the three inputs decides; each reads the Root through the state it is given. */
interface InputKind {
  fit(value: string): string
  model(
    value: string,
    state: PaymentCardInputView,
  ): Omit<PaymentCardInputModel, 'value'> & { readonly full: boolean }
  /** Read in the browser only: an expiry's reads the clock. */
  error(value: string, state: PaymentCardInputView, options: InputOptions): PaymentCardError | null
  edit(options: PaymentCardEditOptions, state: PaymentCardInputView): PaymentCardEdit
  extra?(value: string, state: PaymentCardInputView): object
  /** The brand the value has, for the input that decides it. */
  brand?(value: string, state: PaymentCardInputView): string | null
}

const rootOptionsOf = (state: PaymentCardInputView) =>
  state.root?.options as PaymentCardOptions | undefined
const brandsOf = (state: PaymentCardInputView) =>
  rootOptionsOf(state)?.brands ?? PAYMENT_CARD_BRANDS
const brandOf = (state: PaymentCardInputView) => {
  const id = (state.root?.state as PaymentCardView | undefined)?.brand
  return id == null ? undefined : brandsOf(state).find((brand) => brand.id === id)
}

const numberModel = (value: string, state: PaymentCardInputView) =>
  getPaymentCardNumberModel(value, {
    brands: brandsOf(state),
    acceptedBrands: rootOptionsOf(state)?.acceptedBrands,
  })

const numberKind: InputKind = {
  fit: fitPaymentCardDigits,
  model: numberModel,
  error: (value, state) => numberModel(value, state).error,
  edit: (options, state) => editPaymentCardNumber(options, brandsOf(state)),
  extra(value, state) {
    const { brand, text } = numberModel(value, state)
    return { brand, formattedValue: text }
  },
  brand: (value, state) => detectPaymentCardBrand(value, brandsOf(state)).brand?.id ?? null,
}

const expiryKind: InputKind = {
  fit: fitPaymentCardExpiry,
  model: getPaymentCardExpiryModel,
  error(value, _, { maxYears }) {
    const now = new Date()
    return getPaymentCardExpiryError(
      value,
      { year: now.getFullYear(), month: now.getMonth() + 1 },
      maxYears,
    )
  },
  edit: editPaymentCardExpiry,
  extra(value) {
    const { month, year } = getPaymentCardExpiryModel(value)
    return { month, year }
  },
}

const cvcKind: InputKind = {
  fit: fitPaymentCardDigits,
  model: (value, state) => getPaymentCardCodeModel(value, brandOf(state)),
  error: (value, state) => getPaymentCardCodeModel(value, brandOf(state)).error,
  edit: (options, state) => editPaymentCardCode(options, brandOf(state)),
}

const modelOf = (kind: InputKind, state: PaymentCardInputView): PaymentCardInputModel => {
  const value = kind.fit(state.value)
  const { text, complete, pattern } = kind.model(value, state)
  return { value, text, complete, pattern }
}

const inputDisabled = (state: PaymentCardInputView) =>
  Boolean(state.field.disabled || rootOptionsOf(state)?.disabled)
const inputReadOnly = (state: PaymentCardInputView) => Boolean(rootOptionsOf(state)?.readOnly)

export interface PaymentCardInputApi extends FieldControlApi {
  /**
   * The value as the parts render it. A renderer writes `text` once, as the element's uncontrolled
   * value; the runtime writes every later one.
   */
  model(): PaymentCardInputModel
  /** The visible input's element (its `bind`). */
  attach(input: HTMLInputElement, part: PartContext): () => void
  /** The hidden input's element (its `bind`). */
  attachHidden(input: HTMLInputElement): () => void
  keydown(event: KeyboardEvent, input: HTMLInputElement): void
}

interface InputContext {
  readonly instance: AnyInstance
  readonly state: object
  readonly options: object
  set(key: string, value: unknown): void
  change(key: 'value', value: string, init: object): boolean
  own(cleanup: () => void): void
  onCommit(fn: () => void): () => void
}

type InputDetails = ChangeEventDetails<PaymentCardChangeEventReason>

/** A digit typed one at a time, as opposed to a paste, a fill or an undo. */
const isTyped = (event: Event | undefined) =>
  event?.type === 'compositionend' ||
  ((event?.type === 'beforeinput' || event?.type === 'input') &&
    /^insert(?:Composition)?Text$/.test((event as InputEvent).inputType ?? ''))

function createInputApi(
  kind: InputKind,
  given: unknown,
): Omit<PaymentCardInputApi, keyof FieldControlApi> {
  const context = given as InputContext
  const state = context.state as PaymentCardInputView
  const options = context.options as InputOptions
  const rootApi = () => state.root?.instance.api as PaymentCardApi | undefined
  const fieldApi = () => context.instance.api as unknown as FieldControlApi
  const model = () => modelOf(kind, state)
  const enter = new Timeout()

  let hidden: HTMLInputElement | null = null
  let form: HTMLFormElement | null = null
  let message = ''
  let judged: { value: string; error: PaymentCardError | null; message: string } | undefined
  /** What follows an edit of a controlled value, once the app takes it. */
  let unconfirmed: { value: string; finish(): void } | undefined
  let changed: { value: string; reason: PaymentCardChangeEventReason; event: Event } | undefined

  const syncBrand = (silent = false) => {
    if (!kind.brand) return
    const { value } = model()
    const cause = changed?.value === value ? changed : undefined
    rootApi()?.setBrand(
      kind.brand(value, state),
      silent ? undefined : { reason: cause?.reason ?? REASONS.none, event: cause?.event },
    )
  }

  // The renderer writes the pattern too; the Field may read it before that.
  const syncValidity = () => {
    if (!hidden) return
    const { value, pattern } = model()
    const error = kind.error(value, state, options)
    if (pattern === undefined) hidden.removeAttribute('pattern')
    else if (hidden.getAttribute('pattern') !== pattern) hidden.setAttribute('pattern', pattern)
    const next = getPaymentCardErrorMessage(error, rootOptionsOf(state)?.labels)
    if (next !== message) {
      message = next
      hidden.setCustomValidity(next)
    }
    const last = judged
    judged = { value, error, message }
    // The value's own change reaches the Field by itself; a change of brand, month or label does not.
    if (!last || last.value !== value || state.field.valid === null) return
    if (last.error === error && last.message === message) return
    const field = fieldApi().fieldScope() as FieldLike | undefined
    void field?.validation.commit(value)
  }

  const watchForm = (next: HTMLFormElement | null) => {
    if (next === form) return
    form?.removeEventListener('submit', submitting, true)
    form = next
    form?.addEventListener('submit', submitting, true)
  }
  // On web, reading the form of the hidden input gives the form its new validity.
  const judge = () => {
    syncValidity()
    watchForm(hidden?.form ?? null)
  }
  /** The browser validated the form before this event, with what the clock said at the last commit. */
  const submitting = (event: Event) => {
    const before = message
    judge()
    const { submitter } = event as SubmitEvent
    if (message === before || !form || form.noValidate) return
    if ((submitter as HTMLButtonElement | null)?.formNoValidate || form.reportValidity()) return
    event.preventDefault()
    event.stopImmediatePropagation()
  }

  const controller = new FormattedInputController<
    string,
    null,
    InputDetails,
    PaymentCardInputEventDetails
  >(
    () => ({
      value: state.value,
      disabled: inputDisabled(state),
      readOnly: inputReadOnly(state),
      controlled: options.value !== undefined,
      hasValueChangeHandler: Boolean(options.hasValueChangeHandler),
      request(value, details) {
        const { reason, event } = details
        changed = { value, reason, event }
        context.change('value', value, { reason, shared: details })
        context.set('version', state.version + 1)
        if (state.value !== value) return
        syncBrand()
        syncValidity()
      },
      onInvalid: (attempted, details) => options.onValueInvalid?.(attempted, details),
      setFocused: (focused) => context.set('focused', focused),
    }),
    {
      controlledWarning: PAYMENT_CARD_CONTROLLED_WARNING,
      noInputWarning: '',
      view() {
        const { value, text } = model()
        return { value, text, formValue: value }
      },
      edit: (base, inputType, data) => resultOf(kind.edit({ ...base, inputType, data }, state)),
      fallback({ value, previousText, text, caret, inputType, typed, registration }) {
        if (registration) {
          return { ...endOf(kind.fit(text)), reason: REASONS.inputChange }
        }
        const edit = kind.edit(
          {
            value,
            text: previousText,
            ...getPaymentCardInputEdit({ previousText, text, caret, inputType, typed }),
          },
          state,
        )
        const shorter = edit.value.length < value.length
        return { ...resultOf(edit), reason: shorter ? REASONS.inputClear : REASONS.inputChange }
      },
      focusText: () => null,
      blurText: () => null,
      historyKey: (snapshot) => snapshot.value,
      fromHistory: ({ value, selectionStart, selectionEnd }) => ({
        ...endOf(value),
        selectionStart,
        selectionEnd,
      }),
      outside: ({ value }) => detailsOf(REASONS.none, undefined, value),
      reset(event) {
        const value = kind.fit(options.defaultValue ?? '')
        return value === model().value
          ? null
          : { value, details: detailsOf(REASONS.formReset, event, value) }
      },
      changeDetails: (reason, event, { value }) => detailsOf(reason, event, value),
      invalidDetails: (reason, event) =>
        createGenericEventDetails(reason, event) as PaymentCardInputEventDetails,
      applied(result, before, reason, event, edited) {
        if (!edited && reason !== REASONS.inputPaste) return
        const { value } = result
        const next = kind.model(value, state)
        const wasComplete = kind.model(before.value, state).complete
        const completes = resolveMaskedInputComplete({
          complete: next.complete,
          wasComplete,
          reason,
        })
        const advances =
          rootOptionsOf(state)?.autoAdvance &&
          isTyped(event) &&
          value.length === before.value.length + 1 &&
          result.selectionEnd === result.text.length &&
          next.complete &&
          next.full &&
          kind.error(value, state, options) === null
        const finish = () => {
          if (completes) {
            options.onValueComplete?.(
              value,
              createGenericEventDetails(reason, event) as PaymentCardInputEventDetails,
            )
          }
          const { element } = controller
          if (advances && element && controller.isFocused()) rootApi()?.move(element, 1)
        }
        if (state.value === value) finish()
        else unconfirmed = { value, finish }
      },
    },
  )

  const resultOf = ({
    rejected,
    attempted,
    ...edit
  }: PaymentCardEdit): FormattedInputResult<string, null> => ({
    ...edit,
    invalid: rejected ? attempted : null,
    context: null,
  })
  const endOf = (value: string): FormattedInputResult<string, null> => {
    const { text } = kind.model(value, state)
    return {
      value,
      text,
      selectionStart: text.length,
      selectionEnd: text.length,
      invalid: null,
      context: null,
    }
  }
  const detailsOf = (
    reason: PaymentCardChangeEventReason,
    event: Event | undefined,
    value: string,
  ): InputDetails =>
    createChangeEventDetails(reason, event, undefined, {
      ...kind.extra?.(value, state),
      complete: kind.model(value, state).complete,
      error: kind.error(value, state, options),
    })

  const flush = () => {
    if (!controller.element) return
    controller.flush()
    syncBrand()
    judge()
    const edit = unconfirmed
    unconfirmed = undefined
    if (edit?.value === state.value) edit.finish()
  }

  context.onCommit(flush)
  context.own(enter.clear)

  return {
    model,
    attach(input, part) {
      const leave = rootApi()?.attachInput(input)
      syncBrand(true)
      controller.registerInput(input)
      controller.connect()
      flush()
      const stop = part.watchProps?.(flush)
      return () => {
        stop?.()
        leave?.()
        unconfirmed = undefined
        controller.dispose()
        controller.registerInput(null)
        if (kind.brand) rootApi()?.setBrand(null)
      }
    },
    attachHidden(input) {
      hidden = input
      message = ''
      judged = undefined
      controller.registerHidden(input)
      judge()
      const page = ownerDocument(input)
      const view = ownerWindow(input)
      page.addEventListener('visibilitychange', judge)
      view.addEventListener('focus', judge)
      return () => {
        page.removeEventListener('visibilitychange', judge)
        view.removeEventListener('focus', judge)
        if (hidden === input) {
          hidden = null
          watchForm(null)
        }
        controller.registerHidden(null)
      }
    },
    keydown(event, input) {
      if (
        event.key === 'Backspace' &&
        rootOptionsOf(state)?.autoAdvance &&
        input.value === '' &&
        !event.defaultPrevented &&
        !event.repeat &&
        !isComposingKeyEvent(event) &&
        !(event.altKey || event.ctrlKey || event.metaKey || event.shiftKey)
      ) {
        if (rootApi()?.move(input, -1)) event.preventDefault()
        return
      }
      const field = fieldApi().fieldScope() as FieldLike | undefined
      const form = fieldApi().fieldForm() as never
      commitOnEnter(
        enter,
        event,
        field && form ? ({ field, form } as never) : undefined,
        () => model().value,
      )
    },
  }
}

const inputUses = (kind: InputKind) =>
  [
    fieldControl({
      input: 'input',
      ariaLabelWins: false,
      value: (state: PaymentCardInputView) => modelOf(kind, state).value,
      disabled: inputDisabled,
      filled: (value) => value !== '',
    }),
    hiddenInput({
      type: 'text',
      name: (state: PaymentCardInputView, options: InputOptions) =>
        state.field.name ?? options.name,
      value: (state: PaymentCardInputView) => modelOf(kind, state).value,
    }),
  ] as const

const inputState = (options: object) => ({
  root: {
    ...linked<typeof paymentCardPrimitive>(),
    initial: (options as InputOptions).root,
  } as unknown as ReturnType<typeof linked<typeof paymentCardPrimitive>>,
  focused: false,
  version: 0,
})

const inputAttrs = (kind: InputKind) => ({
  type: 'text',
  inputmode: 'numeric',
  autocapitalize: 'off',
  autocorrect: 'off',
  spellcheck: 'false',
  'aria-required': (_: unknown, options: InputOptions) => (options.required ? 'true' : undefined),
  disabled: (state: PaymentCardInputView) => on(inputDisabled(state)),
  readonly: (state: PaymentCardInputView) => on(inputReadOnly(state)),
  'data-brand': (state: PaymentCardInputView) =>
    (state.root?.state as PaymentCardView | undefined)?.brand ?? undefined,
  'data-disabled': (state: PaymentCardInputView) => on(inputDisabled(state)),
  'data-readonly': (state: PaymentCardInputView) => on(inputReadOnly(state)),
  'data-complete': (state: PaymentCardInputView) => on(modelOf(kind, state).complete),
  'data-filled': (state: PaymentCardInputView) => on(modelOf(kind, state).value !== ''),
  'data-focused': (state: PaymentCardInputView) => on(state.focused),
})

const inputSlots = (kind: InputKind) => ({
  root: {
    on: {
      keydown: (event: KeyboardEvent, part: PartContext) =>
        (part.api as PaymentCardInputApi).keydown(event, part.el as HTMLInputElement),
    },
    bind: (el: Element, part: PartContext) =>
      (part.api as PaymentCardInputApi).attach(el as HTMLInputElement, part),
    state: (state: PaymentCardInputView, options: InputOptions) => {
      const { value, complete } = modelOf(kind, state)
      // Read so an edit the app did not take, and a change that only the error depends on, renders again.
      void state.version
      void rootOptionsOf(state)?.labels
      void options.maxYears
      return {
        brand: (state.root?.state as PaymentCardView | undefined)?.brand ?? null,
        complete,
        filled: value !== '',
        focused: state.focused,
        disabled: inputDisabled(state),
        readOnly: inputReadOnly(state),
        required: options.required,
      }
    },
  },
  input: {
    attrs: {
      id: (state: PaymentCardInputView, options: InputOptions) =>
        state.field.controlId && (state.field.name ?? options.name) == null
          ? `${state.field.controlId}-hidden-input`
          : undefined,
      form: (_: unknown, options: InputOptions) => options.form,
      required: (_: unknown, options: InputOptions) => on(options.required),
      pattern: (state: PaymentCardInputView) => modelOf(kind, state).pattern,
      disabled: (state: PaymentCardInputView) => on(inputDisabled(state)),
      readonly: (state: PaymentCardInputView) => on(inputReadOnly(state)),
    },
    bind: (el: Element, part: PartContext) =>
      (part.api as PaymentCardInputApi).attachHidden(el as HTMLInputElement),
  },
})

const paymentCardNumberOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.string({
    controlled: true,
    default: '',
    reasons: REASON_LIST,
    details: /* @__PURE__ */ opt.details<PaymentCardNumberChangeEventExtra>(),
    doc: 'The digits of the card number.',
  }),
  autoComplete: /* @__PURE__ */ opt.string({
    default: 'cc-number',
    doc: 'The autofill token.',
  }),
  ...inputOptions,
})

/**
 * PaymentCard.Number as a primitive: the visible `<input>` (`root`), the control of its Field,
 * grouped as its brand prints it, and the hidden input the form submits and the Field validates
 * (`input`), which a renderer renders after it.
 */
export const paymentCardNumberPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'payment-card-number',
  options: paymentCardNumberOptions,
  uses: /* @__PURE__ */ inputUses(numberKind),
  state: inputState,
  api: (context) => createInputApi(numberKind, context),
  slots: (slot) => {
    const { root, input } = inputSlots(numberKind)
    return {
      root: slot({
        ...root,
        attrs: { ...inputAttrs(numberKind), autocomplete: (_, options) => options.autoComplete },
      }),
      input: slot(input),
    }
  },
})

const paymentCardExpiryOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.string({
    controlled: true,
    default: '',
    reasons: REASON_LIST,
    details: /* @__PURE__ */ opt.details<PaymentCardExpiryChangeEventExtra>(),
    doc: 'The digits of the expiry date, `MMYY`.',
  }),
  maxYears: /* @__PURE__ */ opt.number({
    default: PAYMENT_CARD_DEFAULTS.maxYears,
    doc: 'The most years from this one a card may expire in.',
  }),
  autoComplete: /* @__PURE__ */ opt.string({
    default: 'cc-exp',
    doc: 'The autofill token.',
  }),
  placeholder: /* @__PURE__ */ opt.string({
    default: PAYMENT_CARD_DEFAULTS.expiryPlaceholder,
    doc: 'The format, which browsers also read to choose the one they fill in.',
  }),
  ...inputOptions,
})

/** PaymentCard.Expiry as a primitive: as the Number, with the month and year in one box. */
export const paymentCardExpiryPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'payment-card-expiry',
  options: paymentCardExpiryOptions,
  uses: /* @__PURE__ */ inputUses(expiryKind),
  state: inputState,
  api: (context) => createInputApi(expiryKind, context),
  slots: (slot) => {
    const { root, input } = inputSlots(expiryKind)
    return {
      root: slot({
        ...root,
        attrs: {
          ...inputAttrs(expiryKind),
          autocomplete: (_, options) => options.autoComplete,
          placeholder: (_, options) => options.placeholder,
        },
      }),
      input: slot(input),
    }
  },
})

const paymentCardCvcOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.string({
    controlled: true,
    default: '',
    reasons: REASON_LIST,
    details: /* @__PURE__ */ opt.details<PaymentCardCvcChangeEventExtra>(),
    doc: 'The digits of the security code.',
  }),
  type: /* @__PURE__ */ opt.enum(['text', 'password'] as const, {
    default: 'text',
    doc: "The input's type: `password` hides the code as it is typed.",
  }),
  autoComplete: /* @__PURE__ */ opt.string({
    default: 'cc-csc',
    doc: 'The autofill token.',
  }),
  ...inputOptions,
})

/** PaymentCard.Cvc as a primitive: as the Number, as long as the code of the number's brand. */
export const paymentCardCvcPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'payment-card-cvc',
  options: paymentCardCvcOptions,
  uses: /* @__PURE__ */ inputUses(cvcKind),
  state: inputState,
  api: (context) => createInputApi(cvcKind, context),
  slots: (slot) => {
    const { root, input } = inputSlots(cvcKind)
    return {
      root: slot({
        ...root,
        attrs: {
          ...inputAttrs(cvcKind),
          type: (_, options) => options.type,
          autocomplete: (_, options) => options.autoComplete,
        },
      }),
      input: slot(input),
    }
  },
})

/** The element each part renders as. */
export const paymentCardTags = { root: 'div', brand: 'span' } as const
export const paymentCardNumberTags = { root: 'input' } as const
export const paymentCardExpiryTags = { root: 'input' } as const
export const paymentCardCvcTags = { root: 'input' } as const

const ROOT_ATTRIBUTES = {
  'data-brand': "The id of the number's brand. Absent while it is not certain.",
  'data-disabled': 'Present when the card is disabled.',
  'data-readonly': 'Present when the card is read-only.',
}
const inputAttributes = (complete: string) => ({
  'data-brand': "The id of the number's brand. Absent while it is not certain.",
  'data-complete': complete,
  'data-disabled': 'Present when the input is disabled.',
  'data-readonly': 'Present when the input is read-only.',
  'data-valid': 'Present when the input is in a valid state (when wrapped in Field.Root).',
  'data-invalid': 'Present when the input is in an invalid state (when wrapped in Field.Root).',
  'data-touched': 'Present when the input has been touched (when wrapped in Field.Root).',
  'data-dirty': "Present when the input's value has changed (when wrapped in Field.Root).",
  'data-filled': 'Present when the input has a value.',
  'data-focused': 'Present when the input is focused.',
})
const INPUT_PROPS = {
  inputRef: { type: 'React.Ref<HTMLInputElement>', default: null },
  onValueComplete: { type: '((value: string, details: PaymentCardInputEventDetails) => void)' },
  onValueInvalid: { type: '((value: string, details: PaymentCardInputEventDetails) => void)' },
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const paymentCardDocs = {
  component: 'PaymentCard',
  source: 'packages/ui-dom/src/payment-card.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'PaymentCardRoot',
      description:
        'Holds the brands and the one the number is recognized as, for the inputs inside it.\nRenders a `<div>` element.',
      options: true,
      props: {
        brands: { type: 'readonly PaymentCardBrandInfo[]', default: null },
        acceptedBrands: { type: 'readonly string[]' },
        labels: { type: 'Partial<PaymentCardLabels>' },
        onBrandChange: {
          type: '((brand: string | null, details: PaymentCardBrandChangeEventDetails) => void)',
        },
      },
      attributes: ROOT_ATTRIBUTES,
    },
    Number: {
      slot: 'root',
      primitive: paymentCardNumberPrimitive,
      export: 'PaymentCardNumber',
      description:
        'The card number, grouped as its brand prints it.\nRenders an `<input>` element and a hidden `<input>` beside.',
      options: true,
      props: INPUT_PROPS,
      attributes: /* @__PURE__ */ inputAttributes(
        'Present when the length is one of the brand and the check digit is right.',
      ),
    },
    Expiry: {
      slot: 'root',
      primitive: paymentCardExpiryPrimitive,
      export: 'PaymentCardExpiry',
      description:
        'The month and year the card expires in. A year of four digits, pasted or filled in, is\nshortened.\nRenders an `<input>` element and a hidden `<input>` beside.',
      options: true,
      props: INPUT_PROPS,
      attributes: /* @__PURE__ */ inputAttributes('Present when the value has its four digits.'),
    },
    Cvc: {
      slot: 'root',
      primitive: paymentCardCvcPrimitive,
      export: 'PaymentCardCvc',
      description:
        "The security code, as long as the one of the number's brand.\nRenders an `<input>` element and a hidden `<input>` beside.",
      options: true,
      props: INPUT_PROPS,
      attributes: /* @__PURE__ */ inputAttributes(
        'Present when the code has the length of the brand.',
      ),
    },
    Brand: {
      slot: 'brand',
      export: 'PaymentCardBrand',
      description:
        "The name of the number's brand, empty while it is not certain. Put it in the Number's\nField.Description, and show a logo with `render`.\nRenders a `<span>` element.",
      attributes: ROOT_ATTRIBUTES,
    },
  },
}

const fieldNode = (part: string, label: string, name: string, description: readonly unknown[]) => ({
  part: 'Field.Root',
  when: 'field',
  props: { name },
  children: [
    { part: 'Field.Label', children: [label] },
    {
      part,
      keep: true,
      bind: {
        defaultValue: name,
        'aria-label': { when: '!field', value: label },
      },
    },
    { part: 'Field.Description', children: description },
  ],
})

export const paymentCardTree = {
  component: 'PaymentCard',
  root: {
    part: 'Root',
    options: true,
    children: [
      /* @__PURE__ */ fieldNode('Number', 'Card number', 'number', [{ part: 'Brand' }]),
      /* @__PURE__ */ fieldNode('Expiry', 'Expiry date (MM/YY)', 'expiry', [
        'As printed on the card',
      ]),
      /* @__PURE__ */ fieldNode('Cvc', 'Security code', 'cvc', ['The last digits on the back']),
    ],
  },
} as PartTree

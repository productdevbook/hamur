import {
  MASKED_INPUT_INSERT_TYPES,
  PHONE_INPUT_CONTROLLED_WARNING,
  PHONE_INPUT_NO_INPUT_WARNING,
  PHONE_INPUT_NO_METADATA_WARNING,
  PHONE_INPUT_TRIGGER_LABEL_WARNING,
  REASONS,
  createPhoneInputChangeDetails,
  createPhoneInputCountryChangeDetails,
  createPhoneInputInvalidDetails,
  formatPhoneInputText,
  getMaskedInputEdit,
  getMaskedInputFallback,
  getPhoneInputCallingCode,
  getPhoneInputCountries,
  getPhoneInputCountryName,
  getPhoneInputEntryValue,
  getPhoneInputFlag,
  getPhoneInputMask,
  getPhoneInputNumberDetails,
  getPhoneInputPattern,
  getPhoneInputValueEntry,
  mapMaskedInputCaret,
  matchPhoneInputCountry,
  normalizePhoneInputEntry,
  parsePhoneInputEntry,
  readPhoneInputEntry,
  settleMaskedInputMask,
  toAsciiDigits,
} from '@hamur/ui-core'
import type {
  MaskedInputHistorySnapshot,
  MaskedInputParsedMask,
  PhoneInputChangeEventDetails,
  PhoneInputChangeEventReason,
  PhoneInputCountryChangeEventDetails,
  PhoneInputCountryChangeEventReason,
  PhoneInputCountryNameGetter,
  PhoneInputEntry,
  PhoneInputFormat,
  PhoneInputInvalidEventDetails,
  PhoneInputMetadata,
  PhoneInputNumberDetails,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInputStyle,
  opt,
  ref,
} from '@hamur/ui-core/primitive/index'
import type { AnyInstance, FieldState, PartTree } from '@hamur/ui-core/primitive/index'
import { warn } from '@hamur/ui-utils/warn'
import {
  comboboxApi,
  comboboxSharedOptions,
  comboboxSlots,
  comboboxState,
  comboboxTags,
  comboboxUses,
} from './combobox-primitive'
import type { ComboboxKind, ComboboxView } from './combobox-primitive'
import { FormattedInputController } from './formatted-input'
import type {
  FormattedInputFallbackOptions,
  FormattedInputFallbackResult,
  FormattedInputResult,
  FormattedInputSnapshot,
} from './formatted-input'
import { Timeout, commitOnEnter, hiddenInputHandlers, sameParams } from './formatted-input-parts'
import type { PopupKernel } from './popups/popupRuntime'

type Flags = Record<string, any>

export interface PhoneInputControllerParams {
  /** The E.164 value. */
  value: string
  /** The country the state holds, `null` without one. */
  country: string | null
  metadata: PhoneInputMetadata
  format: PhoneInputFormat
  defaultValue: string
  defaultCountry: string | null
  normalizeValue: ((text: string) => string) | undefined
  loadMetadata: PhoneInputMetadataLoader | undefined
  disabled: boolean
  readOnly: boolean
  controlled: boolean
  countryControlled: boolean
  hasValueChangeHandler: boolean
  requestValue(value: string, details: PhoneInputChangeEventDetails): void
  requestCountry(country: string | null, details: PhoneInputCountryChangeEventDetails): void
  /** Writes the country of the first value without an event, while the country is uncontrolled. */
  seedCountry(country: string): void
  onInvalid(attempted: string, details: PhoneInputInvalidEventDetails): void
  setFocused(focused: boolean): void
  loaded(metadata: PhoneInputMetadata): void
}

export type PhoneInputMetadataLoader = (
  callingCode: string,
) => PhoneInputMetadata | undefined | Promise<PhoneInputMetadata | undefined>

export interface PhoneInputModel {
  /** The E.164 value, `''` when empty. */
  value: string
  /** The country the parts show: the state's, else the value's region. */
  country: string | null
  entry: PhoneInputEntry
  text: string
  formValue: string
  pattern: string
  details: PhoneInputNumberDetails
  mask: MaskedInputParsedMask
}

interface Context {
  country: string | null
  mask: MaskedInputParsedMask
}

const keyOf = (entry: PhoneInputEntry) => (entry.international ? '+' : '') + entry.digits
const entryOf = (key: string): PhoneInputEntry =>
  key.startsWith('+')
    ? { international: true, digits: key.slice(1) }
    : { international: false, digits: key }

const NATIONAL_EMPTY: PhoneInputEntry = { international: false, digits: '' }
const ACCEPTED = /^[\d\s+().\-/]*$/

/**
 * The Phone Input's model on `FormattedInputController` (Masked Input's engine): the engine's
 * value is the entry (`+` and digits, or national digits), the Root's is its E.164 value.
 */
export class PhoneInputController {
  private entry: PhoneInputEntry | null = null
  private country: string | null | undefined = undefined
  /** A request's targets and the values it left: a read between its two changes keeps the entry. */
  private inflight: {
    value: string
    country: string | null
    from: { value: string; country: string | null }
  } | null = null
  private outsideCountry: { country: string | null } | null = null
  private reportedValue: string | null = null
  private contexts = new Map<string, Context>()
  private requested = new Set<string>()
  private warnedMetadata = false
  private flushed = false
  private cache: {
    params: PhoneInputControllerParams
    version: number
    model: PhoneInputModel
  } | null = null
  private readonly engine: FormattedInputController<
    string,
    Context,
    PhoneInputChangeEventDetails,
    PhoneInputInvalidEventDetails
  >

  constructor(private readonly getParams: () => PhoneInputControllerParams) {
    this.engine = new FormattedInputController(
      () => {
        const params = this.getParams()
        return {
          value: keyOf(this.model().entry),
          disabled: params.disabled,
          readOnly: params.readOnly,
          controlled: params.controlled,
          hasValueChangeHandler: params.hasValueChangeHandler,
          request: (key, details) => this.request(key, details),
          onInvalid: params.onInvalid,
          setFocused: params.setFocused,
        }
      },
      {
        controlledWarning: PHONE_INPUT_CONTROLLED_WARNING,
        noInputWarning: PHONE_INPUT_NO_INPUT_WARNING,
        view: () => {
          const model = this.model()
          return { value: keyOf(model.entry), text: model.text, formValue: model.formValue }
        },
        edit: (base, inputType, data) => this.edit(base, inputType, data),
        fallback: (options) => this.fallback(options),
        focusText: () => null,
        blurText: () => null,
        historyKey: (snapshot) => `${snapshot.value}\u0000${this.model().country ?? ''}`,
        fromHistory: (snapshot) => this.fromHistory(snapshot),
        outside: () =>
          this.details(REASONS.none, undefined, this.model().entry, this.model().country),
        reset: (event) => this.reset(event),
        changeDetails: (reason, event, result) =>
          this.details(reason, event, entryOf(result.value), result.context.country),
        invalidDetails: (reason, event) => createPhoneInputInvalidDetails(reason, event),
      },
    )
  }

  connect() {
    this.engine.connect()
    if (process.env.NODE_ENV !== 'production' && !this.warnedMetadata) {
      const { metadata } = this.getParams()
      if (!metadata || Object.keys(metadata).length === 0) {
        this.warnedMetadata = true
        warn(PHONE_INPUT_NO_METADATA_WARNING)
      }
    }
  }

  registerInput = (element: HTMLInputElement | null) => this.engine.registerInput(element)

  registerHidden = (element: HTMLInputElement | null) => this.engine.registerHidden(element)

  dispose() {
    this.engine.dispose()
  }

  flush() {
    const params = this.getParams()
    if (this.inflight) {
      this.inflight = null
      this.cache = null
    }
    const model = this.model()
    const outside = this.outsideCountry
    this.outsideCountry = null
    if (outside && outside.country !== params.country) {
      params.requestCountry(
        outside.country,
        createPhoneInputCountryChangeDetails(REASONS.none, undefined),
      )
    } else if (params.country === null && model.country !== null && model.value !== '') {
      if (!this.flushed && !params.countryControlled) {
        params.seedCountry(model.country)
      } else {
        params.requestCountry(
          model.country,
          createPhoneInputCountryChangeDetails(REASONS.none, undefined),
        )
      }
    }
    this.flushed = true
    if (model.value !== params.value && this.reportedValue !== params.value) {
      this.reportedValue = params.value
      params.requestValue(
        model.value,
        this.details(REASONS.none, undefined, model.entry, model.country),
      )
    } else if (model.value === params.value) {
      this.reportedValue = null
    }
    this.load(model)
    this.engine.flush()
  }

  /** Asks `loadMetadata` once for a calling code whose group the data lacks. */
  private load(model: PhoneInputModel) {
    const { loadMetadata, metadata } = this.getParams()
    const code = model.details.callingCode
    if (!loadMetadata || !code || this.requested.has(code)) {
      return
    }
    const region = model.country ? metadata[model.country] : undefined
    if (region?.lengths && region.lengths.length > 0) {
      return
    }
    this.requested.add(code)
    void Promise.resolve(loadMetadata(code)).then((group) => {
      if (group) {
        this.getParams().loaded(group)
      }
    })
  }

  model(): PhoneInputModel {
    const params = this.getParams()
    const version = this.engine.version
    if (this.cache && this.cache.params === params && this.cache.version === version) {
      return this.cache.model
    }
    const { metadata, format } = params
    const { entry, country } = this.read(params)
    const { mask } = getPhoneInputMask(entry, country, metadata, format)
    const text =
      entry.digits === '' && !entry.international ? '' : formatPhoneInputText(entry, mask)
    const value = getPhoneInputEntryValue(entry, country, metadata)
    const details = getPhoneInputNumberDetails(entry, country, metadata, text)
    const number = readPhoneInputEntry(entry, country, metadata)
    const data = number.region
      ? metadata[number.region]
      : number.callingCode
        ? (metadata[`+${number.callingCode}`] ?? null)
        : null
    const model: PhoneInputModel = {
      value,
      country,
      entry,
      text,
      formValue: value,
      pattern: getPhoneInputPattern(number.callingCode, data),
      details,
      mask,
    }
    this.cache = { params, version, model }
    return model
  }

  /** The entry and country the params give: the last edit's while its value holds. */
  private read(params: PhoneInputControllerParams) {
    const { metadata } = params
    const current = this.entry
    const inflight = this.inflight
    if (current && inflight) {
      const value = params.value === inflight.value || params.value === inflight.from.value
      const country =
        params.country === inflight.country || params.country === inflight.from.country
      const reached = params.value === inflight.value && params.country === inflight.country
      if (value && country && !reached) {
        return { entry: current, country: inflight.country }
      }
    }
    this.inflight = null
    let country = params.country
    const previous = this.country
    this.country = country
    if (current && getPhoneInputEntryValue(current, country, metadata) === params.value) {
      if (previous !== undefined && country !== previous && current.international) {
        const number = readPhoneInputEntry(current, country, metadata)
        if (number.region !== null && number.region === country) {
          this.entry = { international: false, digits: number.nationalNumber }
        }
      }
      return { entry: this.entry!, country }
    }
    const read = getPhoneInputValueEntry(params.value, country, metadata)
    let entry = read.entry
    if (country === null && read.country !== null) {
      country = read.country
    } else if (read.country !== country) {
      entry = { international: true, digits: toAsciiDigits(params.value).replace(/\D/g, '') }
      this.outsideCountry = { country: read.country }
    }
    if (this.entry !== null || params.value !== '') {
      this.entry = entry
    }
    return { entry, country }
  }

  private details(
    reason: PhoneInputChangeEventReason,
    event: Event | undefined,
    entry: PhoneInputEntry,
    country: string | null,
  ) {
    const { metadata, format } = this.getParams()
    const { mask } = getPhoneInputMask(entry, country, metadata, format)
    const text =
      entry.digits === '' && !entry.international ? '' : formatPhoneInputText(entry, mask)
    return createPhoneInputChangeDetails(
      reason,
      event,
      getPhoneInputNumberDetails(entry, country, metadata, text),
    )
  }

  private request(key: string, details: PhoneInputChangeEventDetails) {
    const params = this.getParams()
    const context = this.contexts.get(key)
    this.contexts.clear()
    const entry = entryOf(key)
    const before = { entry: this.entry, country: this.country }
    const model = this.model()
    let country = context ? context.country : model.country
    const follows = details.reason === REASONS.inputChange || details.reason === REASONS.inputPaste
    if (follows && entry.international) {
      const code = getPhoneInputCallingCode(entry.digits, params.metadata)
      if (code) {
        country = details.country
      } else {
        country = model.country
      }
    }
    if (!follows && details.reason !== REASONS.formReset) {
      country = model.country
    }
    const value = getPhoneInputEntryValue(entry, country, params.metadata)
    this.entry = entry
    this.country = country
    this.inflight = { value, country, from: { value: params.value, country: params.country } }
    if (country !== model.country) {
      const countryDetails = createPhoneInputCountryChangeDetails(
        details.reason as PhoneInputCountryChangeEventReason,
        details.event,
      )
      params.requestCountry(country, countryDetails)
      if (countryDetails.isCanceled) {
        this.inflight.country = params.country
      }
    }
    params.requestValue(value, details)
    if (details.isCanceled) {
      this.entry = before.entry
      this.country = before.country
      this.inflight = null
    }
  }

  /** Picks a region: the national digits stay and take its calling code. */
  pick(country: string | null, event: Event | undefined) {
    const params = this.getParams()
    const model = this.model()
    if (country === model.country) {
      return
    }
    const number = readPhoneInputEntry(model.entry, model.country, params.metadata)
    const entry: PhoneInputEntry =
      model.entry.digits === ''
        ? NATIONAL_EMPTY
        : {
            international: false,
            digits: model.entry.international ? number.nationalNumber : model.entry.digits,
          }
    const target = country && params.metadata[country] ? country : null
    const next =
      target === null && entry.digits !== ''
        ? { international: true, digits: number.nationalNumber }
        : entry
    const value = getPhoneInputEntryValue(next, target, params.metadata)
    this.entry = next
    this.country = target
    this.inflight = {
      value,
      country: target,
      from: { value: params.value, country: params.country },
    }
    params.requestCountry(target, createPhoneInputCountryChangeDetails(REASONS.itemPress, event))
    if (value !== model.value) {
      params.requestValue(value, this.details(REASONS.itemPress, event, next, target))
    }
  }

  private result(
    entry: PhoneInputEntry,
    country: string | null,
    caret: number | null,
    invalid: string | null,
  ): FormattedInputResult<string, Context> {
    const { metadata, format } = this.getParams()
    const { mask } = getPhoneInputMask(entry, country, metadata, format)
    const text =
      entry.digits === '' && !entry.international ? '' : formatPhoneInputText(entry, mask)
    const offset =
      caret === null || (entry.international && entry.digits === '')
        ? text.length
        : mapMaskedInputCaret(caret, entry.digits, mask.parts, false)
    const key = keyOf(entry)
    const context = { country, mask }
    this.contexts.set(key, context)
    return { value: key, text, selectionStart: offset, selectionEnd: offset, invalid, context }
  }

  private unchanged(
    base: FormattedInputSnapshot<string>,
    invalid: string | null,
  ): FormattedInputResult<string, Context> {
    const model = this.model()
    return {
      value: base.value,
      text: base.text,
      selectionStart: base.selectionStart,
      selectionEnd: base.selectionEnd,
      invalid,
      context: { country: model.country, mask: model.mask },
    }
  }

  /** A whole number (a paste, a drop, autofill, text with `+`), read as one number. */
  private whole(
    text: string,
    keepInternational: boolean,
    base: FormattedInputSnapshot<string> | null,
  ): FormattedInputResult<string, Context> | null {
    const params = this.getParams()
    const normalized = params.normalizeValue ? params.normalizeValue(text) : text
    if (!ACCEPTED.test(toAsciiDigits(normalized))) {
      return null
    }
    const model = this.model()
    const read = parsePhoneInputEntry(normalized, params.metadata, {
      country: model.country,
      keepInternational,
    })
    const entry = normalizePhoneInputEntry(read.entry, read.country, params.metadata)
    const { mask } = getPhoneInputMask(entry, read.country, params.metadata, params.format)
    if (entry.digits.length > mask.slotCount) {
      return null
    }
    void base
    return this.result(entry, read.country, entry.digits.length, null)
  }

  private edit(
    base: FormattedInputSnapshot<string>,
    inputType: string,
    data: string | null,
  ): FormattedInputResult<string, Context> {
    const params = this.getParams()
    const model = this.model()
    const { metadata, format } = params
    const country = model.country
    const entry = entryOf(base.value)
    const insert = MASKED_INPUT_INSERT_TYPES.has(inputType)
    if (insert && data !== null) {
      const ascii = toAsciiDigits(params.normalizeValue ? params.normalizeValue(data) : data)
      const before = base.text.slice(0, base.selectionStart)
      const after = base.text.slice(base.selectionEnd)
      const atStart = !/\d/.test(toAsciiDigits(before))
      const paste = inputType === 'insertFromPaste' || inputType === 'insertFromDrop'
      const plus = /^[^\d]*\+/.test(ascii)
      if ((plus && atStart) || (paste && atStart && !/\d/.test(toAsciiDigits(after)))) {
        const combined = plus ? `${ascii}${after.replace(/\D/g, '')}` : ascii
        return (
          this.whole(combined, plus && (!paste || format === 'international'), base) ??
          this.unchanged(base, data)
        )
      }
    }
    if (!insert && entry.international && entry.digits === '') {
      return this.result(NATIONAL_EMPTY, country, 0, null)
    }
    const mode = entry.international
    const resolve = (raw: string) =>
      getPhoneInputMask({ international: mode, digits: raw }, country, metadata, format).mask
    const first = resolve(entry.digits)
    const settled = settleMaskedInputMask(resolve, entry.digits, (mask) => {
      let { text, selectionStart, selectionEnd } = base
      if (mask.key !== first.key) {
        const toRaw = (offset: number) =>
          mapMaskedInputCaret(offset, entry.digits, first.parts, true)
        const fromRaw = (offset: number) =>
          mapMaskedInputCaret(offset, entry.digits, mask.parts, false)
        text = formatPhoneInputText(entry, mask)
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
          parts: mask.parts,
          normalizeValue: params.normalizeValue,
        }) ?? {
          value: entry.digits,
          text: base.text,
          selectionStart: base.selectionStart,
          selectionEnd: base.selectionEnd,
          rejected: false,
          attempted: base.text,
        }
      )
    })
    const edit = settled.result
    const invalid = edit.rejected && insert ? edit.attempted : null
    if (edit.value === entry.digits) {
      return {
        ...this.unchanged(base, invalid),
        text: edit.text,
        selectionStart: edit.selectionStart,
        selectionEnd: edit.selectionEnd,
      }
    }
    if (edit.value === '') {
      return this.result(
        mode && !insert ? NATIONAL_EMPTY : { international: mode, digits: '' },
        country,
        0,
        invalid,
      )
    }
    const caret = mapMaskedInputCaret(edit.selectionStart, edit.value, settled.mask.parts, true)
    const next = normalizePhoneInputEntry(
      { international: mode, digits: edit.value },
      country,
      metadata,
    )
    const removed = edit.value.length - next.digits.length
    return this.result(next, country, Math.max(0, caret - Math.max(0, removed)), invalid)
  }

  private fallback(
    options: FormattedInputFallbackOptions<string>,
  ): FormattedInputFallbackResult<string, Context> {
    const params = this.getParams()
    const model = this.model()
    const entry = entryOf(options.value)
    const shorter = (next: string) => entryOf(next).digits.length < entry.digits.length
    const typedPlus = /^[^\d]*\+/.test(toAsciiDigits(options.text))
    if (!options.typed || typedPlus) {
      const whole =
        options.text.trim() === ''
          ? this.result(NATIONAL_EMPTY, model.country, 0, null)
          : this.whole(
              options.text,
              typedPlus && (options.typed || params.format === 'international'),
              null,
            )
      if (whole) {
        return { ...whole, reason: shorter(whole.value) ? REASONS.inputClear : REASONS.inputChange }
      }
      return {
        ...this.unchanged(
          {
            value: options.value,
            text: options.previousText,
            selectionStart: options.previousSelectionStart,
            selectionEnd: options.previousSelectionEnd,
          },
          options.text,
        ),
        reason: REASONS.inputChange,
      }
    }
    const { mask } = getPhoneInputMask(entry, model.country, params.metadata, params.format)
    const fallback = getMaskedInputFallback({
      previousText: options.previousText,
      text: options.text,
      typed: options.typed,
      parts: mask.parts,
      normalizeValue: params.normalizeValue,
    })
    const next =
      fallback.value === ''
        ? NATIONAL_EMPTY
        : normalizePhoneInputEntry(
            { international: entry.international, digits: fallback.value },
            model.country,
            params.metadata,
          )
    const caret = mapMaskedInputCaret(fallback.caret, fallback.value, mask.parts, true)
    const result = this.result(
      next,
      model.country,
      Math.max(0, caret - (fallback.value.length - next.digits.length)),
      fallback.rejected ? options.text : null,
    )
    const key = result.value
    return {
      ...result,
      invalid: shorter(key) ? null : result.invalid,
      reason: shorter(key) ? REASONS.inputClear : REASONS.inputChange,
    }
  }

  private fromHistory(snapshot: MaskedInputHistorySnapshot): FormattedInputResult<string, Context> {
    const [key, country] = snapshot.value.split('\u0000')
    const result = this.result(entryOf(key), country || null, null, null)
    return {
      ...result,
      selectionStart: snapshot.selectionStart,
      selectionEnd: snapshot.selectionEnd,
    }
  }

  private reset(event: Event) {
    const params = this.getParams()
    const model = this.model()
    const read = getPhoneInputValueEntry(
      params.defaultValue,
      params.defaultCountry,
      params.metadata,
    )
    const country = params.defaultCountry ?? read.country
    const value = getPhoneInputEntryValue(read.entry, country, params.metadata)
    if (value === model.value) {
      this.entry = read.entry
      if (country !== params.country) {
        this.country = country
        this.inflight = {
          value: params.value,
          country,
          from: { value: params.value, country: params.country },
        }
        params.requestCountry(
          country,
          createPhoneInputCountryChangeDetails(REASONS.formReset, event),
        )
      }
      return null
    }
    this.contexts.set(keyOf(read.entry), { country, mask: model.mask })
    return {
      value: keyOf(read.entry),
      details: this.details(REASONS.formReset, event, read.entry, country),
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------

const on = (flag: unknown) => (flag ? '' : undefined)

/** The Combobox options the Phone Input keeps internal: it offers regions, not items. */
const INTERNAL = [
  'open',
  'defaultOpen',
  'onOpenChange',
  'onOpenChangeComplete',
  'onItemHighlighted',
  'actionsRef',
  'items',
  'filteredItems',
  'filter',
  'limit',
  'highlightItemOnHover',
  'loopFocus',
  'inline',
  'modal',
  'grid',
  'virtualized',
  'autoComplete',
  'id',
  'isItemEqualToValue',
  'isItemDisabled',
  'name',
  'form',
  'disabled',
  'readOnly',
  'required',
] as const

const sharedOptions = /* @__PURE__ */ (() => {
  const options: Record<string, object> = { ...comboboxSharedOptions }
  for (const key of INTERNAL) options[key] = { ...options[key], internal: true }
  return options as typeof comboboxSharedOptions
})()

const phoneInputOptions = /* @__PURE__ */ defineOptions({
  ...sharedOptions,
  value: /* @__PURE__ */ opt.string({
    controlled: true,
    default: '',
    reasons: [
      REASONS.inputChange,
      REASONS.inputClear,
      REASONS.inputPaste,
      REASONS.itemPress,
      REASONS.formReset,
      REASONS.none,
    ],
    doc: 'The number in E.164 (`+905321234567`), or `""`.',
  }),
  country: /* @__PURE__ */ opt.value<string | null>({
    controlled: true,
    default: null,
    reasons: [
      REASONS.inputChange,
      REASONS.inputPaste,
      REASONS.itemPress,
      REASONS.formReset,
      REASONS.none,
    ],
    doc: 'The region of the number (`"TR"`), or `null`.',
  }),
  metadata: /* @__PURE__ */ opt.value<PhoneInputMetadata | undefined>({
    doc: 'The numbering data: regions by code, from `@hamur/phone-data` or a merge of its modules.',
  }),
  loadMetadata: /* @__PURE__ */ opt.callback<PhoneInputMetadataLoader>({
    doc: 'Returns the group of a calling code `metadata` lacks, or a promise of it.',
  }),
  countries: /* @__PURE__ */ opt.value<readonly string[] | undefined>({
    doc: 'The regions offered, in order. Defaults to every region of `metadata`, sorted by name.',
  }),
  format: /* @__PURE__ */ opt.enum(['international', 'national'] as const, {
    default: 'international',
    doc: 'How the Input shows a number typed without `+`.',
  }),
  getCountryName: /* @__PURE__ */ opt.callback<PhoneInputCountryNameGetter>({
    doc: "A region's name in `locale`. Defaults to `Intl.DisplayNames`.",
  }),
  normalizeValue: /* @__PURE__ */ opt.value<((text: string) => string) | undefined>({
    doc: 'Normalizes every incoming text before it is read.',
  }),
  onValueInvalid: /* @__PURE__ */ opt.callback<
    (value: string, details: PhoneInputInvalidEventDetails) => void
  >({ doc: 'Callback fired when typed, pasted or dropped text is rejected.' }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the number when a form is submitted.' }),
  countryName: /* @__PURE__ */ opt.string({
    doc: 'Identifies the region when a form is submitted, in a second hidden input.',
  }),
  form: /* @__PURE__ */ opt.string({
    doc: 'The `id` of the `form` element the hidden inputs belong to.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must enter a number before submitting a form.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the number or the country.',
  }),
  hasValueChangeHandler: /* @__PURE__ */ opt.boolean({ internal: true }),
})

type PhoneFlags = Flags & {
  readonly defaultValue?: string | undefined
  readonly defaultCountry?: string | null | undefined
}

type Handlers = Pick<
  PhoneInputControllerParams,
  'requestValue' | 'requestCountry' | 'seedCountry' | 'onInvalid' | 'setFocused' | 'loaded'
>

export interface PhoneRuntime {
  controller?: PhoneInputController
  params?: PhoneInputControllerParams & { version?: number }
  fresh?: () => PhoneInputControllerParams
  handlers?: Handlers
  bridge?: Handlers
  kernel?: PopupKernel
  instance?: AnyInstance
  metadata?: { given: unknown; loaded: unknown; merged: PhoneInputMetadata }
  regions?: { key: unknown[]; list: string[] }
  enter?: Timeout
}

/** The state as the attributes read it: the Combobox's, with the number's. */
export interface PhoneInputView extends ComboboxView {
  readonly country: string | null
  readonly query: string
  readonly focused: boolean
  readonly version: number
  readonly loaded: PhoneInputMetadata | undefined
  readonly phone: PhoneRuntime
  readonly field: FieldState
  readonly controlElement?: HTMLElement | undefined
}

const EMPTY_METADATA: PhoneInputMetadata = {}

const disabledOf = (state: PhoneInputView, options: Flags) =>
  Boolean(state.field?.disabled || options.disabled)

/** The data the parts read: `metadata` and the groups `loadMetadata` gave. */
function metadataOf(state: PhoneInputView, options: Flags): PhoneInputMetadata {
  const given = (options.metadata as PhoneInputMetadata | undefined) ?? EMPTY_METADATA
  const { loaded } = state
  if (!loaded) {
    return given
  }
  const memo = state.phone.metadata
  if (memo && memo.given === given && memo.loaded === loaded) {
    return memo.merged
  }
  const merged = { ...given, ...loaded }
  state.phone.metadata = { given, loaded, merged }
  return merged
}

const bridgeOf = (runtime: PhoneRuntime): Handlers =>
  (runtime.bridge ??= {
    requestValue: (value, details) => runtime.handlers?.requestValue(value, details),
    requestCountry: (country, details) => runtime.handlers?.requestCountry(country, details),
    seedCountry: (country) => runtime.handlers?.seedCountry(country),
    onInvalid: (value, details) => runtime.handlers?.onInvalid(value, details),
    setFocused: (focused) => runtime.handlers?.setFocused(focused),
    loaded: (metadata) => runtime.handlers?.loaded(metadata),
  })

const controllerOf = (runtime: PhoneRuntime) =>
  (runtime.controller ??= new PhoneInputController(() => runtime.fresh?.() ?? runtime.params!))

function phoneParams(state: PhoneInputView, options: PhoneFlags) {
  const { phone } = state
  return (phone.params = sameParams(phone.params, {
    value: String(state.value ?? ''),
    country: state.country ?? null,
    metadata: metadataOf(state, options),
    format: options.format === 'national' ? 'national' : 'international',
    defaultValue: options.defaultValue ?? '',
    defaultCountry: options.defaultCountry ?? null,
    normalizeValue: options.normalizeValue,
    loadMetadata: options.loadMetadata,
    disabled: disabledOf(state, options),
    readOnly: Boolean(options.readOnly),
    controlled: options.value !== undefined,
    countryControlled: options.country !== undefined,
    hasValueChangeHandler: Boolean(options.hasValueChangeHandler),
    version: state.version,
    ...bridgeOf(phone),
  }))
}

/** The model of `state` and `options`: what the parts render. */
export function phoneInputModel(state: PhoneInputView, options: PhoneFlags): PhoneInputModel {
  phoneParams(state, options)
  return controllerOf(state.phone).model()
}

/** The regions the list offers: `countries`, else every region by name. */
export function phoneInputRegions(state: PhoneInputView, options: Flags): string[] {
  const metadata = metadataOf(state, options)
  const key = [metadata, options.countries, options.locale, options.getCountryName]
  const memo = state.phone.regions
  if (memo && memo.key.every((entry, index) => entry === key[index])) {
    return memo.list
  }
  const list = options.countries
    ? [...(options.countries as readonly string[])]
    : getPhoneInputCountries(metadata, options.locale, options.getCountryName).map(
        (country) => country.region,
      )
  state.phone.regions = { key, list }
  return list
}

/** A region's name as the parts show it. */
export const getPhoneInputRegionName = (region: string, options: Flags) =>
  getPhoneInputCountryName(region, options.locale, options.getCountryName)

/** The Root's state, which the number's parts carry. */
export const getPhoneInputRootState = (state: PhoneInputView, options: PhoneFlags) => {
  const model = phoneInputModel(state, options)
  return {
    disabled: disabledOf(state, options),
    touched: state.field.touched,
    dirty: state.field.dirty,
    valid: state.field.valid,
    filled: model.value !== '',
    focused: state.field.focused,
    value: model.value,
    country: model.country,
    formattedValue: model.text,
    possible: model.details.possible,
    empty: model.value === '',
    readOnly: Boolean(options.readOnly),
    required: Boolean(options.required),
  }
}

const countryOf = (state: PhoneInputView, options: PhoneFlags) =>
  phoneInputModel(state, options).country

/**
 * The Phone Input's kind of combobox: the selection is the country, the items are regions, the
 * Search is the input inside the popup, and a pick goes through `PhoneInputController.pick`.
 */
export const phoneInputKind: ComboboxKind = {
  selectionMode: () => 'single',
  selected: (state, options) => countryOf(state as PhoneInputView, options),
  input: (state) => (state as PhoneInputView).query,
  aria: (state, options) => {
    const view = state as PhoneInputView
    const metadata = metadataOf(view, options)
    return {
      autoHighlight: false,
      keepHighlight: false,
      openOnInputClick: false,
      items: phoneInputRegions(view, options),
      filteredItems: undefined,
      filter: (region: string, query: string) =>
        matchPhoneInputCountry(region, query, metadata, options.locale, options.getCountryName),
      itemToStringLabel: (region: string) => getPhoneInputRegionName(region, options),
      itemToStringValue: (region: string) => region,
      controlledSelectedValue: options.country,
      hasInputValue: true,
      fillInputOnItemPress: false,
      submitOnItemClick: false,
      autoComplete: 'list',
      filterQuery: undefined,
      readOnly: Boolean(options.readOnly),
    }
  },
  changeSelected: (kernel, value, details) => {
    const state = kernel.instance.state as unknown as PhoneInputView
    state.phone.kernel = kernel
    kernel.set('query', '')
    controllerOf(state.phone).pick((value as string | null) ?? null, details?.event)
  },
  changeInput: (kernel, value) => kernel.set('query', value),
  setup: (kernel) => {
    const state = kernel.instance.state as unknown as PhoneInputView
    state.phone.kernel = kernel
    state.phone.instance = kernel.instance
    return () => {}
  },
  field: () => undefined,
}

type Part = { api: unknown; el: Element; props: Record<string, any>; state: any; options: any }

const viewOf = (part: Part) => part.state as PhoneInputView

const rootAttrs = {
  'data-country': (state: PhoneInputView, options: PhoneFlags) =>
    countryOf(state, options) ?? undefined,
  'data-possible': (state: PhoneInputView, options: PhoneFlags) =>
    on(phoneInputModel(state, options).details.possible),
  'data-empty': (state: PhoneInputView, options: PhoneFlags) =>
    on(phoneInputModel(state, options).value === ''),
  'data-disabled': (state: PhoneInputView, options: PhoneFlags) => on(disabledOf(state, options)),
  'data-readonly': (_: PhoneInputView, options: PhoneFlags) => on(options.readOnly),
}

const regionOf = (state: PhoneInputView, options: PhoneFlags, props: Flags) =>
  props.region !== undefined ? (props.region as string | null) : countryOf(state, options)

const callingCodeOf = (region: string | null, state: PhoneInputView, options: PhoneFlags) => {
  if (region === null) {
    return null
  }
  return metadataOf(state, options)[region]?.callingCode ?? null
}

const outsideOf = (props: Flags) => props.placement === 'outside'

function phoneInputSlots(slot: (def: any) => any) {
  const base = comboboxSlots((def: any) => def, phoneInputKind) as Record<string, any>
  const slots: Record<string, any> = {}
  for (const name of [
    'input',
    'icon',
    'status',
    'empty',
    'portal',
    'positioner',
    'popup',
    'list',
    'group',
    'groupLabel',
    'separator',
    'itemIndicator',
  ]) {
    slots[name] = slot(base[name])
  }
  slots.root = slot({
    attrs: {
      role: 'group',
      'aria-labelledby': /* @__PURE__ */ ref('fieldLabel'),
      ...rootAttrs,
    },
    bind: (_: Element, part: Part) => {
      // The api installs the handlers the first flush seeds the country through, and a renderer
      // may bind the root before it reads the api.
      void part.api
      const controller = controllerOf(viewOf(part).phone)
      controller.connect()
      controller.flush()
      const stop = (part as unknown as { watchProps?(fn: () => void): () => void }).watchProps?.(
        () => controller.flush(),
      )
      return () => {
        stop?.()
        controller.dispose()
      }
    },
    state: getPhoneInputRootState,
  })
  slots.trigger = slot({
    ...base.trigger,
    attrs: {
      ...base.trigger.attrs,
      'aria-describedby': () => undefined,
      'aria-invalid': () => undefined,
      'aria-required': () => undefined,
      'data-placeholder': (state: PhoneInputView, options: PhoneFlags) =>
        on(countryOf(state, options) === null),
    },
    bind: (el: Element, part: Part) => {
      const unbind = base.trigger.bind(el, part)
      let timeout: Timeout | undefined
      if (process.env.NODE_ENV !== 'production') {
        timeout = new Timeout()
        timeout.start(0, () => {
          if (
            el.isConnected &&
            !el.hasAttribute('aria-label') &&
            !el.hasAttribute('aria-labelledby')
          ) {
            warn(PHONE_INPUT_TRIGGER_LABEL_WARNING)
          }
        })
      }
      return () => {
        timeout?.clear()
        unbind?.()
      }
    },
    state: (state: PhoneInputView, options: PhoneFlags, props: Flags) => ({
      ...base.trigger.state(state, options, props),
      country: countryOf(state, options),
    }),
  })
  slots.item = slot({
    ...base.item,
    attrs: {
      ...base.item.attrs,
      'data-region': (_: PhoneInputView, __: PhoneFlags, props: Flags) => props.value ?? undefined,
    },
  })
  slots.control = slot({
    props: {
      autoComplete: /* @__PURE__ */ opt.string({
        default: 'tel',
        doc: 'The `autocomplete` hint: `tel` lets the browser fill the whole number.',
      }),
    },
    attrs: {
      type: 'tel',
      autocomplete: (_: PhoneInputView, __: PhoneFlags, props: Flags) =>
        props.autoComplete ?? 'tel',
      autocorrect: 'off',
      spellcheck: 'false',
      'aria-required': (_: PhoneInputView, options: PhoneFlags) =>
        options.required ? 'true' : undefined,
      disabled: (state: PhoneInputView, options: PhoneFlags) => on(disabledOf(state, options)),
      readonly: (_: PhoneInputView, options: PhoneFlags) => on(options.readOnly),
      ...rootAttrs,
    },
    on: {
      keydown(event: Event, part: Part) {
        const api = part.api as { fieldScope(): unknown; fieldForm(): unknown }
        const field = api.fieldScope() as never
        const form = api.fieldForm() as never
        const view = viewOf(part)
        view.phone.enter ??= new Timeout()
        commitOnEnter(
          view.phone.enter,
          event as KeyboardEvent,
          field && form ? { field, form } : undefined,
          () => phoneInputModel(view, part.options).formValue,
        )
      },
    },
    bind: (el: Element, part: Part) => {
      const controller = controllerOf(viewOf(part).phone)
      controller.registerInput(el as HTMLInputElement)
      const kernel = viewOf(part).phone.kernel
      kernel?.set('controlElement', el)
      return () => {
        if (viewOf(part).controlElement === el)
          viewOf(part).phone.kernel?.set('controlElement', undefined)
        controller.registerInput(null)
      }
    },
    state: getPhoneInputRootState,
  })
  slots.value = slot({
    props: {
      placeholder: /* @__PURE__ */ opt.string({ doc: 'The text shown with no country.' }),
    },
    attrs: {
      'data-placeholder': (state: PhoneInputView, options: PhoneFlags) =>
        on(countryOf(state, options) === null),
    },
    state: phoneInputValueState,
  })
  slots.flag = slot({
    props: {
      region: /* @__PURE__ */ opt.value<string | null | undefined>({ internal: true }),
    },
    attrs: {
      'aria-hidden': 'true',
      'data-region': (state: PhoneInputView, options: PhoneFlags, props: Flags) =>
        regionOf(state, options, props) ?? undefined,
    },
    state: phoneInputFlagState,
  })
  slots.callingCode = slot({
    props: {
      region: /* @__PURE__ */ opt.value<string | null | undefined>({ internal: true }),
      placement: /* @__PURE__ */ opt.string({ internal: true }),
    },
    attrs: {
      'aria-hidden': (_: PhoneInputView, __: PhoneFlags, props: Flags) =>
        outsideOf(props) ? 'true' : undefined,
      'data-region': (state: PhoneInputView, options: PhoneFlags, props: Flags) =>
        regionOf(state, options, props) ?? undefined,
      'data-hidden': (state: PhoneInputView, options: PhoneFlags, props: Flags) =>
        on(outsideOf(props) && phoneInputModel(state, options).entry.international),
    },
    state: phoneInputCallingCodeState,
  })
  slots.valueInput = slot({
    attrs: {
      type: 'text',
      tabindex: '-1',
      'aria-hidden': 'true',
      name: (state: PhoneInputView, options: PhoneFlags) => state.field.name ?? options.name,
      value: (state: PhoneInputView, options: PhoneFlags) =>
        phoneInputModel(state, options).formValue,
      style: (state: PhoneInputView, options: PhoneFlags) =>
        hiddenInputStyle(Boolean(state.field.name ?? options.name)),
      id: (state: PhoneInputView, options: PhoneFlags) =>
        state.field.controlId && (state.field.name ?? options.name) == null
          ? `${state.field.controlId}-hidden-input`
          : undefined,
      form: (_: PhoneInputView, options: PhoneFlags) => options.form,
      required: (_: PhoneInputView, options: PhoneFlags) => on(options.required),
      pattern: (state: PhoneInputView, options: PhoneFlags) =>
        phoneInputModel(state, options).pattern,
      disabled: (state: PhoneInputView, options: PhoneFlags) => on(disabledOf(state, options)),
      readonly: (_: PhoneInputView, options: PhoneFlags) => on(options.readOnly),
    },
    on: hiddenInputHandlers,
    bind: (el: Element, part: Part) => {
      const controller = controllerOf(viewOf(part).phone)
      controller.registerHidden(el as HTMLInputElement)
      return () => controller.registerHidden(null)
    },
  })
  slots.countryInput = slot({
    attrs: {
      type: 'hidden',
      name: (_: PhoneInputView, options: PhoneFlags) => options.countryName,
      value: (state: PhoneInputView, options: PhoneFlags) => countryOf(state, options) ?? '',
      form: (_: PhoneInputView, options: PhoneFlags) => options.form,
      disabled: (state: PhoneInputView, options: PhoneFlags) => on(disabledOf(state, options)),
    },
    present: (_: PhoneInputView, options: PhoneFlags) => Boolean(options.countryName),
  })
  return slots
}

export function phoneInputValueState(state: PhoneInputView, options: PhoneFlags, props: Flags) {
  const country = countryOf(state, options)
  return {
    country,
    name: country ? getPhoneInputRegionName(country, options) : null,
    placeholder: props.placeholder as string | undefined,
  }
}

export function phoneInputFlagState(state: PhoneInputView, options: PhoneFlags, props: Flags) {
  const region = regionOf(state, options, props)
  return { region, flag: getPhoneInputFlag(region) }
}

export function phoneInputCallingCodeState(
  state: PhoneInputView,
  options: PhoneFlags,
  props: Flags,
) {
  const region = regionOf(state, options, props)
  const code = callingCodeOf(region, state, options)
  return {
    region,
    callingCode: code,
    text: code ? `+${code}` : '',
    hidden: outsideOf(props) && phoneInputModel(state, options).entry.international,
  }
}

const phoneInputRuntime = /* @__PURE__ */ comboboxApi(phoneInputKind)

/**
 * PhoneInput as a primitive: Combobox's popup parts with the input inside the popup
 * (`comboboxUses`, `comboboxApi`, the country as the selection, the Search as its `input`), and the
 * number's parts: the Root (`root`, a group), the Input (`control`, the Field's control, run by
 * `PhoneInputController` on Masked Input's engine), the Value, Flag and CallingCode, and the hidden
 * inputs of the number (`valueInput`) and the region (`countryInput`), which a renderer renders
 * after the Root's children.
 */
export const phoneInputPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'phone-input',
  options: phoneInputOptions,
  uses: [
    .../* @__PURE__ */ comboboxUses(phoneInputKind).filter(
      (use) => (use as { name?: string }).name !== 'fieldControl',
    ),
    /* @__PURE__ */ fieldControl({
      slot: 'control',
      input: 'valueInput',
      parts: ['root'],
      labelable: () => 'control',
      ariaLabelWins: false,
      value: (state: PhoneInputView, options: PhoneFlags) =>
        phoneInputModel(state, options).formValue,
      disabled: (state: PhoneInputView, options: PhoneFlags) => disabledOf(state, options),
      filled: (value) => value !== '',
    }),
  ],
  state: (options: Flags) => ({
    ...comboboxState(options),
    query: '',
    focused: false,
    version: 0,
    loaded: undefined as PhoneInputMetadata | undefined,
    phone: {} as PhoneRuntime,
    inputElement: undefined as HTMLInputElement | undefined,
    controlElement: undefined as HTMLElement | undefined,
  }),
  api: (context: any) => {
    const runtime = phoneInputRuntime(context)
    if (context.source === 'agent') {
      return runtime
    }
    const kernel = context as PopupKernel
    const view = () => kernel.instance.state as unknown as PhoneInputView
    const { phone } = view()
    phone.kernel = kernel
    const bump = () => kernel.set('version', view().version + 1)
    phone.fresh = () => phoneParams(view(), kernel.instance.options as PhoneFlags)
    phone.handlers = {
      requestValue(value, details) {
        kernel.change('value', value, {
          reason: details.reason,
          event: details.event,
          shared: details as never,
        })
        bump()
      },
      requestCountry(country, details) {
        kernel.change('country', country, {
          reason: details.reason,
          event: details.event,
          shared: details as never,
        })
        bump()
      },
      seedCountry(country) {
        kernel.set('country', country)
        bump()
      },
      onInvalid: (value, details) =>
        (kernel.instance.options as PhoneFlags).onValueInvalid?.(value, details),
      setFocused(focused) {
        kernel.set('focused', focused)
        bump()
      },
      loaded(metadata) {
        kernel.set('loaded', { ...view().loaded, ...metadata })
        bump()
      },
    }
    controllerOf(phone)
    return runtime
  },
  slots: (slot) => phoneInputSlots(slot) as never,
})

const {
  inputGroup: _inputGroup,
  clear: _clear,
  label: _label,
  backdrop: _backdrop,
  row: _row,
  arrow: _arrow,
  hiddenInput: _hiddenInput,
  value: _value,
  chips: _chips,
  chip: _chip,
  chipRemove: _chipRemove,
  ...popupTags
} = comboboxTags

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const phoneInputTags = {
  ...popupTags,
  root: 'div',
  control: 'input',
  value: 'span',
  flag: 'span',
  callingCode: 'span',
  valueInput: 'input',
  countryInput: 'input',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const phoneInputSamples = {
  value: ['', '+905321234567'],
  defaultCountry: [undefined, 'TR'],
}

/** The regions the tree's Root is given: two, so the list renders an Item for each. */
const treeMetadata: PhoneInputMetadata = {
  TR: {
    callingCode: '90',
    internationalPrefix: '00',
    nationalPrefix: '0',
    lengths: [10],
    formats: [
      {
        pattern: '(\\d{3})(\\d{3})(\\d{2})(\\d{2})',
        format: '$1 $2 $3 $4',
        leadingDigits: ['5'],
        nationalPrefixRule: '0$1',
        nationalPrefixOptional: true,
      },
    ],
  },
  US: {
    callingCode: '1',
    internationalPrefix: '011',
    nationalPrefix: '1',
    main: true,
    lengths: [10],
    formats: [
      {
        pattern: '(\\d{3})(\\d{3})(\\d{4})',
        format: '($1) $2-$3',
        intlFormat: '$1-$2-$3',
        leadingDigits: ['[2-9]'],
        nationalPrefixOptional: true,
      },
    ],
  },
}

export const phoneInputTree: PartTree = {
  component: 'PhoneInput',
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
        props: { metadata: treeMetadata, locale: 'en' },
        handlers: { onValueChange: true },
        children: [
          {
            part: 'Trigger',
            props: { 'aria-label': 'Country' },
            children: [{ part: 'Flag' }, { part: 'CallingCode' }, { part: 'Icon' }],
          },
          { part: 'Input', bind: { 'aria-label': { when: '!field', value: 'Phone' } } },
          {
            part: 'Portal',
            when: '!inPlace',
            children: [
              {
                part: 'Positioner',
                keep: true,
                children: [
                  {
                    part: 'Popup',
                    children: [
                      { part: 'Search', props: { 'aria-label': 'Search countries' } },
                      { part: 'Empty', children: ['No country found'] },
                      {
                        part: 'List',
                        fn: { args: ['$item'] },
                        children: [
                          {
                            part: 'Item',
                            bind: { key: '$item', value: '$item' },
                            children: [
                              { part: 'Flag' },
                              { read: '$item' },
                              { part: 'CallingCode' },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { part: 'Field.Description', children: ['With the country code'] },
    ],
  },
}

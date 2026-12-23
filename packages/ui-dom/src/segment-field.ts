import {
  DEFAULT_FIELD_LABELS,
  REASONS,
  getFieldSegmentAriaProps,
  normalizeFieldValue,
  styleToString,
} from '@hamur/ui-core'
import type {
  DateFieldKind,
  DateFieldLabels,
  DateString,
  DurationFieldUnitDisplay,
  DurationLargestUnit,
  FieldChangeReason,
  FieldConfig,
  FieldEditableType,
  FieldParts,
  FieldSegment,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  names,
  opt,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldState,
  OptionDescriptors,
  PartContext,
} from '@hamur/ui-core/primitive/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import {
  visuallyHidden,
  visuallyHiddenInput,
  visuallyHiddenInputPinned,
} from '@hamur/ui-utils/visuallyHidden'
import { DateFieldController, DateFieldNameCheck } from './dateField'
import type { DateFieldChangeDetails, DateFieldControllerParams, DateFieldModel } from './dateField'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

/**
 * The segment layer DateField, TimeField, DateTimeField, MonthField, YearField and DurationField share
 * (01 · The primitive): one definition of the parts (Root, Input, Segment, Clear, and the value
 * text and the hidden input a renderer renders after the Root), their options, state and
 * attributes, made per kind by `defineSegmentField`. `DateFieldController` is the runtime: the
 * segments' numbers, the typing, the keys and the focus. Each instance keeps one in its state's
 * `box`, made by the first evaluation (the server's too, which only reads its model); the api
 * gives it the commits and the revision the parts read.
 */

/** The ids the Root's Field gave it: what names and describes the group and its segments. */
export interface SegmentFieldNames {
  /** The Field label's id, else the Fieldset legend's. */
  readonly labelledBy: string | undefined
  /** The Field description's ids. */
  readonly describedBy: string | undefined
  /** The last Field error's id while the Field is invalid. */
  readonly errorMessage: string | undefined
}

/** What an instance keeps across a rebuilt api: the controller, its params and its commits. */
export interface SegmentFieldBox {
  readonly kind: DateFieldKind
  readonly resolveConfig?: ((params: DateFieldControllerParams) => FieldConfig) | undefined
  controller?: DateFieldController | undefined
  params?: DateFieldControllerParams | undefined
  key?: unknown[] | undefined
  root?: HTMLElement | null | undefined
  commit?: ((value: string | null, details: DateFieldChangeDetails) => boolean) | undefined
}

/** The state as the attributes read it. */
export interface SegmentFieldView {
  readonly value: string | null
  /** Raised each time the controller's state changes. */
  readonly revision: number
  readonly names: SegmentFieldNames
  readonly box: SegmentFieldBox
  readonly field: FieldState
}

/** The resolved options every kind has, and the ones a kind may add. */
export interface SegmentFieldOptions {
  readonly onIncompleteChange?:
    | ((parts: FieldParts, details: DateFieldChangeDetails) => void)
    | undefined
  readonly locale: string
  readonly forceLeadingZeros?: boolean | undefined
  readonly placeholderValue?: string | undefined
  readonly today?: string | undefined
  readonly timeZone?: string | undefined
  readonly autoAdvance: boolean
  readonly segmentRole: 'spinbutton' | 'textbox'
  readonly labels?: Partial<DateFieldLabels> | undefined
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly required: boolean
  readonly invalid: boolean
  readonly name?: string | undefined
  readonly form?: string | undefined
  readonly 'aria-label'?: string | undefined
  readonly 'aria-labelledby'?: string | undefined
  readonly direction: 'ltr' | 'rtl'
  readonly isFocusInside?: ((element: Element | null) => boolean) | undefined
  readonly min?: string | undefined
  readonly max?: string | undefined
  readonly step?: number | undefined
  readonly hourCycle?: 12 | 24 | undefined
  readonly granularity?: 'hour' | 'minute' | 'second' | 'millisecond' | undefined
  readonly largestUnit?: DurationLargestUnit | undefined
  readonly unitDisplay?: DurationFieldUnitDisplay | undefined
  readonly autoComplete?: 'off' | 'bday' | 'cc-exp' | undefined
  readonly isDateUnavailable?: ((date: string) => boolean) | undefined
  readonly isMonthUnavailable?: ((month: string) => boolean) | undefined
  readonly isYearUnavailable?: ((year: string) => boolean) | undefined
}

/** The api of an instance. */
export interface SegmentFieldApi {
  readonly controller: DateFieldController
  /** The ids that name and describe the field, from its Field, written in the Root's render. */
  setNames(names: SegmentFieldNames): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const NO_NAMES: SegmentFieldNames = {
  labelledBy: undefined,
  describedBy: undefined,
  errorMessage: undefined,
}

/** The options every kind shares. */
export const segmentFieldOptions = /* @__PURE__ */ defineOptions({
  onIncompleteChange: /* @__PURE__ */ opt.callback<
    (parts: FieldParts, details: DateFieldChangeDetails) => void
  >({
    doc: 'Called with the numbers of every segment while no complete value exists.',
  }),
  locale: /* @__PURE__ */ opt.string({
    default: 'en-US',
    doc: 'The BCP 47 locale of the segment order, literals, digits and day periods.',
  }),
  forceLeadingZeros: /* @__PURE__ */ opt.boolean({
    doc: "Whether the day, month and hour show a leading zero. The locale's pattern by default.",
  }),
  placeholderValue: /* @__PURE__ */ opt.string({
    doc: 'The value an empty segment takes on its first Up or Down press.',
  }),
  today: /* @__PURE__ */ opt.string({
    doc: 'The date of today, for the starting point of an empty date segment.',
  }),
  timeZone: /* @__PURE__ */ opt.string({
    doc: 'The time zone that decides what today is, when `today` is not given.',
  }),
  autoAdvance: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether focus moves to the next segment when the typed number is complete.',
  }),
  segmentRole: /* @__PURE__ */ opt.enum(['spinbutton', 'textbox'] as const, {
    default: 'spinbutton',
    doc: 'The role of the segments.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<DateFieldLabels> | undefined>({
    doc: 'The texts the field adds: the segment names, the empty text, the Clear label.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the value.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must fill in the field before submitting a form.',
  }),
  invalid: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the field is invalid. The segments get `aria-invalid`.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  /** The author's name of the Root, which the group's and the segments' names read. */
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
  /** The renderer's text direction: `rtl` swaps the arrow keys. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
  /**
   * Whether an element outside the Root counts as inside it when focus moves there (a picker's
   * popup), so touched and validate-on-blur wait for focus to leave both.
   */
  isFocusInside: /* @__PURE__ */ opt.callback<(element: Element | null) => boolean>({
    internal: true,
  }),
})

/** The change reasons of a value: the edits. */
export const SEGMENT_FIELD_REASONS: readonly FieldChangeReason[] = [
  'type',
  'step',
  'paste',
  'clear',
  'blur',
]

/** MonthField's, YearField's and DurationField's: the edits and a form reset. */
export const UNIT_FIELD_REASONS: readonly (FieldChangeReason | typeof REASONS.none)[] = [
  ...SEGMENT_FIELD_REASONS,
  REASONS.none,
]

const viewOf = (instance: AnyInstance) =>
  [
    instance.state as unknown as SegmentFieldView,
    instance.options as unknown as SegmentFieldOptions,
  ] as const

const flag = (value: unknown) => (value ? '' : undefined)

/** Whether the field ignores interaction: its own `disabled` or its Field's. */
const isDisabled = (state: SegmentFieldView, options: SegmentFieldOptions) =>
  Boolean(state.field.disabled || options.disabled)

/** Whether the `invalid` option or the Field says invalid. */
const isMarkedInvalid = (state: SegmentFieldView, options: SegmentFieldOptions) =>
  options.invalid || state.field.valid === false

/** The kind's predicate of an unavailable value. */
const predicateOf = (kind: DateFieldKind, options: SegmentFieldOptions) =>
  kind === 'month'
    ? options.isMonthUnavailable
    : kind === 'year'
      ? options.isYearUnavailable
      : kind === 'time' || kind === 'duration'
        ? undefined
        : options.isDateUnavailable

/**
 * The controller's params of the state and the options, the same object while what they read
 * holds. A new revision makes new params, so a controlled value the application kept is read
 * again after each change, as a render of the old Root did.
 */
function paramsOf(state: SegmentFieldView, options: SegmentFieldOptions) {
  const { box } = state
  const disabled = isDisabled(state, options)
  const key = [
    state.revision,
    state.value,
    options.min,
    options.max,
    predicateOf(box.kind, options),
    options.locale,
    options.hourCycle,
    options.granularity,
    options.step,
    options.largestUnit,
    options.unitDisplay,
    options.forceLeadingZeros,
    disabled,
    options.readOnly,
    options.required,
    options.invalid,
    options.labels,
    options.segmentRole,
    options.autoComplete,
    options.autoAdvance,
    options.placeholderValue,
    options.today,
    options.timeZone,
    options.direction,
    options.onIncompleteChange,
  ]
  if (box.params && box.key?.every((value, index) => Object.is(value, key[index]))) {
    return box.params
  }
  box.key = key
  box.params = {
    kind: box.kind,
    value: state.value,
    min: options.min,
    max: options.max,
    isDateUnavailable: predicateOf(box.kind, options) as
      | ((date: DateString) => boolean)
      | undefined,
    locale: options.locale,
    hourCycle: options.hourCycle,
    granularity: options.granularity,
    step: options.step,
    largestUnit: options.largestUnit,
    unitDisplay: options.unitDisplay,
    resolveConfig: box.resolveConfig,
    forceLeadingZeros: options.forceLeadingZeros,
    disabled,
    readOnly: options.readOnly,
    required: options.required,
    invalid: options.invalid,
    labels: options.labels,
    segmentRole: options.segmentRole,
    autoComplete: options.autoComplete,
    autoAdvance: options.autoAdvance,
    placeholderValue: options.placeholderValue,
    today: options.today as DateString | undefined,
    timeZone: options.timeZone,
    rtl: options.direction === 'rtl',
    commit: (value, details) => box.commit?.(value, details) ?? false,
    onIncompleteChange: (parts, details) => options.onIncompleteChange?.(parts, details),
  }
  return box.params
}

const controllerOf = (box: SegmentFieldBox) =>
  (box.controller ??= new DateFieldController(() => box.params!))

/** The model of the segments (`DateFieldController.model()`) for the state and the options. */
export function segmentFieldModel(state: unknown, options: unknown): DateFieldModel {
  const view = state as SegmentFieldView
  paramsOf(view, options as SegmentFieldOptions)
  return controllerOf(view.box).model()
}

/** The current segment of a Segment part: the model's at its index, else the one it was given. */
export const getSegmentFieldSegment = (model: DateFieldModel, segment: FieldSegment) =>
  model.segments[segment.index] ?? segment

/** The id of the Root (the Field's id of the group) and the ids derived from it. */
const rootIdOf = (state: SegmentFieldView) => state.field.id
const valueTextIdOf = (state: SegmentFieldView) =>
  state.field.id === undefined ? undefined : `${state.field.id}-value-text`

/** The group's name: the author's `aria-labelledby`, else the label or the Root, then the value text. */
function groupLabelledBy(state: SegmentFieldView, options: SegmentFieldOptions) {
  if (options['aria-labelledby'] !== undefined) return options['aria-labelledby']
  const named = state.names.labelledBy ?? (options['aria-label'] ? rootIdOf(state) : undefined)
  const valueText = valueTextIdOf(state)
  return named ? (valueText ? `${named} ${valueText}` : named) : undefined
}

/** What names the segments: the label, the legend, else the author's `aria-labelledby`. */
const segmentLabelledBy = (state: SegmentFieldView, options: SegmentFieldOptions) =>
  state.names.labelledBy ?? options['aria-labelledby']

/** The accessible name the development check looks for. */
const accessibleName = (state: SegmentFieldView, options: SegmentFieldOptions) =>
  state.names.labelledBy ?? options['aria-labelledby'] ?? options['aria-label']

const ROOT_STATE_ATTRS = {
  'data-disabled': (state: SegmentFieldView, options: SegmentFieldOptions) =>
    flag(isDisabled(state, options)),
  'data-touched': (state: SegmentFieldView) => flag(state.field.touched),
  'data-dirty': (state: SegmentFieldView) => flag(state.field.dirty),
  'data-valid': (state: SegmentFieldView, options: SegmentFieldOptions) =>
    rootValid(state, options) === true ? '' : undefined,
  'data-invalid': (state: SegmentFieldView, options: SegmentFieldOptions) =>
    rootValid(state, options) === false ? '' : undefined,
  'data-filled': (state: SegmentFieldView, options: SegmentFieldOptions) =>
    flag(segmentFieldModel(state, options).value !== null),
  'data-focused': (state: SegmentFieldView, options: SegmentFieldOptions) =>
    flag(segmentFieldModel(state, options).focused !== null),
  'data-readonly': (_: SegmentFieldView, options: SegmentFieldOptions) => flag(options.readOnly),
  'data-required': (_: SegmentFieldView, options: SegmentFieldOptions) => flag(options.required),
  'data-empty': (state: SegmentFieldView, options: SegmentFieldOptions) =>
    flag(segmentFieldModel(state, options).empty),
  'data-incomplete': (state: SegmentFieldView, options: SegmentFieldOptions) =>
    flag(segmentFieldModel(state, options).incomplete),
}

/** The Root's validity: invalid by the `invalid` option or the model, else the Field's. */
function rootValid(state: SegmentFieldView, options: SegmentFieldOptions) {
  return options.invalid || segmentFieldModel(state, options).invalid ? false : state.field.valid
}

// React's names of the segment's attributes, as `getFieldSegmentAriaProps` writes them.
const SEGMENT_NAMES: Record<string, string> = {
  inputMode: 'inputmode',
  autoComplete: 'autocomplete',
  autoCapitalize: 'autocapitalize',
  autoCorrect: 'autocorrect',
  spellCheck: 'spellcheck',
  enterKeyHint: 'enterkeyhint',
  readOnly: 'readonly',
}
const BOOLEAN_ATTRIBUTES = new Set(['disabled', 'readonly'])
const SEGMENT_ATTRIBUTES = [
  'id',
  'type',
  'role',
  'inputmode',
  'autocomplete',
  'autocapitalize',
  'autocorrect',
  'spellcheck',
  'enterkeyhint',
  'size',
  'placeholder',
  'aria-label',
  'aria-labelledby',
  'aria-valuemin',
  'aria-valuemax',
  'aria-valuenow',
  'aria-valuetext',
  'aria-invalid',
  'aria-errormessage',
  'aria-describedby',
  'aria-required',
  'aria-readonly',
  'aria-hidden',
  'disabled',
  'readonly',
  'value',
  'data-type',
  'data-placeholder',
  'data-focused',
  'data-invalid',
  'data-disabled',
  'data-readonly',
]

function segmentAttributes(
  state: SegmentFieldView,
  options: SegmentFieldOptions,
  props: { segment: FieldSegment },
): Record<string, string | undefined> {
  const model = segmentFieldModel(state, options)
  const segment = getSegmentFieldSegment(model, props.segment)
  if (!segment.editable) {
    return { 'aria-hidden': 'true', 'data-type': 'literal' }
  }
  const type = segment.type as FieldEditableType
  const { types } = model.config
  const invalid = isMarkedInvalid(state, options) || model.invalid
  const disabled = isDisabled(state, options)
  const id = rootIdOf(state)
  const { describedBy, errorMessage } = state.names
  const aria = getFieldSegmentAriaProps({
    config: model.config,
    parts: model.parts,
    segment,
    role: options.segmentRole,
    labels: options.labels,
    id: id ? `${id}-${type}` : undefined,
    labelledBy: segmentLabelledBy(state, options),
    describedBy: types[0] === type || invalid ? describedBy : undefined,
    errorMessage: isMarkedInvalid(state, options) ? errorMessage : undefined,
    invalid,
    required: options.required,
    readOnly: options.readOnly,
    disabled,
    isFirst: types[0] === type,
    isLast: types[types.length - 1] === type,
    autoComplete: options.autoComplete,
  })
  const out: Record<string, string | undefined> = {}
  for (const [name, value] of Object.entries(aria)) {
    const attribute = SEGMENT_NAMES[name] ?? name
    out[attribute] =
      value === undefined || value === null
        ? undefined
        : BOOLEAN_ATTRIBUTES.has(attribute)
          ? value
            ? ''
            : undefined
          : String(value)
  }
  out['data-type'] = type
  out['data-placeholder'] = flag(segment.value === null)
  out['data-focused'] = flag(model.focused === type)
  out['data-invalid'] = flag(invalid)
  out['data-disabled'] = flag(disabled)
  out['data-readonly'] = flag(options.readOnly)
  return out
}

const valueTextStyle = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)
const namedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInput as Record<string, unknown>,
)
const pinnedInputStyle = /* @__PURE__ */ styleToString(
  visuallyHiddenInputPinned as Record<string, unknown>,
)

const nameOf = (state: SegmentFieldView, options: SegmentFieldOptions) =>
  state.field.name ?? options.name

/** Records a Segment's input with the controller while bound; follows a change of its type. */
function bindSegment(el: Element, part: PartContext) {
  const { controller } = part.api as SegmentFieldApi
  let registered: FieldEditableType | null = null
  const sync = () => {
    const model = segmentFieldModel(part.state, part.options)
    const segment = getSegmentFieldSegment(model, (part.props as { segment: FieldSegment }).segment)
    const type = segment.editable ? (segment.type as FieldEditableType) : null
    if (type === registered) return
    if (registered) controller.registerSegment(registered, null)
    registered = type
    if (type) controller.registerSegment(type, el as HTMLInputElement)
  }
  sync()
  const stop = part.watchProps?.(sync)
  return () => {
    stop?.()
    if (registered) controller.registerSegment(registered, null)
    registered = null
  }
}

const controllersByRoot = /* @__PURE__ */ new WeakMap<Element, DateFieldController>()

/** The controller of the segment field whose Root is `el`: a time picker's Control writes its parts. */
export const getSegmentFieldController = (el: Element | null | undefined) =>
  el ? controllersByRoot.get(el) : undefined

function bindRoot(el: Element, part: PartContext) {
  const state = part.state as SegmentFieldView
  state.box.root = el as HTMLElement
  controllersByRoot.set(el, controllerOf(state.box))
  const nameCheck = new DateFieldNameCheck()
  const check = () => {
    nameCheck.check(accessibleName(state, part.options as SegmentFieldOptions))
  }
  check()
  const stop = part.watchProps?.(check)
  return () => {
    stop?.()
    nameCheck.dispose()
    controllersByRoot.delete(el)
    if (state.box.root === el) state.box.root = null
  }
}

/** The Root's Field side for a kind (`GroupFieldLink`). */
function fieldKind(instance: AnyInstance): GroupFieldKind {
  const model = () => segmentFieldModel(...viewOf(instance))
  return {
    value: () => viewOf(instance)[0].value,
    registration: (_, __, disabled) => ({ enabled: !disabled, name: viewOf(instance)[1].name }),
    formValue: () => model().value ?? '',
    filled: () => model().value !== null,
    dirty: (_, initial) => {
      const { config, value } = model()
      return value !== (initial == null ? null : normalizeFieldValue(config, initial as string))
    },
    fillsOnMount: true,
    clearsControlId: false,
    beforeValidate: (_, value) =>
      controllerOf(viewOf(instance)[0].box).syncHidden(typeof value === 'string' ? value : null),
    errorsName: (_, field) => field.name ?? viewOf(instance)[1].name,
    control: () => viewOf(instance)[0].box.root ?? null,
  }
}

/** What the Root read in its render: `GroupFieldInput`, with the labelable scope's error ids. */
export interface SegmentFieldInput extends GroupFieldInput {
  readonly labelable: GroupFieldInput['labelable'] & {
    readonly messageIds?: readonly string[] | undefined
  }
}

/**
 * A segment field's side of its Field (`GroupFieldLink`): the Root is the Field's control,
 * registered under its id with the complete value (`''` while there is none) as the form's; a
 * change clears the Form's errors, sets dirty (against the normalized initial value) and filled
 * (a complete value), and validates. `write` also gives the instance the ids that name and
 * describe the group and the segments.
 */
export class SegmentFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, fieldKind(instance))
  }

  override write(input: SegmentFieldInput) {
    super.write(input)
    const { labelable, field } = input
    const messages = labelable.messageIds ?? []
    ;(this.instance.api as unknown as SegmentFieldApi).setNames({
      labelledBy: labelable.labelId ?? input.legendId,
      describedBy: labelable.getDescriptionProps({})['aria-describedby'],
      errorMessage: field.state.valid === false ? messages[messages.length - 1] : undefined,
    })
  }
}

/** The tags of the parts a renderer renders (`scripts/ui/gen-parts.ts`). */
export const segmentFieldTags = {
  root: 'div',
  input: 'div',
  segment: 'input',
  clear: 'button',
  valueText: 'span',
  hiddenInput: 'input',
} as const

/**
 * A segment field of `kind` as a primitive, its options the shared ones and the kind's own
 * (`value`, `min`, `max` and the rest). The renderer renders the Root, then `valueText` (with
 * the model's `valueText` as its text) and `hiddenInput` as the Root's next siblings; the Input
 * renders one Segment per segment of the model unless the author renders them. A kind with rules of
 * its own gives `resolveConfig`, and `shared` when it takes only some of the shared options.
 */
export function defineSegmentField<
  const O extends OptionDescriptors,
  const S extends OptionDescriptors = typeof segmentFieldOptions,
>(
  name: string,
  kind: DateFieldKind,
  own: O,
  resolveConfig?: SegmentFieldBox['resolveConfig'],
  shared: S = segmentFieldOptions as unknown as S,
) {
  return definePrimitive({
    name,
    options: { ...own, ...shared },
    uses: [
      /* @__PURE__ */ fieldControl({
        value: (state: SegmentFieldView) => state.value,
        disabled: isDisabled,
        input: 'hiddenInput',
      }),
    ],
    state: () => ({
      revision: 0,
      names: NO_NAMES,
      box: { kind, resolveConfig } as SegmentFieldBox,
    }),
    api: (context): Omit<SegmentFieldApi, 'fieldScope'> => {
      const { instance } = context
      const box = (context.state as unknown as SegmentFieldView).box
      const controller = controllerOf(box)
      box.commit = (value, details) =>
        context.change('value' as never, value as never, {
          reason: details.reason as never,
          event: details.event,
          shared: details as never,
        })
      controller.onUpdate = () =>
        context.set('revision' as never, (viewOf(instance)[0].revision + 1) as never)
      context.own(() => controller.dispose())
      return {
        controller,
        setNames(next) {
          const current = viewOf(instance)[0].names
          if (
            current.labelledBy !== next.labelledBy ||
            current.describedBy !== next.describedBy ||
            current.errorMessage !== next.errorMessage
          ) {
            context.set('names' as never, next as never)
          }
        },
      }
    },
    slots: (slot) => ({
      root: slot({
        attrs: {
          id: (state) => rootIdOf(state as unknown as SegmentFieldView),
          role: 'group',
          'aria-label': (_, options) => (options as SegmentFieldOptions)['aria-label'],
          'aria-labelledby': (state, options) =>
            groupLabelledBy(state as unknown as SegmentFieldView, options as SegmentFieldOptions),
          'aria-describedby': () => undefined,
          'aria-invalid': () => undefined,
          'aria-disabled': (state, options) =>
            isDisabled(state as unknown as SegmentFieldView, options as SegmentFieldOptions)
              ? 'true'
              : undefined,
          ...(ROOT_STATE_ATTRS as Record<
            string,
            (state: unknown, options: unknown) => string | undefined
          >),
        },
        on: {
          focusin(_, { api }) {
            ;((api as SegmentFieldApi).fieldScope() as FieldLike | undefined)?.setFocused(true)
          },
          focusout(event, { el, api, state, options }) {
            const related = (event as FocusEvent).relatedTarget as Element | null
            const opts = options as SegmentFieldOptions
            if (contains(el, related) || opts.isFocusInside?.(related)) return
            const field = (api as SegmentFieldApi).fieldScope() as FieldLike | undefined
            field?.setTouched(true)
            field?.setFocused(false)
            if (field?.validationMode === 'onBlur') {
              // A renderer may not have rendered the typed value yet: the Field reads the hidden input.
              segmentFieldModel(state, options)
              ;(api as SegmentFieldApi).controller.syncHidden()
              field.validation.commit((state as SegmentFieldView).value)
            }
          },
        },
        bind: bindRoot,
        state: (state, options) => {
          const view = state as unknown as SegmentFieldView
          const opts = options as SegmentFieldOptions
          const model = segmentFieldModel(view, opts)
          return {
            disabled: isDisabled(view, opts),
            touched: view.field.touched,
            dirty: view.field.dirty,
            valid: rootValid(view, opts),
            filled: model.value !== null,
            focused: model.focused !== null,
            readOnly: opts.readOnly,
            required: opts.required,
            empty: model.empty,
            incomplete: model.incomplete,
          }
        },
      }),
      input: slot({
        attrs: {
          'data-focused': (state, options) => flag(segmentFieldModel(state, options).focused),
          'data-invalid': (state, options) => flag(segmentFieldModel(state, options).invalid),
        },
        state: (state, options) => {
          const model = segmentFieldModel(state, options)
          return { focused: model.focused !== null, invalid: model.invalid }
        },
      }),
      segment: slot({
        props: {
          segment: /* @__PURE__ */ opt.value<FieldSegment>({
            required: true,
            doc: 'The segment to render, one of the `segments` the `Input` gives its children.',
          }),
        },
        attrs: {
          segment: /* @__PURE__ */ names(SEGMENT_ATTRIBUTES, (state, options, props) =>
            segmentAttributes(
              state as SegmentFieldView,
              options as SegmentFieldOptions,
              props as { segment: FieldSegment },
            ),
          ),
        },
        bind: bindSegment,
        state: (state, options, props) => {
          const view = state as unknown as SegmentFieldView
          const opts = options as SegmentFieldOptions
          const model = segmentFieldModel(view, opts)
          const segment = getSegmentFieldSegment(
            model,
            (props as { segment: FieldSegment }).segment,
          )
          const editable = segment.editable
          return {
            type: segment.type,
            placeholder: editable && segment.value === null,
            focused: editable && model.focused === segment.type,
            invalid: editable && (isMarkedInvalid(view, opts) || model.invalid),
            disabled: isDisabled(view, opts),
            readOnly: opts.readOnly,
          }
        },
      }),
      clear: slot({
        attrs: {
          type: 'button',
          tabindex: '-1',
          'aria-label': (_, options) =>
            (options as SegmentFieldOptions).labels?.clear ?? DEFAULT_FIELD_LABELS.clear,
          disabled: (state, options) =>
            flag(isDisabled(state as unknown as SegmentFieldView, options as SegmentFieldOptions)),
          'data-empty': (state, options) => flag(segmentFieldModel(state, options).empty),
          'data-disabled': (state, options) =>
            flag(isDisabled(state as unknown as SegmentFieldView, options as SegmentFieldOptions)),
        },
        on: {
          click(event, { api, options }) {
            if (!(options as SegmentFieldOptions).readOnly) {
              ;(api as SegmentFieldApi).controller.clear(event)
            }
          },
        },
        state: (state, options) => ({
          empty: segmentFieldModel(state, options).empty,
          disabled: isDisabled(
            state as unknown as SegmentFieldView,
            options as SegmentFieldOptions,
          ),
        }),
      }),
      valueText: slot({
        attrs: {
          id: (state) => valueTextIdOf(state as unknown as SegmentFieldView),
          style: valueTextStyle,
        },
      }),
      hiddenInput: slot({
        attrs: {
          id: (state, options) =>
            nameOf(state as unknown as SegmentFieldView, options as SegmentFieldOptions) ||
            rootIdOf(state as unknown as SegmentFieldView) === undefined
              ? undefined
              : `${rootIdOf(state as unknown as SegmentFieldView)}-hidden-input`,
          name: (state, options) =>
            nameOf(state as unknown as SegmentFieldView, options as SegmentFieldOptions),
          form: (_, options) => (options as SegmentFieldOptions).form,
          type: (state, options) => segmentFieldModel(state, options).hidden.type,
          value: (state, options) => segmentFieldModel(state, options).hidden.value,
          min: (state, options) => segmentFieldModel(state, options).hidden.min,
          max: (state, options) => segmentFieldModel(state, options).hidden.max,
          step: (state, options) => {
            const step = segmentFieldModel(state, options).hidden.step
            return step === undefined ? undefined : String(step)
          },
          disabled: (state, options) =>
            flag(isDisabled(state as unknown as SegmentFieldView, options as SegmentFieldOptions)),
          required: (_, options) => flag((options as SegmentFieldOptions).required),
          readonly: (_, options) => flag((options as SegmentFieldOptions).readOnly),
          style: (state, options) =>
            nameOf(state as unknown as SegmentFieldView, options as SegmentFieldOptions)
              ? namedInputStyle
              : pinnedInputStyle,
          tabindex: '-1',
          'aria-hidden': 'true',
        },
        on: {
          focus(_, { api }) {
            ;(api as SegmentFieldApi).controller.focusFirstInvalid()
          },
          invalid(_, { el }) {
            ;(el as HTMLElement).style.width = '1px'
            ;(el as HTMLElement).style.height = '1px'
          },
        },
        bind: (el, part) => {
          const { controller } = part.api as SegmentFieldApi
          controller.registerHidden(el as HTMLInputElement)
          controller.flush()
          // After each render of the input: the validity of a partial value, a focus that waited.
          const stop = part.watchProps?.(() => controller.flush())
          return () => {
            stop?.()
            controller.registerHidden(null)
          }
        },
      }),
      // `fieldControl`'s references, named here so the parts' `ref` entries type-check (rule 13).
      fieldLabel: slot({ present: () => false }),
      fieldDescription: slot({ present: () => false }),
    }),
  })
}

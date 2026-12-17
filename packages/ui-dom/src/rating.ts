import {
  REASONS,
  createChangeEventDetails,
  formatRatingItemFill,
  getRatingCheckedItem,
  getRatingFormValue,
  getRatingItemFill,
  getRatingItemState,
  getRatingKeyDownValue,
  getRatingPressValue,
  getRatingSelectValue,
  getRatingValueAtFraction,
  isRatingItemDisabled,
  normalizeRatingValue,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ChangeAction,
  ChangeEventDetails,
  Props,
  RatingChangeReason,
  RatingDisplayModel,
  RatingModel,
  RatingOrientation,
  RatingPreviewChangeReason,
} from '@hamur/ui-core'
import {
  getRatingModel,
  isRadioGroupDirty,
  isRadioGroupFilled,
  styleToString,
} from '@hamur/ui-core'
import type { RatingLabels } from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  hiddenInputStyle,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldState,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import { getRadioGroupRootProps } from './radioGroup'
import { Timeout } from './popups/timeout'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'

/**
 * The DOM glue of Rating and RatingDisplay: the radio group and its radios (one per star, a roving
 * tab stop on the checked or first enabled star), the keys, the press position, the hover preview
 * for mouse and pen, Clear, the hidden input and the form reset. The adapters hold the value and
 * the preview and bind these props.
 */

export type RatingChangeDetails = ChangeEventDetails<RatingChangeReason>

export type RatingPreviewChangeDetails = ChangeEventDetails<RatingPreviewChangeReason>

/** The event details of a value or preview change. */
export function createRatingChangeDetails<
  Reason extends RatingChangeReason | RatingPreviewChangeReason,
>(reason: Reason, event?: Event): ChangeEventDetails<Reason> {
  return createChangeEventDetails(reason, event)
}

/**
 * The fraction of `element` from its inline-start edge at `clientX` (mirrored in RTL); `NaN` for
 * a zero-size element, which core reads as the whole star.
 */
export function getRatingPointerFraction(
  element: Element,
  clientX: number,
  direction: 'ltr' | 'rtl',
) {
  const rect = element.getBoundingClientRect()
  if (!(rect.width > 0) || !Number.isFinite(clientX)) {
    return Number.NaN
  }
  const fraction = (clientX - rect.left) / rect.width
  return direction === 'rtl' ? 1 - fraction : fraction
}

/** The style of a star's fill: `--rating-item-fill` from 0% to 100%. */
export function getRatingItemFillStyle(fraction: number): Record<string, string> {
  return { '--rating-item-fill': formatRatingItemFill(fraction) }
}

export interface RatingControllerParams {
  model: RatingModel
  /** The uncontrolled starting value, restored by the form's `reset`. */
  defaultValue: number | null | undefined
  direction: 'ltr' | 'rtl'
  orientation: RatingOrientation
  loopFocus: boolean
  previewOnHover: boolean
  /** Asks for another value; the adapter calls `onValueChange` and sets it unless canceled. */
  commit(value: number | null, details: RatingChangeDetails): void
  /** Sets the hover preview; the adapter calls `onPreviewValueChange`. */
  setPreview(value: number | null, details: RatingPreviewChangeDetails): void
  setFieldFocused?: ((focused: boolean) => void) | undefined
}

export interface RatingRootPropsOptions {
  /** The `id` prop (not the generated one). */
  id: string | undefined
  /** The Field label or Fieldset legend. */
  labelledBy: string | undefined
  validateOnBlur: boolean
  setFieldTouched(touched: boolean): void
  setFieldFocused(focused: boolean): void
  commitValidation(value: unknown): void
}

const NOOP = () => {}

/**
 * Holds the stars' elements and the transient state of a Rating: whether a Space activation's
 * click is still to come, whether a pointer is pressing (so the focus it causes keeps the
 * preview), the last value (a change ends the preview) and the form's `reset` listener.
 */
export class RatingController {
  private items = new Map<number, HTMLElement>()
  private spaceIndex: number | null = null
  private pressing = false
  private lastValue: number | null | undefined = undefined
  private doc: Document | null = null
  private form: HTMLFormElement | null = null
  private nameTimeout = new Timeout()

  constructor(private getParams: () => RatingControllerParams) {}

  /** Registers the element of star `index`; `null` when it unmounts. */
  setItemElement(index: number, element: HTMLElement | null) {
    if (element) {
      this.items.set(index, element)
      this.listenToDocument(ownerDocument(element))
    } else {
      this.items.delete(index)
    }
  }

  /** The element of the star that holds the tab stop, which a focused hidden input hands to. */
  getTabStopElement() {
    const { tabStop } = this.getParams().model
    return tabStop == null ? null : (this.items.get(tabStop) ?? null)
  }

  /** Call after every render: a value change ends the hover preview. */
  sync() {
    const { model, setPreview } = this.getParams()
    if (
      this.lastValue !== undefined &&
      this.lastValue !== model.value &&
      model.previewValue != null
    ) {
      setPreview(null, createRatingChangeDetails(REASONS.none))
    }
    this.lastValue = model.value
  }

  /** Watches the form of the hidden input, whose `reset` restores `defaultValue`. */
  syncInput(input: HTMLInputElement | null) {
    const form = input?.form ?? null
    if (form === this.form) {
      return
    }
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = form
    form?.addEventListener('reset', this.handleReset)
  }

  /**
   * Call after every commit with whatever names the group (a Field label or legend id,
   * `aria-label`, `aria-labelledby`). Warns once (development only) when nothing does, after a
   * tick, so a Field label that registers after the first commit counts.
   */
  checkName(accessibleName: unknown) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (accessibleName) {
      this.nameTimeout.clear()
      return
    }
    this.nameTimeout.start(0, () => warn(LABEL_WARNING))
  }

  dispose() {
    this.nameTimeout.clear()
    this.doc?.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.doc = null
    this.form?.removeEventListener('reset', this.handleReset)
    this.form = null
  }

  private listenToDocument(doc: Document) {
    if (this.doc === doc) {
      return
    }
    this.doc?.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.doc = doc
    doc.addEventListener('visibilitychange', this.handleVisibilityChange)
  }

  private handleVisibilityChange = () => {
    if (this.doc?.visibilityState === 'hidden') {
      this.endPreview(REASONS.none)
    }
  }

  private handleReset = (event: Event) => {
    const { model, defaultValue, commit } = this.getParams()
    const value = normalizeRatingValue(defaultValue, model.scale)
    if (value !== model.value) {
      commit(value, createRatingChangeDetails(REASONS.none, event))
    }
  }

  /** Ends the hover preview, when there is one. */
  endPreview(reason: RatingPreviewChangeReason, event?: Event) {
    const { model, setPreview } = this.getParams()
    if (model.previewValue != null) {
      setPreview(null, createRatingChangeDetails(reason, event))
    }
  }

  private commit(value: number | null, reason: RatingChangeReason, event: Event) {
    const { model, commit } = this.getParams()
    if (value === model.value) {
      return null
    }
    const details = createRatingChangeDetails(reason, event)
    commit(value, details)
    return details
  }

  /** Whether star `index` takes presses, Space and the hover preview. */
  private isInteractive(index: number) {
    const { model } = this.getParams()
    return !model.readOnly && !isRatingItemDisabled(index, model)
  }

  /**
   * The props of the `radiogroup`: its ARIA and Field's blur validation (as RadioGroup), the
   * orientation, and the end of the preview when the pointer leaves.
   */
  getRootProps(options: RatingRootPropsOptions): Props {
    const { model, orientation } = this.getParams()
    const props = getRadioGroupRootProps({
      ...options,
      disabled: model.disabled,
      readOnly: model.readOnly,
      required: model.required,
      checkedValue: model.value,
      setTouched: NOOP,
    })
    delete props.onKeyDownCapture
    props['aria-orientation'] = orientation
    props.onPointerLeave = (event: any) => {
      this.endPreview(REASONS.pointer, toNativeEvent(event))
    }
    return props
  }

  /**
   * The props of star `index`: `role="radio"`, `aria-checked`, its name unless the application
   * gives one, the roving `tabIndex`, `--rating-item-fill`, and the key, press and hover handlers.
   */
  getItemProps(index: number, options: { named: boolean; nativeButton: boolean }): Props {
    const { model } = this.getParams()
    const item = getRatingItemState(model, index)
    const props: Props = {
      role: 'radio',
      'aria-checked': item.checked,
      'aria-disabled': item.disabled || undefined,
      'aria-label': options.named ? undefined : item.label,
      tabIndex: item.tabStop ? 0 : -1,
      type: options.nativeButton ? 'button' : undefined,
      style: getRatingItemFillStyle(item.fraction),
      onKeyDown: (event: any) => this.handleKeyDown(toNativeEvent(event) as KeyboardEvent, index),
      onKeyUp: (event: any) => {
        if (event.key === ' ') {
          // A native button activates on Space's keyup; keydown has handled it.
          event.preventDefault()
        }
      },
      onPointerDown: (event: any) => {
        this.spaceIndex = null
        this.pressing = event.button === 0
      },
      onClick: (event: any) => this.handleClick(toNativeEvent(event) as MouseEvent, index),
      onPointerEnter: (event: any) =>
        this.handlePointerMove(toNativeEvent(event) as PointerEvent, index),
      onPointerMove: (event: any) =>
        this.handlePointerMove(toNativeEvent(event) as PointerEvent, index),
      onFocus: () => {
        this.getParams().setFieldFocused?.(true)
        if (!this.pressing) {
          this.endPreview(REASONS.none)
        }
      },
    }
    return props
  }

  private handleKeyDown(event: KeyboardEvent, index: number) {
    const params = this.getParams()
    const { model } = params
    if (event.key === 'Enter') {
      // A radio activates with Space only; this also stops a native button's click.
      event.preventDefault()
      return
    }
    if (model.disabled || event.altKey || event.ctrlKey || event.metaKey) {
      return
    }
    if (event.key === ' ') {
      event.preventDefault()
      this.spaceIndex = index
      if (!this.isInteractive(index)) {
        return
      }
      const value = getRatingSelectValue({
        index,
        value: model.value,
        allowClear: model.allowClear,
      })
      this.commit(value, REASONS.keyboard, event)
      return
    }

    const next = getRatingKeyDownValue({
      key: event.key,
      value: model.value,
      scale: model.scale,
      orientation: params.orientation,
      direction: params.direction,
      loopFocus: params.loopFocus,
      allowClear: model.allowClear,
      disabledItems: model.disabledItems,
    })
    if (next === undefined) {
      return
    }
    event.preventDefault()
    if (model.readOnly) {
      return
    }
    this.endPreview(REASONS.none, event)
    const details = this.commit(next, REASONS.keyboard, event)
    if (details && !details.isCanceled && next != null) {
      this.focusItem(getRatingCheckedItem(next), index)
    }
  }

  /** Moves focus to the star of the new value, while focus is still on the star of the key. */
  private focusItem(index: number | null, from: number) {
    const element = index == null || index === from ? undefined : this.items.get(index)
    const source = this.items.get(from)
    if (element && source && activeElement(ownerDocument(source)) === source) {
      element.focus()
    }
  }

  private handleClick(event: MouseEvent, index: number) {
    this.pressing = false
    if (event.detail === 0 && this.spaceIndex === index) {
      // The click a native button fires for Space, which keydown has handled.
      this.spaceIndex = null
      return
    }
    this.spaceIndex = null
    const params = this.getParams()
    const element = this.items.get(index)
    if (!element || event.button !== 0 || !this.isInteractive(index)) {
      return
    }
    const { model } = params
    const value = getRatingPressValue({
      index,
      fraction: getRatingPointerFraction(element, event.clientX, params.direction),
      value: model.value,
      scale: model.scale,
      allowClear: model.allowClear,
    })
    this.commit(value, REASONS.itemPress, event)
  }

  private handlePointerMove(event: PointerEvent, index: number) {
    const params = this.getParams()
    const { model } = params
    const element = this.items.get(index)
    if (
      !element ||
      !params.previewOnHover ||
      (event.pointerType !== 'mouse' && event.pointerType !== 'pen') ||
      !this.isInteractive(index)
    ) {
      return
    }
    const value = getRatingValueAtFraction({
      index,
      fraction: getRatingPointerFraction(element, event.clientX, params.direction),
      scale: model.scale,
    })
    if (value !== model.previewValue) {
      params.setPreview(value, createRatingChangeDetails(REASONS.pointer, event))
    }
  }
}

/**
 * Whether Clear has a name of its own: `aria-label`, `aria-labelledby`, or content whose text is not
 * blank (an element child counts by its text). An icon without text keeps `labels.clear`. `text` is
 * the rendered `textContent`, or before the content renders (on the server) the text the adapter
 * can read from it.
 */
export function isRatingClearNamed(options: {
  label?: unknown
  labelledBy?: unknown
  text: string | null | undefined
}): boolean {
  return options.label != null || options.labelledBy != null || (options.text ?? '').trim() !== ''
}

/**
 * The props of Clear and whether it is disabled (no rating, or the Rating disabled or read-only).
 * Its name is `labels.clear` unless `named` (`isRatingClearNamed`).
 */
export function getRatingClear(options: {
  model: RatingModel
  named: boolean
  commit(value: null, details: RatingChangeDetails): void
}): { disabled: boolean; props: Props } {
  const { model } = options
  const disabled = model.value == null || model.disabled || model.readOnly
  return {
    disabled,
    props: {
      'aria-label': options.named ? undefined : model.labels.clear,
      onClick(event: any) {
        if (disabled) {
          return
        }
        options.commit(null, createRatingChangeDetails(REASONS.clearPress, toNativeEvent(event)))
      },
    },
  }
}

/** The props of Value: hidden from assistive technology, the stars' names carry the value. */
export function getRatingValueProps(): Props {
  return { 'aria-hidden': true }
}

/**
 * The props of the hidden input: the value as text (`""` for no rating), `required`, `readOnly`,
 * `disabled` (so a disabled Rating submits nothing), out of the tab order, and a focus that moves
 * to the star holding the tab stop (Field focuses the input of an invalid control). An autofilled
 * number is set with reason `none`.
 */
export function getRatingInputProps(options: {
  model: RatingModel
  name: string | undefined
  form: string | undefined
  getTabStopElement(): HTMLElement | null
  commit(value: number | null, details: RatingChangeDetails): void
}): Props {
  const { model, name } = options
  return {
    value: getRatingFormValue(model.value),
    name,
    form: options.form,
    required: model.required,
    readOnly: model.readOnly,
    disabled: model.disabled,
    tabIndex: -1,
    'aria-hidden': true,
    style: name ? visuallyHiddenInput : visuallyHiddenInputPinned,
    onFocus() {
      options.getTabStopElement()?.focus()
    },
    onChange(event: any) {
      const native = toNativeEvent(event)
      if (native.defaultPrevented || model.disabled || model.readOnly) {
        return
      }
      const raw = (native.target as HTMLInputElement | null)?.value ?? ''
      const value = raw === '' ? null : normalizeRatingValue(Number(raw), model.scale)
      if (value !== model.value) {
        options.commit(value, createRatingChangeDetails(REASONS.none, native))
      }
    },
  }
}

/** The props of a RatingDisplay Root: an image named "Rated 4.3 out of 5". */
export function getRatingDisplayRootProps(options: {
  model: RatingDisplayModel
  /** Whether `aria-label` or `aria-labelledby` is given. */
  named: boolean
}): Props {
  return { role: 'img', 'aria-label': options.named ? undefined : options.model.label }
}

/** The fill of a RatingDisplay star and its props: presentational, `--rating-item-fill`. */
export function getRatingDisplayItem(model: RatingDisplayModel, index: number) {
  const { fill, fraction } = getRatingItemFill(model.value, index)
  return { fill, fraction, props: { style: getRatingItemFillStyle(fraction) } as Props }
}

const STEP_WARNING =
  'Rating: `step` must be 1 / n for an integer n from 1 to 10 (1, 0.5, 0.25, 0.2, 0.1), so it ' +
  'is rounded to the nearest of these. Pass one of them to choose the precision yourself.'

const VALUE_WARNING =
  'Rating: `value` is off the grid of `step` or outside `min` to `max`, so the nearest value is ' +
  'shown and no change event fires. Show averages with RatingDisplay, which takes any number.'

const LABEL_WARNING =
  'Rating: the group has no accessible name, so screen readers announce the stars without ' +
  'saying what they rate. Wrap it in a Field with a Field.Label, or pass `aria-label` or ' +
  '`aria-labelledby`.'

/**
 * Warns once each (development only) when `step` is not an allowed one and when the given value is
 * shown rounded.
 */
export function checkRatingProps(model: RatingModel) {
  if (process.env.NODE_ENV === 'production') {
    return
  }
  if (!model.stepValid) {
    warn(STEP_WARNING)
  }
  if (model.adjusted) {
    warn(VALUE_WARNING)
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const ratingOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.action(
    /* @__PURE__ */ opt.value<number | null, RatingChangeReason>({
      controlled: true,
      default: null,
      reasons: [REASONS.itemPress, REASONS.keyboard, REASONS.clearPress, REASONS.none],
      doc: 'The rating, a multiple of `step` from `min` to `max`, or `null` for no rating.',
    }),
  ),
  valueChangeAction: /* @__PURE__ */ opt.value<ChangeAction<number | null, RatingChangeDetails>>({
    action: true,
    doc: 'An async function run after `onValueChange` with the new value and its details, which carry a `signal`. While its promise is pending, the rating shows the new value and has `data-pending`; when it rejects, the rating shows the last confirmed value again.',
  }),
  onActionError: /* @__PURE__ */ opt.value<(error: unknown, details: RatingChangeDetails) => void>({
    doc: 'Called with the reason when `valueChangeAction` fails. Without it, the error is reported with `reportError`.',
  }),
  onPreviewValueChange: /* @__PURE__ */ opt.callback<
    (value: number | null, details: RatingPreviewChangeDetails) => void
  >({ doc: 'Event handler called when the hover preview changes.' }),
  max: /* @__PURE__ */ opt.number({ default: 5, doc: 'The number of stars.' }),
  step: /* @__PURE__ */ opt.number({ default: 1, doc: 'The precision of a rating.' }),
  min: /* @__PURE__ */ opt.number({ doc: 'The smallest rating; `step` when not given.' }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the rating.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must choose a rating before submitting a form.',
  }),
  allowClear: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether choosing the current rating again clears it.',
  }),
  previewOnHover: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether a mouse or pen pointer previews the rating under it.',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the arrow keys wrap from the last star to the first.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
    default: 'horizontal',
    doc: 'The visual orientation of the stars.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<RatingLabels> | undefined>({
    doc: 'The texts of the rating.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({
    doc: 'The locale the numbers of the names are formatted in.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden input.' }),
  /** The text direction, which the arrow keys follow. */
  direction: /* @__PURE__ */ opt.value<'ltr' | 'rtl'>({ internal: true, default: 'ltr' }),
})

type RatingFlags = ResolvedOptions<typeof ratingOptions> & {
  readonly defaultValue?: number | null | undefined
}

export interface RatingRuntime {
  key?: unknown[]
  model?: RatingModel
}

export interface RatingView {
  readonly value: number | null
  readonly pending?: boolean
  readonly actionError?: unknown
  readonly previewValue: number | null
  readonly disabledItems: readonly number[]
  readonly field: FieldState
  readonly runtime: RatingRuntime
}

/** Whether the Rating, or its Field, is disabled. */
const isRatingDisabled = (state: RatingView, options: RatingFlags) =>
  Boolean(state.field.disabled || options.disabled)

/** The model the parts render, kept while its inputs are equal. */
export function ratingModel(state: RatingView, options: RatingFlags): RatingModel {
  const { runtime } = state
  const key = [
    state.value,
    state.previewValue,
    options.max,
    options.step,
    options.min,
    isRatingDisabled(state, options),
    options.readOnly,
    options.required,
    options.allowClear,
    state.disabledItems,
    options.labels,
    options.locale,
  ]
  if (runtime.model && runtime.key?.every((part, index) => Object.is(part, key[index]))) {
    return runtime.model
  }
  runtime.key = key
  runtime.model = getRatingModel({
    value: state.value,
    previewValue: state.previewValue,
    max: options.max,
    step: options.step,
    min: options.min,
    disabled: isRatingDisabled(state, options),
    readOnly: options.readOnly,
    required: options.required,
    allowClear: options.allowClear,
    disabledItems: state.disabledItems,
    labels: options.labels,
    locale: options.locale,
  })
  return runtime.model
}

export interface RatingApi {
  readonly controller: RatingController
  /** Asks for another value: `onValueChange`, then the write unless canceled. */
  commit(value: number | null, details: RatingChangeDetails): void
  /** Registers star `index` as disabled on its own; returns the release. */
  registerItem(index: number, disabled: boolean): (() => void) | undefined
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

type RatingField = Pick<FieldLike, 'setTouched' | 'setFocused' | 'validationMode' | 'validation'>

const controllers = new WeakMap<AnyInstance, RatingController>()
const view = (instance: AnyInstance) =>
  [instance.state as RatingView, instance.options as RatingFlags] as const

function controllerOf(
  instance: AnyInstance,
  api: () => RatingApi,
  set: (value: number | null) => void,
) {
  let controller = controllers.get(instance)
  if (!controller) {
    controller = new RatingController(() => {
      const [state, options] = view(instance)
      return {
        model: ratingModel(state, options),
        defaultValue: options.defaultValue,
        direction: options.direction,
        orientation: options.orientation,
        loopFocus: options.loopFocus,
        previewOnHover: options.previewOnHover,
        commit: (value, details) => api().commit(value, details),
        setPreview: (value, details) => {
          set(value)
          options.onPreviewValueChange?.(value, details)
        },
        setFieldFocused: (focused) => {
          if (isRatingDisabled(state, options)) return
          ;(api().fieldScope() as RatingField | undefined)?.setFocused(focused)
        },
      }
    })
    controllers.set(instance, controller)
  }
  return controller
}

const RATING_FIELD: GroupFieldKind = {
  value: (instance) => ratingModel(...view(instance)).value,
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as RatingFlags).name,
  }),
  formValue: (value) => value,
  filled: isRadioGroupFilled,
  dirty: isRadioGroupDirty,
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as RatingFlags).name,
  control: (instance) => controllers.get(instance)?.getTabStopElement() ?? null,
}

/** A Rating's side of its Field (`GroupFieldLink`): the group is the Field's control. */
export class RatingFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, RATING_FIELD)
  }
}

const flag = (value: boolean) => (value ? '' : undefined)
const isClearDisabled = (state: RatingView, options: RatingFlags) => {
  const model = ratingModel(state, options)
  return model.value == null || model.disabled || model.readOnly
}
interface ItemProps {
  value?: number | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

const itemOf = (state: RatingView, options: RatingFlags, props: ItemProps) =>
  getRatingItemState(ratingModel(state, options), props.value as number)

const actionState = (state: RatingView) => ({
  pending: state.pending === true,
  actionError: state.actionError,
})

const rootState = (state: RatingView, options: RatingFlags) => ({
  disabled: isRatingDisabled(state, options),
  readOnly: options.readOnly,
  required: options.required,
  previewing: ratingModel(state, options).previewValue != null,
  ...actionState(state),
})

const rootAttrs = {
  'data-disabled': (state: RatingView, options: RatingFlags) =>
    flag(isRatingDisabled(state, options)),
  'data-readonly': (_: RatingView, options: RatingFlags) => flag(options.readOnly),
  'data-required': (_: RatingView, options: RatingFlags) => flag(options.required),
  'data-previewing': (state: RatingView, options: RatingFlags) =>
    flag(ratingModel(state, options).previewValue != null),
  'data-pending': (state: RatingView) => flag(state.pending === true),
}

/** A handler of star `index`'s props from the controller, run with the event. */
const itemHandler =
  (name: string) =>
  (event: Event, { api, props }: { api: unknown; props: ItemProps }) => {
    const handlers = (api as RatingApi).controller.getItemProps(props.value as number, {
      named: false,
      nativeButton: false,
    })
    ;(handlers[name] as (event: Event) => void)(event)
  }

/**
 * Rating as a primitive (01 · The primitive): a radio group of stars with a hover preview. The
 * Root is its Field's control (`RatingFieldLink`), the stars (`item`, keyed by their `value`) are
 * radios with `RatingController`'s keys, presses and preview, Value shows the rating, Clear
 * removes it, and the hidden input (`input`, which a renderer renders after the Root) submits it.
 */
export const ratingPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'rating',
  options: ratingOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: (state: RatingView, options: RatingFlags) => ratingModel(state, options).value,
      disabled: isRatingDisabled,
      parts: ['item'],
    }),
    /* @__PURE__ */ pressable({
      slot: 'clear',
      disabled: (state: RatingView, options: RatingFlags) => isClearDisabled(state, options),
      native: (_: RatingFlags, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: RatingFlags, props: { focusableWhenDisabled?: boolean }) =>
        props.focusableWhenDisabled ?? true,
    }),
  ],
  state: () => ({
    previewValue: null as number | null,
    disabledItems: [] as readonly number[],
    runtime: {} as RatingRuntime,
  }),
  api: (context): RatingApi => {
    const { instance } = context
    const items = () => (instance.state as RatingView).disabledItems
    return {
      controller: controllerOf(
        instance,
        () => instance.api as unknown as RatingApi,
        (value) => context.set('previewValue', value),
      ),
      commit: (value: number | null, details: RatingChangeDetails) =>
        void context.change('value', value, { reason: details.reason, shared: details as never }),
      registerItem(index: number, disabled: boolean) {
        if (!disabled) return undefined
        if (!items().includes(index)) context.set('disabledItems', [...items(), index])
        return () =>
          context.set(
            'disabledItems',
            items().filter((item) => item !== index),
          )
      },
    } as RatingApi
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'radiogroup',
        // The group's `id` is the author's.
        id: () => undefined,
        'aria-required': (_, options) => (options.required ? 'true' : undefined),
        'aria-disabled': (state, options) =>
          isRatingDisabled(state, options) ? 'true' : undefined,
        'aria-readonly': (_, options) => (options.readOnly ? 'true' : undefined),
        'aria-orientation': (_, options) => options.orientation,
        ...rootAttrs,
      },
      on: {
        pointerleave(event, { api }) {
          ;(api as RatingApi).controller.endPreview(REASONS.pointer, event)
        },
        focusout(event, { el, api, state, options }) {
          if (contains(el, (event as FocusEvent).relatedTarget as Element | null)) return
          const field = (api as RatingApi).fieldScope() as RatingField | undefined
          field?.setTouched(true)
          field?.setFocused(false)
          if (field?.validationMode === 'onBlur') {
            field.validation.commit(ratingModel(state, options).value)
          }
        },
      },
      bind: (el, part) => {
        const { controller } = part.api as unknown as RatingApi
        const check = () => {
          const model = ratingModel(part.state, part.options)
          controller.sync()
          checkRatingProps(model)
          controller.checkName(el.getAttribute('aria-labelledby') ?? el.getAttribute('aria-label'))
        }
        check()
        const stop = part.watchProps?.(check)
        return () => {
          stop?.()
          controller.dispose()
        }
      },
      state: rootState,
    }),
    item: slot({
      props: {
        value: /* @__PURE__ */ opt.number({ doc: 'The star, from 1 to `max`.' }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether this star ignores user interaction.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'radio',
        'aria-checked': (state, options, props) => String(itemOf(state, options, props).checked),
        'aria-disabled': (state, options, props) =>
          itemOf(state, options, props).disabled ? 'true' : undefined,
        'aria-label': (state, options, props) =>
          props['aria-label'] ??
          (props['aria-labelledby'] == null ? itemOf(state, options, props).label : undefined),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        tabindex: (state, options, props) => (itemOf(state, options, props).tabStop ? '0' : '-1'),
        type: (_, __, props) => (props.nativeButton ? 'button' : undefined),
        style: (state, options, props) =>
          styleToString(getRatingItemFillStyle(itemOf(state, options, props).fraction)),
        'data-checked': (state, options, props) => flag(itemOf(state, options, props).checked),
        'data-unchecked': (state, options, props) => flag(!itemOf(state, options, props).checked),
        'data-disabled': (state, options, props) => flag(itemOf(state, options, props).disabled),
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-required': (_, options) => flag(options.required),
        'data-previewing': rootAttrs['data-previewing'],
        'data-pending': rootAttrs['data-pending'],
        'data-fill': (state, options, props) => itemOf(state, options, props).fill,
      },
      on: {
        keydown: itemHandler('onKeyDown'),
        keyup: itemHandler('onKeyUp'),
        pointerdown: itemHandler('onPointerDown'),
        click: itemHandler('onClick'),
        pointerenter: itemHandler('onPointerEnter'),
        pointermove: itemHandler('onPointerMove'),
        focus: itemHandler('onFocus'),
      },
      bind: (el, part) => {
        const api = part.api as unknown as RatingApi
        let index: number | undefined
        let disabled = false
        let release: (() => void) | undefined
        const sync = () => {
          const props = part.props as ItemProps
          if (index === props.value && disabled === Boolean(props.disabled)) return
          release?.()
          if (index !== undefined && index !== props.value)
            api.controller.setItemElement(index, null)
          index = props.value as number
          disabled = Boolean(props.disabled)
          api.controller.setItemElement(index, el as HTMLElement)
          release = api.registerItem(index, disabled)
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          release?.()
          if (index !== undefined) api.controller.setItemElement(index, null)
        }
      },
      state: (state, options, props) => {
        const item = itemOf(state, options, props)
        return {
          ...rootState(state, options),
          checked: item.checked,
          disabled: item.disabled,
          fill: item.fill,
        }
      },
    }),
    value: slot({
      attrs: {
        'aria-hidden': 'true',
        'data-previewing': rootAttrs['data-previewing'],
        'data-pending': rootAttrs['data-pending'],
      },
      state: (state, options) => ({
        previewing: ratingModel(state, options).previewValue != null,
        ...actionState(state as RatingView),
      }),
    }),
    clear: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the button stays focusable while disabled.',
        }),
        /** Whether the author names Clear (`aria-label`, `aria-labelledby` or its text). */
        named: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          props.named ? undefined : ratingModel(state, options).labels.clear,
        'data-disabled': (state, options) => flag(isClearDisabled(state, options)),
        'data-pending': rootAttrs['data-pending'],
      },
      press: ({ api, state, options }, event) => {
        const { commit } = api as RatingApi
        getRatingClear({
          model: ratingModel(state as RatingView, options as RatingFlags),
          named: true,
          commit,
        }).props.onClick(event)
      },
      state: (state, options) => ({
        disabled: isClearDisabled(state, options),
        ...actionState(state as RatingView),
      }),
    }),
    input: slot({
      attrs: {
        value: (state, options) => getRatingFormValue(ratingModel(state, options).value),
        name: (state, options) => state.field.name ?? options.name,
        form: (_, options) => options.form,
        required: (_, options) => flag(options.required),
        readonly: (_, options) => flag(options.readOnly),
        disabled: (state, options) => flag(isRatingDisabled(state, options)),
        tabindex: '-1',
        'aria-hidden': 'true',
        style: (state, options) => hiddenInputStyle(Boolean(state.field.name ?? options.name)),
      },
      on: {
        focus(_, { api }) {
          ;(api as RatingApi).controller.getTabStopElement()?.focus()
        },
        invalid(_, { el }) {
          ;(el as HTMLElement).style.width = '1px'
          ;(el as HTMLElement).style.height = '1px'
        },
        input(event, { api, state, options }) {
          const model = ratingModel(state as RatingView, options as RatingFlags)
          getRatingInputProps({
            model,
            name: undefined,
            form: undefined,
            getTabStopElement: () => null,
            commit: (api as RatingApi).commit,
          }).onChange(event)
        },
      },
      bind: (el, part) => {
        const { controller } = part.api as unknown as RatingApi
        controller.syncInput(el as HTMLInputElement)
        const stop = part.watchProps?.(() => controller.syncInput(el as HTMLInputElement))
        return () => {
          stop?.()
          controller.syncInput(null)
        }
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const ratingTags = {
  root: 'div',
  item: 'span',
  value: 'span',
  clear: 'button',
  input: 'input',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const ratingSamples = {
  value: [null, 3],
  defaultValue: [undefined, 2],
  step: [undefined, 0.5],
}

export const ratingTree: PartTree = {
  component: 'Rating',
  root: {
    part: 'Field.Root',
    when: 'field',
    props: { name: 'quality' },
    children: [
      { part: 'Field.Label', children: ['Quality'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: { 'aria-label': { when: '!field', value: 'Quality' } },
        handlers: { onValueChange: true },
        children: [
          { part: 'Item', props: { value: 1 } },
          { part: 'Item', props: { value: 2 } },
          { part: 'Item', props: { value: 3 } },
          { part: 'Item', props: { value: 4 } },
          { part: 'Item', props: { value: 5 } },
          { part: 'Value' },
          { part: 'Clear' },
        ],
      },
      { part: 'Field.Description', children: ['From one to five stars'] },
    ],
  },
}

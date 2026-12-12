import {
  DestroyRef,
  ElementRef,
  InjectionToken,
  Renderer2,
  afterRenderEffect,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import { PickerFieldLink } from '@hamur/ui-dom/picker-primitive'
import type { PickerApi, PickerOptions, PickerState } from '@hamur/ui-dom/picker-primitive'
import { datePickerPrimitive } from '@hamur/ui-dom/date-picker'
import { dateRangePickerPrimitive } from '@hamur/ui-dom/date-range-picker'
import { monthPickerPrimitive } from '@hamur/ui-dom/month-picker'
import { monthRangePickerPrimitive } from '@hamur/ui-dom/month-range-picker'
import { yearPickerPrimitive } from '@hamur/ui-dom/year-picker'
import { yearRangePickerPrimitive } from '@hamur/ui-dom/year-range-picker'
import { timePickerPrimitive } from '@hamur/ui-dom/time-picker'
import { timeRangePickerPrimitive } from '@hamur/ui-dom/time-range-picker'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { bindSlot, evaluation, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy } from '../internals/refs'
import { markAdded } from '../internals/ssr'
import { FieldsetRoot } from '../fieldset/parts'
import { placeAfter } from '../tree/hiddenInputs'
import type { PickerRootBase } from './PickerRoot'

type Owner = Record<string, any>

/** The Root of the picker the parts are placed within: one token for the six Roots. */
export const PICKER_ROOT = new InjectionToken<Root>('BaseUiPickerRoot')

export const providePickerRoot = (primitive: Primitive): Provider[] => [
  { provide: PICKER_ROOT, useFactory: () => inject(tokenOf(primitive)) },
]

export function injectPicker() {
  const root = inject(PICKER_ROOT, { optional: true })
  if (!root) {
    throw new Error(
      'Base UI: DatePickerRootContext is missing. DatePicker parts must be placed within <DatePicker.Root> or <DateRangePicker.Root>.',
    )
  }
  return root
}

/** What a picker part reads of its Root. */
export interface PickerHandle {
  readonly root: Root
  instance(): ReturnType<typeof instanceOf>
  api(): PickerApi
  /** The state and options of the Root's instance, following it. */
  readonly view: Signal<readonly [PickerState, PickerOptions]>
  readonly ready: Signal<boolean>
}

const readiness = new WeakMap<Root, Signal<boolean>>()

/**
 * Whether the Root's inputs are bound. A controlled option takes its default from the first read
 * of the state, so nothing reads the value before the first pass has bound the inputs.
 */
export const readyOf = (root: Root): Signal<boolean> => readiness.get(root)!

function injectReady(root: Root, picker: PickerRootBase) {
  readiness.set(root, picker.bound)
}

const handles = new WeakMap<object, PickerHandle>()

/**
 * The picker of a part. A part that extends another's reads it before its own fields exist, so it
 * is kept apart from the instance; the first call is in the constructor (an injection context).
 */
export function pickerOf(owner: object): PickerHandle {
  let handle = handles.get(owner)
  if (!handle) {
    // Made from a computed of a base class's constructor too: no reactive context while it makes its signals.
    handle = untracked(create)
    handles.set(owner, handle)
  }
  return handle
}

/** Reads every key of a view, so the tracker that made it sees each cell. */
export function touch(view: object) {
  for (const key in view) void (view as Record<string, unknown>)[key]
}

function create(): PickerHandle {
  const root = injectPicker()
  const ready = readyOf(root)
  // Every read of the instance's cells happens inside the evaluation: a cell read after it is not watched.
  const tick = injectModel(root, (state, options) => {
    if (!ready()) return 0
    touch(state)
    touch(options)
    return Math.random()
  })
  return {
    root,
    instance: () => instanceOf(root),
    api: () => instanceOf(root).api as unknown as PickerApi,
    view: computed(() => {
      void tick().value
      const instance = instanceOf(root)
      return [instance.state, instance.options] as unknown as readonly [PickerState, PickerOptions]
    }),
    ready,
  }
}

/**
 * The unit and the kind of the picker a primitive makes (`date-range-picker`, `month-picker`), read
 * from its name: the instance is not made before the inputs of its Root are bound.
 */
export function pickerShapeOf(primitive: Primitive) {
  const [unit] = primitive.name.split('-')
  return {
    unit: (unit === 'date' ? 'day' : unit) as 'day' | 'month' | 'year' | 'time',
    range: primitive.name.includes('-range-'),
  }
}

/** A part with nothing of its own to wire: its Root. */
export const injectPickerPart = (_owner?: object): PartHooks => ({ root: injectPicker() })

const CONTROLLED = ['value', 'view', 'visibleMonth', 'visibleYear'] as const
const PREDICATES = [
  'isDateUnavailable',
  'isDateDisabled',
  'isMonthUnavailable',
  'isMonthDisabled',
  'isYearUnavailable',
  'isYearDisabled',
  'isTimeUnavailable',
] as const

/**
 * The Root of a picker: no element. Its Popover side is the Root class's own (`PickerRootBase`);
 * the instance reads the Popover's open state and store. The Root's Field side is `PickerFieldLink`.
 */
export function injectPickerRoot(primitive: Primitive, owner: Owner): PartHooks {
  const root = injectRoot(primitive)
  const picker = owner as PickerRootBase
  picker.bindPicker(root)
  injectReady(root, picker)
  const open = picker.isOpen
  const optimistic = CONTROLLED.filter((key) => typeof owner[key] === 'function').map((key) =>
    injectOptimistic(root, owner, key, 'value'),
  )
  const predicates = PREDICATES.filter((key) => typeof owner[key] === 'function')

  const own = plain(injectFieldContext())
  // A name a control registered is not the Field's own.
  const field = new Proxy(own, { get: (_, key) => own[key === 'name' ? 'nameProp' : key] })
  const form = injectFormContext()
  const labelable = injectLabelable()
  const scope = labelable.provided ? plain(labelable) : { ...plain(labelable) }
  const fieldset = inject(FieldsetRoot, { optional: true })
  const input = computed(
    () =>
      ({
        id: root.id,
        field,
        form,
        labelable: scope,
        scope: undefined,
        legendId: fieldset?.legendId(),
      }) as unknown as GroupFieldInput,
  )
  const link = lazy(() => new PickerFieldLink(instanceOf(root)))
  effect(() => {
    // The Field's state takes the picker's own `disabled`, which the inputs bind after the first pass.
    void picker.bound()
    void root.options!()
    // The options the Field state reads are the ones the inputs hold now.
    untracked(() => instanceOf(root))
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  const value = injectModel(root, (state) => (state as { value: unknown }).value)
  afterRenderEffect(() => {
    const next = input()
    void value()
    void root.options!()
    link().sync(next)
  })

  return {
    root,
    options: () => ({
      open: open(),
      popover: picker.link,
      inputRef: owner.inputRef?.(),
      ...Object.fromEntries(predicates.map((key) => [key, owner[key]()])),
      ...Object.assign({}, ...optimistic.map((read) => read())),
      onIncompleteChange: (parts: unknown, details: unknown) =>
        owner.incompleteChange.emit({ value: parts, details }),
    }),
  }
}

export const injectDatePickerRoot = (owner: Owner) => injectPickerRoot(datePickerPrimitive, owner)
export const injectDateRangePickerRoot = (owner: Owner) =>
  injectPickerRoot(dateRangePickerPrimitive, owner)
export const injectMonthPickerRoot = (owner: Owner) => injectPickerRoot(monthPickerPrimitive, owner)
export const injectMonthRangePickerRoot = (owner: Owner) =>
  injectPickerRoot(monthRangePickerPrimitive, owner)
export const injectYearPickerRoot = (owner: Owner) => injectPickerRoot(yearPickerPrimitive, owner)
export const injectYearRangePickerRoot = (owner: Owner) =>
  injectPickerRoot(yearRangePickerPrimitive, owner)
export const injectTimePickerRoot = (owner: Owner) => injectPickerRoot(timePickerPrimitive, owner)
export const injectTimeRangePickerRoot = (owner: Owner) =>
  injectPickerRoot(timeRangePickerPrimitive, owner)

const none = computed(() => ({}))

/**
 * A range's Control: the validity input the Field validates, bound with its evaluation, is its
 * next sibling.
 */
export function injectDateRangePickerControl(_owner: Owner): PartHooks {
  const root = injectPicker()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const fieldContext = plain(injectFieldContext())
  const element = markAdded(inject(Renderer2).createElement('input') as HTMLInputElement)
  const evaluated = evaluation(root, 'hiddenInput', none)
  const written = new Map<string, string>()
  const ready = readyOf(root)
  effect(() => {
    if (!ready()) return
    const attrs = evaluated.attrs()
    untracked(() => writeAttributes(element, attrs, written))
  })
  bindSlot(root, 'hiddenInput', () => element, none, undefined, {
    presence: false,
    evaluated: evaluated.result,
  })
  fieldContext.validation.inputRef.current = element
  effect(() => {
    if (!ready()) return
    void evaluated.attrs()
    untracked(() => placeAfter(host, element))
  })
  inject(DestroyRef).onDestroy(() => {
    if (fieldContext.validation.inputRef.current === element) {
      fieldContext.validation.inputRef.current = null
    }
    element.remove()
  })
  return {
    root,
    ownField: true,
    props: (authored) => ({ 'aria-label': authored?.['aria-label'] }),
  }
}

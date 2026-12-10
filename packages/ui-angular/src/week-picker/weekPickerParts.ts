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
import type { Week } from '@hamur/ui-core'
import { writeAttributes } from '@hamur/ui-dom/primitive/attributes'
import type { GroupFieldInput } from '@hamur/ui-dom/primitive/groupField'
import {
  WeekPickerFieldLink,
  getWeekPickerValueLabel,
  weekPickerModel,
  weekPickerPrimitive,
} from '@hamur/ui-dom/week-picker'
import type {
  WeekPickerApi,
  WeekPickerModel,
  WeekPickerOptions,
  WeekPickerState,
} from '@hamur/ui-dom/week-picker'
import { useContent } from '../internals/content'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { injectOptimistic } from '../internals/optimistic'
import { bindSlot, evaluation, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { markAdded } from '../internals/ssr'
import { FieldsetRoot } from '../fieldset/parts'
import { placeAfter } from '../tree/hiddenInputs'
import { touch } from '../date-picker/pickerParts'
import type { WeekPickerRootBase } from './WeekPickerRoot'

type Owner = Record<string, any>

/** The Root of the picker the parts are placed within. */
export const WEEK_PICKER_ROOT = new InjectionToken<Root>('BaseUiWeekPickerRoot')

export const provideWeekPickerRoot = (primitive: typeof weekPickerPrimitive): Provider[] => [
  { provide: WEEK_PICKER_ROOT, useFactory: () => inject(tokenOf(primitive)) },
]

function injectWeekPicker() {
  const root = inject(WEEK_PICKER_ROOT, { optional: true })
  if (!root) {
    throw new Error(
      'Base UI: WeekPickerRootContext is missing. WeekPicker parts must be placed within <WeekPicker.Root>.',
    )
  }
  return root
}

/** What a week picker part reads of its Root. */
export interface WeekPickerHandle {
  readonly root: Root
  instance(): ReturnType<typeof instanceOf>
  api(): WeekPickerApi
  readonly view: Signal<readonly [WeekPickerState, WeekPickerOptions]>
  readonly model: Signal<WeekPickerModel>
  readonly ready: Signal<boolean>
}

const readiness = new WeakMap<Root, Signal<boolean>>()

/**
 * Whether the Root's inputs are bound. A controlled option takes its default from the first read
 * of the state, so nothing reads the value before the first pass has bound the inputs.
 */
const readyOf = (root: Root): Signal<boolean> => readiness.get(root)!

const handles = new WeakMap<object, WeekPickerHandle>()

/**
 * The picker of a part. A part that extends another's reads it before its own fields exist, so it
 * is kept apart from the instance; the first call is in the constructor (an injection context).
 */
export function weekPickerOf(owner: object): WeekPickerHandle {
  let handle = handles.get(owner)
  if (!handle) {
    // Made from a computed of a base class's constructor too: no reactive context while it makes its signals.
    handle = untracked(create)
    handles.set(owner, handle)
  }
  return handle
}

function create(): WeekPickerHandle {
  const root = injectWeekPicker()
  const ready = readyOf(root)
  // Every read of the instance's cells happens inside the evaluation: a cell read after it is not watched.
  const tick = injectModel(root, (state, options) => {
    if (!ready()) return 0
    touch(state)
    touch(options)
    return Math.random()
  })
  const view = computed(() => {
    void tick().value
    const instance = instanceOf(root)
    return [instance.state, instance.options] as unknown as readonly [
      WeekPickerState,
      WeekPickerOptions,
    ]
  })
  return {
    root,
    instance: () => instanceOf(root),
    api: () => instanceOf(root).api as unknown as WeekPickerApi,
    view,
    model: computed(() => weekPickerModel(...view())),
    ready,
  }
}

const none = computed(() => ({}))

/**
 * The Root of a week picker: no element. Its Popover side is the Root class's own; the instance
 * reads the Popover's open state and store. The Trigger is the Field's control, and the hidden
 * input the Field validates is the Root's next sibling.
 */
export function injectWeekPickerRoot(owner: Owner): PartHooks {
  const root = injectRoot(weekPickerPrimitive)
  const picker = owner as WeekPickerRootBase
  picker.bindPicker(root)
  const ready = picker.bound
  readiness.set(root, ready)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const open = picker.isOpen
  const popover = picker.link
  const optimistic = (['value', 'visibleMonth'] as const).map((key) =>
    injectOptimistic(root, owner, key, 'value'),
  )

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
  const link = lazy(() => new WeekPickerFieldLink(instanceOf(root)))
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

  const hidden = markAdded(inject(Renderer2).createElement('input') as HTMLInputElement)
  const evaluated = evaluation(root, 'hiddenInput', none)
  const written = new Map<string, string>()
  effect(() => {
    if (!ready()) return
    const attrs = evaluated.attrs()
    untracked(() => writeAttributes(hidden, attrs, written))
  })
  bindSlot(root, 'hiddenInput', () => hidden, none, undefined, {
    presence: false,
    evaluated: evaluated.result,
  })
  own.validation.inputRef.current = hidden
  inject(DestroyRef).onDestroy(() => {
    if (own.validation.inputRef.current === hidden) own.validation.inputRef.current = null
    hidden.remove()
  })
  effect(() => {
    const ref = toRef(owner['inputRef']?.() as never)
    untracked(() => ref?.set(hidden))
  })
  effect(() => {
    if (!ready()) return
    void evaluated.attrs()
    untracked(() => placeAfter(host, hidden))
  })

  return {
    root,
    options: () => ({
      open: open(),
      popover,
      isWeekDisabled: owner['isWeekDisabled'](),
      isWeekUnavailable: owner['isWeekUnavailable'](),
      ...Object.assign({}, ...optimistic.map((read) => read())),
      onHighlightChange: (next: unknown) => owner['highlightChange'].emit(next),
    }),
  }
}

/** The Value: the chosen week, or the placeholder, unless the template gave content. */
export function injectWeekPickerValue(owner: Owner): PartHooks {
  const root = injectWeekPicker()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(root, weekPickerModel)
  const ready = readyOf(root)
  let managed: boolean | undefined
  useContent(
    host,
    () => {
      if (!ready()) return host.textContent
      const current = model().value as WeekPickerModel
      const children = owner['children']()
      if (typeof children === 'function') return children(current.week)
      return getWeekPickerValueLabel(current, owner['placeholder']())
    },
    () => typeof owner['children']() === 'function' || (managed ??= host.childNodes.length === 0),
  )
  return { root }
}

/** The chosen week of the picker, for `hamurWeekPickerValueContent`. */
export function injectWeekPickerWeek(): Signal<Week | null> {
  const root = injectWeekPicker()
  const model = injectModel(root, weekPickerModel)
  const ready = readyOf(root)
  return computed(() => (ready() ? (model().value as WeekPickerModel).week : null))
}

import {
  ApplicationRef,
  Component,
  DestroyRef,
  ElementRef,
  EnvironmentInjector,
  InjectionToken,
  Injector,
  Renderer2,
  afterRenderEffect,
  booleanAttribute,
  computed,
  createComponent,
  effect,
  inject,
  inputBinding,
  signal,
  untracked,
} from '@angular/core'
import type { ComponentRef, Provider, Signal, Type, WritableSignal } from '@angular/core'
import type { DateFieldKind, DateFieldSegmentRole, FieldSegment } from '@hamur/ui-core'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { writeAttributes, writeShownValue } from '@hamur/ui-dom/primitive/attributes'
import { checkDateFieldControlled } from '@hamur/ui-dom/dateField'
import type { DateFieldModel } from '@hamur/ui-dom/dateField'
import { dateFieldPrimitive } from '@hamur/ui-dom/date-field'
import { dateTimeFieldPrimitive } from '@hamur/ui-dom/date-time-field'
import { durationFieldPrimitive } from '@hamur/ui-dom/duration-field'
import { monthFieldPrimitive } from '@hamur/ui-dom/month-field'
import {
  SegmentFieldLink,
  getSegmentFieldSegment,
  segmentFieldModel,
} from '@hamur/ui-dom/segment-field'
import type { SegmentFieldInput } from '@hamur/ui-dom/segment-field'
import { timeFieldPrimitive } from '@hamur/ui-dom/time-field'
import { yearFieldPrimitive } from '@hamur/ui-dom/year-field'
import { useContent } from '../internals/content'
import { injectDirection } from '../internals/direction'
import { injectFieldContext } from '../internals/fieldContext'
import { injectFormContext } from '../internals/formContext'
import { injectModel } from '../internals/instanceModel'
import { injectLabelable } from '../internals/labelable'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectOptimistic } from '../internals/optimistic'
import { bindSlot, evaluation, injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks, Root } from '../internals/primitive'
import { plain } from '../internals/primitiveForm'
import { lazy, toRef } from '../internals/refs'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState, markAdded } from '../internals/ssr'
import { placeAfter } from '../tree/hiddenInputs'
import { FieldsetRoot } from '../fieldset/parts'
import { hasListeners } from '../segment-group/segmentGroupParts'

type Owner = Record<string, any>

export const toOptionalBoolean = (value: unknown) =>
  value === undefined ? undefined : booleanAttribute(value)
export const toOptionalNumber = (value: unknown) =>
  value == null || value === '' ? undefined : Number(value)
export const toHourCycle = (value: unknown) => toOptionalNumber(value) as 12 | 24 | undefined
export const toLocale = (value: string | undefined) => value ?? 'en-US'
export const toAutoAdvance = (value: unknown) =>
  value === undefined ? true : booleanAttribute(value)
export const toSegmentRole = (value: DateFieldSegmentRole | undefined) => value ?? 'spinbutton'
export const toAutoComplete = (value: 'off' | 'bday' | 'cc-exp' | undefined) => value ?? 'off'

/** The Root of the segment field the parts are placed within: one token for the five Roots and the pickers' controls. */
export const SEGMENT_FIELD_ROOT = new InjectionToken<Root>('BaseUiSegmentFieldRoot')

export const provideSegmentFieldRoot = (primitive: Primitive): Provider[] => [
  { provide: SEGMENT_FIELD_ROOT, useFactory: () => inject(tokenOf(primitive)) },
]

/** The class a part renders for each segment of an empty Input (the Input's own, so the parts do not import each other). */
const SEGMENT_PART = new InjectionToken<() => Type<unknown>>('BaseUiSegmentFieldSegmentPart')

export const provideSegmentPart = (segment: () => Type<unknown>): Provider[] => [
  { provide: SEGMENT_PART, useValue: segment },
]

function injectSegmentField() {
  const root = inject(SEGMENT_FIELD_ROOT, { optional: true })
  if (!root) {
    throw new Error(
      'Base UI: DateFieldRootContext is missing. Field parts must be placed within <DateField.Root>, <TimeField.Root> or <DateTimeField.Root>.',
    )
  }
  return root
}

const models = new WeakMap<Root, Signal<DateFieldModel>>()

const EMPTY_MODEL = { segments: [], valueText: '' } as unknown as DateFieldModel

/** The model of the Root's segments, made with the Root and shared by its parts. */
export function modelOf(root: Root) {
  return models.get(root)!
}

/** Gives the Root's parts its model. */
export function provideModel(root: Root, ready?: () => boolean) {
  // A model made before the Root's inputs are bound would take the field's first value, which a form reset returns to.
  const model = injectModel(root, (state, options) =>
    ready && !ready() ? EMPTY_MODEL : segmentFieldModel(state, options),
  )
  const shared = computed(() => model().value as DateFieldModel)
  models.set(root, shared)
  return shared
}

/**
 * The Root's Field side: what its render read (`SegmentFieldInput`), and its link, which writes
 * the Field's state and the ids that name the group into the instance.
 */
export function injectSegmentFieldLink(root: Root, id: () => string | undefined) {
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
        id: id() ?? root.id,
        field,
        form,
        labelable: scope,
        scope: undefined,
        legendId: fieldset?.legendId(),
      }) as unknown as SegmentFieldInput,
  )
  const link = lazy(() => new SegmentFieldLink(instanceOf(root)))
  effect(() => {
    link().write(input())
    untracked(() => root.revision.update((count) => count + 1))
  })
  return { own, input, link }
}

export const PRIMITIVES: Record<Exclude<DateFieldKind, 'duration'>, Primitive> = {
  date: dateFieldPrimitive,
  time: timeFieldPrimitive,
  datetime: dateTimeFieldPrimitive,
  month: monthFieldPrimitive,
  year: yearFieldPrimitive,
}

/** The provider of the Root a picker part's segments read: the part's own (`DateFieldRootBase`). */
export const provideSegmentFieldOwner = (owner: () => Type<{ fieldRoot: Root }>): Provider[] => [
  { provide: SEGMENT_FIELD_ROOT, useFactory: () => inject(owner()).fieldRoot },
]

const none = computed(() => ({}))

const isHiddenInput = (element: Element) =>
  element.getAttribute('data-slot')?.endsWith('-hidden-input') ?? false

/** The native input that carries the value and its validity, bound with its evaluation: the slot flushes the controller after each change. */
function injectHiddenInput(root: Root, parent: Node | null) {
  const taken = injectSsrState().adopt<HTMLInputElement>(parent, 'input', isHiddenInput)
  const element = markAdded(taken ?? (inject(Renderer2).createElement('input') as HTMLInputElement))
  const evaluated = evaluation(root, 'hiddenInput', none)
  const written = new Map<string, string>()
  effect(() => {
    const attrs = evaluated.attrs()
    untracked(() => writeAttributes(element, attrs, written))
  })
  bindSlot(root, 'hiddenInput', () => element, none, undefined, {
    presence: false,
    evaluated: evaluated.result,
  })
  inject(DestroyRef).onDestroy(() => element.remove())
  return element
}

const PREDICATES = ['isDateUnavailable', 'isMonthUnavailable', 'isYearUnavailable'] as const

/** What a picker part that is a segment field's Root reads from its picker instead of its inputs. */
export interface SegmentFieldRootSettings {
  root?: Root
  /** The value and its change: `{ value, valueChange }`. */
  value?: Owner
  inputRef?: () => unknown
  ariaLabel?: (authored: string | undefined) => string | undefined
  ariaLabelledBy?: () => string | undefined
  options?: () => Record<string, unknown>
  checkedKind?: 'month' | 'year'
  /** Whether the inputs of the part's owner are bound: no model is made before. */
  ready?: () => boolean
}

/**
 * The Root is its Field's control (`SegmentFieldLink`): the value text and the hidden input the
 * Field validates are its next siblings, in that order.
 */
export function injectSegmentFieldRoot(
  primitive: Primitive,
  owner: Owner,
  settings: SegmentFieldRootSettings = {},
): PartHooks {
  const root = settings.root ?? injectRoot(primitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const ariaLabel = useObservedAttribute(host, 'aria-label')
  const optimistic = injectOptimistic(root, settings.value ?? owner, 'value')
  const model = provideModel(root, settings.ready)
  const value = injectModel(root, (state) => (state as { value: unknown }).value)
  const { own, input, link } = injectSegmentFieldLink(root, owner.id)
  afterRenderEffect(() => {
    const next = input()
    void value()
    void root.options!()
    link().sync(next)
  })

  const text = injectSlotElement(root, 'valueText', 'span', host.parentNode)
  const hidden = injectHiddenInput(root, host.parentNode)
  own.validation.inputRef.current = hidden
  inject(DestroyRef).onDestroy(() => {
    if (own.validation.inputRef.current === hidden) own.validation.inputRef.current = null
  })
  effect(() => {
    const ref = toRef((settings.inputRef ?? owner.inputRef)() as never)
    untracked(() => ref?.set(hidden))
  })
  effect(() => {
    const current = model()
    untracked(() => {
      if (!placeAfter(host, text.element)) return
      placeAfter(host, hidden, text.element)
      if (text.element.textContent !== current.valueText) {
        text.element.textContent = current.valueText
      }
    })
  })

  const { checkedKind } = settings
  if (checkedKind) {
    effect(() => {
      const options = {
        kind: checkedKind,
        controlled: owner.value() !== undefined,
        hasValueChangeHandler: hasListeners(owner.valueChange),
        readOnly: owner.readOnly(),
      }
      untracked(() => checkDateFieldControlled(options))
    })
  }

  const predicates = PREDICATES.filter((key) => key in primitive.options)
  return {
    root,
    ownField: true,
    options: () => ({
      ...(settings.options?.() ?? {
        isFocusInside: owner.isFocusInside(),
        ...Object.fromEntries(predicates.map((key) => [key, owner[key]()])),
      }),
      ...optimistic(),
      direction: direction(),
      'aria-label': (settings.ariaLabel ?? ((label) => label))(ariaLabel() ?? undefined),
      'aria-labelledby': (settings.ariaLabelledBy ?? owner.ariaLabelledBy)(),
    }),
  }
}

export const injectDateFieldRoot = (owner: Owner) =>
  injectSegmentFieldRoot(dateFieldPrimitive, owner)
export const injectTimeFieldRoot = (owner: Owner) =>
  injectSegmentFieldRoot(timeFieldPrimitive, owner)
export const injectDurationFieldRoot = (owner: Owner) =>
  injectSegmentFieldRoot(durationFieldPrimitive, owner)
export const injectDateTimeFieldRoot = (owner: Owner) =>
  injectSegmentFieldRoot(dateTimeFieldPrimitive, owner)
export const injectMonthFieldRoot = (owner: Owner) =>
  injectSegmentFieldRoot(monthFieldPrimitive, owner, { checkedKind: 'month' })
export const injectYearFieldRoot = (owner: Owner) =>
  injectSegmentFieldRoot(yearFieldPrimitive, owner, { checkedKind: 'year' })

/** A part with nothing of its own to wire: its Root. */
export const injectSegmentFieldPart = (_owner?: object): PartHooks => ({
  root: injectSegmentField(),
})

/** The segments in the locale's order. */
export function injectSegments(): Signal<FieldSegment[]> {
  const model = modelOf(injectSegmentField())
  return computed(() => model().segments)
}

@Component({ template: '' })
class DefaultSegment {}

interface Rendered {
  element: HTMLElement
  /** The comment the Segment's content anchor leaves after its element. */
  anchor: Node | null
  ref: ComponentRef<DefaultSegment>
  segment: WritableSignal<FieldSegment>
}

const keyOf = (segment: FieldSegment) => `${segment.index}:${segment.type}`

/**
 * The segments an empty Input renders: one `input` per editable segment and a `span` per literal,
 * each the Segment part of the Input's own family, kept in step with the model.
 */
function injectDefaultSegments(root: Root, host: HTMLElement, isManaged: () => boolean) {
  const model = modelOf(root)
  const renderer = inject(Renderer2)
  const injector = inject(Injector)
  const environment = inject(EnvironmentInjector)
  const app = inject(ApplicationRef)
  const segmentPart = inject(SEGMENT_PART)
  const ssr = injectSsrState()
  const rendered = new Map<string, Rendered>()
  const remove = (key: string) => {
    const entry = rendered.get(key)!
    entry.ref.destroy()
    entry.element.remove()
    entry.anchor?.parentNode?.removeChild(entry.anchor)
    rendered.delete(key)
  }

  effect(() => {
    const { segments } = model()
    if (!untracked(isManaged)) {
      return
    }
    untracked(() => {
      const keys = new Set(segments.map(keyOf))
      for (const key of rendered.keys()) {
        if (!keys.has(key)) remove(key)
      }
      let previous: Node | null = null
      for (const segment of segments) {
        const key = keyOf(segment)
        let entry = rendered.get(key)
        if (!entry) {
          const tag = segment.editable ? 'input' : 'span'
          const element = markAdded(
            ssr.adopt(host, tag) ?? (renderer.createElement(tag) as HTMLElement),
          )
          const current = signal(segment)
          host.insertBefore(element, previous ? previous.nextSibling : host.firstChild)
          const taken = ssr.anchorOf(element)
          if (taken) host.insertBefore(taken, element.nextSibling)
          const ref = createComponent(DefaultSegment, {
            environmentInjector: environment,
            elementInjector: injector,
            hostElement: element,
            directives: [{ type: segmentPart(), bindings: [inputBinding('segment', current)] }],
          })
          // A component made on an element writes its version there; the server's HTML has none.
          element.removeAttribute('ng-version')
          app.attachView(ref.hostView)
          ref.changeDetectorRef.detectChanges()
          const anchor = element.nextSibling?.nodeType === 8 ? markAdded(element.nextSibling) : null
          entry = { element, anchor, ref, segment: current }
          rendered.set(key, entry)
        } else if (!Object.is(untracked(entry.segment), segment)) {
          entry.segment.set(segment)
        }
        const next: Node | null = previous ? previous.nextSibling : host.firstChild
        if (next !== entry.element) {
          host.insertBefore(entry.element, next)
        }
        if (entry.anchor && entry.element.nextSibling !== entry.anchor) {
          host.insertBefore(entry.anchor, entry.element.nextSibling)
        }
        previous = entry.anchor ?? entry.element
      }
    })
  })

  inject(DestroyRef).onDestroy(() => {
    for (const key of rendered.keys()) remove(key)
  })
}

/**
 * The Input's content: the `children` function's result, else its own segments when it has no
 * content of its own.
 */
export function injectDateFieldInput(owner: Owner): PartHooks {
  const root = injectSegmentField()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = modelOf(root)
  useContent(
    host,
    () => {
      const children = owner.children()
      return typeof children === 'function' ? children({ segments: model().segments }) : null
    },
    () => typeof owner.children() === 'function',
  )
  let defaultContent: boolean | undefined
  injectDefaultSegments(
    root,
    host,
    () => (defaultContent ??= owner.children() === undefined && host.childNodes.length === 0),
  )
  return { root }
}

/** A literal shows its text unless the template gave it content. */
export function injectDateFieldSegment(owner: Owner): PartHooks {
  const root = injectSegmentField()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = modelOf(root)
  const current = computed(() => getSegmentFieldSegment(model(), owner.segment()))
  let managed: boolean | undefined
  useContent(
    host,
    () => {
      const segment = current()
      return segment.editable ? null : segment.text
    },
    () => (managed ??= !current().editable && host.childNodes.length === 0),
  )
  // The controller writes the typed text into the input; the model's text is what it shows after.
  const props = computed(() => ({ segment: owner.segment() }))
  const shown = evaluation(root, 'segment', props).attrs
  afterRenderEffect(() => {
    const value = shown().value
    untracked(() => writeShownValue(host as unknown as HTMLInputElement, value))
  })
  return { root }
}

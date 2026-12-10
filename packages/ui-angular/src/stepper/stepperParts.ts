import {
  ElementRef,
  afterRenderEffect,
  booleanAttribute,
  computed,
  effect,
  inject,
  untracked,
} from '@angular/core'
import type { Provider } from '@angular/core'
import type { StepperOrientation, StepperPattern } from '@hamur/ui-core'
import {
  getStepperTitleStateText,
  getStepperValueValues,
  stepperPrimitive,
} from '@hamur/ui-dom/stepper'
import type { StepperApi, StepperItemRef, StepperView } from '@hamur/ui-dom/stepper'
import { isStepperListKey } from '@hamur/ui-dom'
import { rovingCompositeList } from '@hamur/ui-dom/roving-focus'
import type { RovingFocusRootApi } from '@hamur/ui-dom/roving-focus'
import { COMPOSITE_LIST, COMPOSITE_ROOT, rovingSignalRoot } from '../internals/composite'
import { useContent } from '../internals/content'
import { useDisabledGuard } from '../internals/disabledGuard'
import { injectDirection } from '../internals/direction'
import { injectFormContext } from '../internals/formContext'
import { createBaseUiId } from '../internals/ids'
import { injectModel } from '../internals/instanceModel'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectOptimistic } from '../internals/optimistic'
import { injectRoot, instanceOf, tokenOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { injectSlotElement } from '../internals/slotElement'
import { injectSsrState } from '../internals/ssr'
import { placeAfter } from '../tree/hiddenInputs'
import { STEPPER_ITEM, STEPPER_ROOT, injectStepperItemContext } from './context'

interface Owner {
  [member: string]: any
}
export const toPattern = (value: StepperPattern | undefined) => value ?? 'list'
export const toOrientation = (value: StepperOrientation | undefined) => value ?? 'horizontal'
export const toLinear = (value: unknown) => (value === undefined ? true : booleanAttribute(value))
export const toOptionalBoolean = (value: unknown) =>
  value === undefined || value === null ? undefined : booleanAttribute(value)

/** What the `children` function of `hamurStepperValue` receives. */
export interface StepperValueValues {
  /** The current step's 1-based position. */
  index: number
  /** The number of steps. */
  count: number
  /** The current step's value. */
  value: any
  /** The current step's title. */
  title: string
}

const api = (root: Parameters<typeof instanceOf>[0]) => () =>
  instanceOf(root).api as unknown as StepperApi

/**
 * The Root's side the primitive leaves to the renderer: the direction and the Form's registry, the
 * status region as its next sibling, and the fallback, the focus and the checks after each change.
 */
export function injectStepperRoot(owner: Owner): PartHooks {
  const root = injectRoot(stepperPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const direction = injectDirection()
  const formRef = { current: injectFormContext().form }
  const optimistic = injectOptimistic(root, owner, 'value')
  const status = injectSlotElement(root, 'status', 'div')
  Object.assign(inject(STEPPER_ROOT), { pattern: owner.pattern, getStepHref: owner.getStepHref })
  effect(() => untracked(() => placeAfter(host, status.element)))

  if (!injectSsrState().server) {
    const version = injectModel(root, (state) => (state as StepperView).version)
    const value = injectModel(root, (state) => (state as StepperView).value)
    const context = inject(STEPPER_ROOT)
    afterRenderEffect({
      read: () => {
        root.options?.()
        root.revision()
        version()
        value()
        // The checks read the list: they wait for it to bind, which is after the Root's own pass.
        if (context.list && !context.list.bound) return
        untracked(() => api(root)().sync())
      },
    })
  }

  return {
    root,
    options: () => ({ ...optimistic(), formRef, getStepHref: owner.getStepHref() }),
    props() {
      const rtl = direction() === 'rtl'
      untracked(() => (instanceOf(root).api as unknown as RovingFocusRootApi).setRtl(rtl))
      return {}
    },
  }
}

const labelProps = (host: HTMLElement) => {
  const label = useObservedAttribute(host, 'aria-label')
  const labelledBy = useObservedAttribute(host, 'aria-labelledby')
  return () => ({
    'aria-label': label() ?? undefined,
    'aria-labelledby': labelledBy() ?? undefined,
  })
}

const rovingOf = () =>
  (instanceOf(inject(tokenOf(stepperPrimitive))).api as unknown as RovingFocusRootApi).roving

/** The List as the composite the parts of an Item that join the nearest one read, as Tabs'. */
export const provideStepperComposite: Provider = {
  provide: COMPOSITE_ROOT,
  useFactory: () => {
    const composite = rovingSignalRoot(rovingOf())
    const list = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const relay = composite.relayKeyboardEvent
    // The keys of a popup in a portal, or of a nested Stepper, are not the List's.
    composite.relayKeyboardEvent = (event) => {
      if (isStepperListKey(event, list)) relay(event)
    }
    return composite
  },
}
export const provideStepperCompositeList: Provider = {
  provide: COMPOSITE_LIST,
  useFactory: () => rovingCompositeList(rovingOf()),
}

/** The list is the roving group of `pattern="tabs"`: it binds after the Triggers inside it. */
export function injectStepperList(_owner: Owner): PartHooks {
  const root = injectRoot(stepperPrimitive)
  const list = { bound: false }
  inject(STEPPER_ROOT).list = list
  return {
    root,
    late: true,
    props: labelProps(inject<ElementRef<HTMLElement>>(ElementRef).nativeElement),
    bound() {
      list.bound = true
      root.revision.update((count) => count + 1)
      return () => {
        list.bound = false
      }
    },
  }
}

const sameItem = (a: StepperItemRef, b: StepperItemRef) =>
  Object.is(a.value, b.value) && a.disabled === b.disabled && a.optional === b.optional

/** The Item gives its parts the step they belong to. */
export function injectStepperItem(owner: Owner): PartHooks {
  const root = injectRoot(stepperPrimitive)
  const item = computed<StepperItemRef>(
    () => ({ value: owner.value(), disabled: owner.disabled(), optional: owner.optional() }),
    { equal: sameItem },
  )
  Object.assign(inject(STEPPER_ITEM), { item })
  const key = Symbol('stepper-item')
  return { root, early: true, props: () => ({ key }) }
}

/** A part of an Item: its step is the Item's. */
export function injectStepperItemPart(_owner?: object): PartHooks {
  const { item } = injectStepperItemContext()
  const key = Symbol('stepper-part')
  return { root: injectRoot(stepperPrimitive), props: () => ({ item: item(), key }) }
}

/** A part of an Item that the Title and the Description name by `id`. */
function injectIdentifiedPart(): PartHooks {
  const id = createBaseUiId()
  return { ...injectStepperItemPart(), defaults: { id } }
}

export const injectStepperDescription = (_owner: Owner): PartHooks => injectIdentifiedPart()

/** The Title ends with a visually hidden text of the step's state: completed, error, optional. */
export function injectStepperTitle(_owner: Owner): PartHooks {
  const hooks = injectIdentifiedPart()
  const root = injectRoot(stepperPrimitive)
  const { item } = injectStepperItemContext()
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const state = injectSlotElement(root, 'titleState', 'span')
  const text = injectModel(root, (view, options) =>
    getStepperTitleStateText(view as StepperView, options as never, item()),
  )
  effect(() => {
    const next = text().value
    untracked(() => {
      if (next) {
        state.element.textContent = next
        if (host.lastChild !== state.element) host.appendChild(state.element)
      } else {
        state.element.remove()
      }
    })
  })
  return hooks
}

/** A Trigger on an `a` is the primitive's `link` part. */
export const stepperTriggerSlot = () =>
  inject<ElementRef<HTMLElement>>(ElementRef).nativeElement.tagName === 'A' ? 'link' : 'trigger'

/**
 * Activates its step: a button, a tab in `pattern="tabs"`, or a link when applied to an `a`. A
 * Trigger outside an Item is a plain button.
 */
export function injectStepperTrigger(owner: Owner): PartHooks {
  const root = injectRoot(stepperPrimitive)
  const item = injectStepperItemContext(true)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const key = Symbol('stepper-trigger')
  const id = item ? createBaseUiId() : undefined
  // A blocked Trigger stays focusable, and its key events still reach the tab list.
  useDisabledGuard(
    host,
    () => {
      const state = owner.state() as { disabled: boolean; unreachable: boolean } | undefined
      return Boolean(state && (state.disabled || state.unreachable))
    },
    () => untracked(owner.focusableWhenDisabled),
    { passKeys: true, focusOnPress: true },
  )
  return {
    root,
    defaults: id === undefined ? undefined : { id },
    props: () => ({ item: item?.item(), key }),
  }
}

/** The Indicator shows the step's 1-based position unless the template gives it content. */
export function injectStepperIndicator(owner: Owner): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let managed: boolean | undefined
  useContent(
    host,
    () => {
      const { index } = owner.state() as { index: number }
      return index >= 0 ? index + 1 : null
    },
    () => (managed ??= host.childNodes.length === 0),
  )
  return injectStepperItemPart()
}

/** Previous and Next stay focusable at their bound, and take focus when pressed. */
export function injectStepperNavigation(owner: Owner): PartHooks {
  useDisabledGuard(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    () => Boolean((owner.state() as { disabled: boolean }).disabled),
    () => untracked(owner.focusableWhenDisabled),
    { focusOnPress: true },
  )
  return {}
}

export function injectStepperPanel(_owner: Owner): PartHooks {
  const id = createBaseUiId()
  const key = Symbol('stepper-panel')
  return { root: injectRoot(stepperPrimitive), defaults: { id }, props: () => ({ key }) }
}

/** `{ index, count, value, title }`, `index` 1-based. */
export function injectStepperValues() {
  const model = injectModel(injectRoot(stepperPrimitive), (state, options) =>
    getStepperValueValues(state as StepperView, options as never),
  )
  return computed<StepperValueValues>(() => model().value.values)
}

/** The position as text, a function's result or the content the template gives. */
export function injectStepperValue(owner: Owner): PartHooks {
  const root = injectRoot(stepperPrimitive)
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const model = injectModel(root, (state, options) =>
    getStepperValueValues(state as StepperView, options as never),
  )
  let ownContent: boolean | undefined
  useContent(
    host,
    () => {
      const children = owner.children()
      const { values, text } = model().value
      return typeof children === 'function' ? children(values) : text
    },
    () => {
      ownContent ??= host.childNodes.length > 0
      return typeof owner.children() === 'function' || !ownContent
    },
  )
  return { root }
}
